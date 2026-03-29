import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../prisma/db";
import { getAuthUser, sanitizePost } from "@/lib/authHelper";
import { checkPost, checkString } from "@/lib/checkType";
import { useGeminiToModerate } from "@/lib/GeminiUtils";

// AI moderation response interface
interface ModerationResult {
    toxicity_score: number;
    reason: string;
}

type CreateReportBody = {
    reason: string;
    postId: number;
};

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

export async function POST(req: Request) {
    const { user: decodedToken, error: authError } = await getAuthUser(req);
    if (authError) return authError;
    if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const userId = decodedToken.userId;

    try {
        const body: CreateReportBody = await req.json();

        const reasonCheck = await checkString(body.reason, "reason", true);
        if (reasonCheck.error) return reasonCheck.error;

        let validation = await checkPost(body.postId, false);
        if (validation.error) return validation.error;

        // 1. Duplicate Check: Prevent reporting the same post multiple times
        const existingReport = await prisma.report.findFirst({
            where: {
                postId: body.postId,
                reporterId: userId,
                status: "pending"
            }
        });

        if (existingReport) {
            return NextResponse.json({ error: "You have already reported this content. It is under review." }, { status: 409 });
        }

        // 2. Rate Limiting: Max 5 reports per 10 minutes
        const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
        const recentReportCount = await prisma.report.count({
            where: {
                reporterId: userId,
                createdAt: { gte: tenMinutesAgo }
            }
        });

        if (recentReportCount >= 5) {
            return NextResponse.json({ error: "Too many reports. Please try again later." }, { status: 429 });
        }

        // Fetch post with history for latest content
        const post = await prisma.post.findUnique({
            where: { id: body.postId },
            include: { history: true },
        });

        // Get latest post content
        const latestHistory = post?.history?.[post.history.length - 1];
        const latestContent: string = latestHistory?.content ?? "";

        // Generate AI moderation if content exists
        let aiVerdict: ModerationResult | null = null;
        if (latestContent) {
            try {
                const moderationJson = await useGeminiToModerate(latestContent);
                if (moderationJson) {
                    aiVerdict = JSON.parse(moderationJson) as ModerationResult;
                }
            } catch (err) {
                console.error("AI moderation failed:", err);
            }
        }

        // Create report with AI verdict
        const report = await prisma.report.create({
            data: {
                reason: body.reason.trim(),
                reporterId: userId,
                postId: body.postId,
                aiScore: aiVerdict?.toxicity_score ?? null,
                aiVerdict: aiVerdict?.reason ?? null,
            },
        });

        return NextResponse.json(report, { status: 201 });
    } catch (err) {
        console.error("Report POST error:", err);
        return NextResponse.json({ error: "Failed to create report" }, { status: 500 });
    }
}

export async function GET(req: NextRequest) {
    const { user, error } = await getAuthUser(req);
    if (error) {
        const body = await error.json();
        return NextResponse.json({ error: body.error }, { status: error.status });
    }

    if (user.role !== "admin") {
        return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const params = req.nextUrl.searchParams;
    const pageParam = params.get("page");
    const pageSizeParam = params.get("pageSize");
    const statusParam = params.get("status");
    const reporterIdParam = params.get("reporterId");

    const page = pageParam && Number(pageParam) > 0 ? Number(pageParam) : 1;
    let pageSize = pageSizeParam && Number(pageSizeParam) > 0 ? Number(pageSizeParam) : DEFAULT_PAGE_SIZE;
    if (pageSize > MAX_PAGE_SIZE) pageSize = MAX_PAGE_SIZE;

    try {
        // Fetch all reports with posts
        const reports = await prisma.report.findMany({
            where: { postId: { not: null },
                ...(statusParam && {status: statusParam}),
                ...(reporterIdParam && {reporterId: Number(reporterIdParam)}) },
            include: {
                post: {
                    include: {
                        history: true,
                    },
                },
                reporter: true,
            },
        });

        // Group reports by postId
        const grouped: Record<number, typeof reports> = {};
        for (const r of reports) {
            if (!r.post) continue;
            const postId = r.post.id;
            if (!grouped[postId]) grouped[postId] = [];
            grouped[postId].push(r);
        }

        // Build moderation queue using precomputed AI score
        const queue = Object.entries(grouped).map(([, postReports]) => {
            const post = sanitizePost(postReports[0].post!, user);
            return {
                post,
                reportCount: postReports.length,
                reportIds: postReports.map(r => r.id),
                aiScore: postReports[0].aiScore ?? 0,
                aiVerdict: postReports[0].aiVerdict ?? "",
            };
        });

        // Sort by AI score desc, then report count desc
        queue.sort((a, b) => b.aiScore - a.aiScore || b.reportCount - a.reportCount);

        const totalCount = queue.length;
        const skip = (page - 1) * pageSize;
        const items = queue.slice(skip, skip + pageSize);

        return NextResponse.json({
            items,
            totalCount,
            page,
            pageSize,
            totalPages: Math.ceil(totalCount / pageSize),
        });
    } catch (err) {
        console.error("Reports GET error:", err);
        return NextResponse.json({ error: "Failed to fetch reports" }, { status: 500 });
    }
}

export async function PATCH(req: Request) {
    const { user, error } = await getAuthUser(req);
    if (error) {
        const body = await error.json();
        return NextResponse.json({ error: body.error }, { status: error.status });
    }
    if (user.role !== "admin") {
        return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    try {
        const body = await req.json();
        const { postId, action } = body;

        if (!postId || !["approve", "dismiss"].includes(action)) {
            return NextResponse.json({ error: "Invalid postId or action" }, { status: 400 });
        }

        if (action === "approve") {
            // Mark all pending reports for this post as approved
            await prisma.report.updateMany({
                where: { postId: Number(postId), status: "pending" },
                data: { status: "approved" },
            });

            // Mark the post as moderated (visible only to admin and author)
            await prisma.post.update({
                where: { id: Number(postId) },
                data: { isModerated: true },
            });
        } else {
            // Mark all pending reports for this post as dismissed
            await prisma.report.updateMany({
                where: { postId: Number(postId), status: "pending" },
                data: { status: "dismissed" },
            });
        }

        return NextResponse.json({ message: `Reports ${action}ed successfully` });
    } catch (err) {
        console.error("Reports bulk PATCH error:", err);
        return NextResponse.json({ error: "Failed to update reports" }, { status: 500 });
    }
}

