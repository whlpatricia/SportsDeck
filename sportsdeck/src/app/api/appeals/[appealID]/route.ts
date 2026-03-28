import { NextResponse } from "next/server";
import { prisma } from "../../../../../prisma/db";
import { getAuthUser } from "@/lib/authHelper";

export async function GET(req: Request, { params }: { params: Promise<{ appealID: string }> }) {
    const { user, error } = await getAuthUser(req);
    if (error) {
        const body = await error.json();
        return NextResponse.json({ error: body.error }, { status: error.status });
    }
    if (user.role !== "admin") {
        return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const appealId = Number((await params).appealID);
    if (!Number.isInteger(appealId)) {
        return NextResponse.json({ error: "Invalid appeal ID" }, { status: 400 });
    }

    try {
        // Fetch appeal along with user
        const appeal = await prisma.appeal.findUnique({
            where: { id: appealId },
            include: { user: 
                { omit: { password: true }}
             },
        });

        if (!appeal) {
            return NextResponse.json({ error: "Appeal not found" }, { status: 404 });
        }

        // Fetch all reports targeting this user's posts
        const reportsAgainstUser = await prisma.report.findMany({
            where: { post: { authorId: appeal.userId } },
            include: { 
                reporter: { omit: { password: true }},
                post: true },
        });

        return NextResponse.json({
            ...appeal,
            reports: reportsAgainstUser,
        });
    } catch (err) {
        console.error("Appeal GET error:", err);
        return NextResponse.json({ error: "Failed to fetch appeal" }, { status: 500 });
    }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ appealID: string }>}) {
    const { user, error } = await getAuthUser(req);
    if (error) {
        const body = await error.json();
        return NextResponse.json({ error: body.error }, { status: error.status });
    }

    if (user.role !== "admin") {
        return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const appealId = Number((await params).appealID);
    if (!Number.isInteger(appealId)) {
        return NextResponse.json({ error: "Invalid appeal ID" }, { status: 400 });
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

        const appeal = await prisma.appeal.findUnique({
            where: { id: appealId },
        });
        if (!appeal) {
            return NextResponse.json({ error: "Appeal not found" }, { status: 404 });
        }
        if (appeal.status !== "pending") {
            return NextResponse.json({ error: "Appeal has already been processed" }, { status: 400 });
        }

        let updatedAppeal;

        if (action === "approve") {
            updatedAppeal = await prisma.appeal.update({
                where: { id: appealId },
                data: { status: "approved" },
                include: {
                    user: { omit: { password: true }}
                }
            });

            await prisma.user.update({
                where: { id: updatedAppeal.userId },
                data: { isBanned: false },
            });

            await prisma.post.updateMany({
                where: { authorId: updatedAppeal.userId },
                data: { isHidden: false },
            });
        } else {
            updatedAppeal = await prisma.appeal.update({
                where: { id: appealId },
                data: { status: "dismissed" },
                include: {
                    user: { omit: { password: true }}
                }
            });
        }
        
        updatedAppeal = await prisma.appeal.findUnique({
            where: { id: appealId },
            include: {
                    user: { omit: { password: true }}
                }
        });
        return NextResponse.json(updatedAppeal);
    } catch (err) {
        console.error("Appeal PATCH error:", err);
        return NextResponse.json({ error: "Failed to update appeal" }, { status: 500 });
    }
}
