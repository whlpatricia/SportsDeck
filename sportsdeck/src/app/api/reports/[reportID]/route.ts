import { NextResponse } from "next/server";
import { prisma } from "../../../../../prisma/db";
import { getAuthUser, sanitizePost } from "@/lib/authHelper";
import { useGeminiToModerate } from "@/lib/GeminiUtils";

type Params = {
    params: Promise<{ reportID: string }>;
};

interface ModerationResult {
    toxicity_score: number;
    reason: string;
}

export async function GET(req: Request, { params }: Params) {
    const { user, error } = await getAuthUser(req);
    if (error) {
        const body = await error.json();
        return NextResponse.json({ error: body.error }, { status: error.status });
    }
    if (user.role !== "admin") {
        return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const reportId = Number((await params).reportID);
    if (!Number.isInteger(reportId)) {
        return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
    }

    try {
        const report = await prisma.report.findUnique({
            where: { id: reportId },
            include: {
                reporter: {
                    omit: { password: true }
                },
                post: {
                    include: { history: true }, // fetch post history for latest content
                },
            },
        });

        if (!report) {
            return NextResponse.json({ error: "Report not found" }, { status: 404 });
        }

        return NextResponse.json({
            report: {
                ...report,
                post: report.post ? sanitizePost(report.post, user) : null,
            },
        });
    } catch (err) {
        console.error("Report GET error:", err);
        return NextResponse.json({ error: "Failed to fetch report" }, { status: 500 });
    }
}

export async function PATCH(req: Request, { params }: Params) {
    const { user, error } = await getAuthUser(req);
    if (error) {
        const body = await error.json();
        return NextResponse.json({ error: body.error }, { status: error.status });
    }
    if (user.role !== "admin") {
        return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const reportId = Number((await params).reportID);

    if (!Number.isInteger(reportId)) {
        return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
    }
    const report = await prisma.report.findUnique({
        where: { id: reportId },
    });
    if (!report) {
        return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }
    if (report.status !== "pending") {
        return NextResponse.json({ error: "This report has already been processed" }, { status: 400 });
    }

    try {
        const body = await req.json();
        const action: "approve" | "dismiss" = body.action;

        if (!["approve", "dismiss"].includes(action)) {
            return NextResponse.json(
                { error: "Invalid action, must be 'approve' or 'dismiss'" },
                { status: 400 }
            );
        }

        let updatedReport;

        if (action === "approve") {
            updatedReport = await prisma.report.update({
                where: { id: reportId },
                data: { status: "approved" },
            });

            if (updatedReport.postId) {
                await prisma.post.update({
                    where: { id: updatedReport.postId },
                    data: { isModerated: true },
                });
            }
        } else {
            updatedReport = await prisma.report.update({
                where: { id: reportId },
                data: { status: "dismissed" },
            });
        }

        return NextResponse.json(updatedReport);
    } catch (err) {
        console.error("Report PATCH error:", err);
        return NextResponse.json({ error: "Failed to update report" }, { status: 500 });
    }
}
