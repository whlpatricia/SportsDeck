import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../prisma/db";
import { getAuthUser } from "@/lib/authHelper";
import { checkAuthor, checkStatus, checkString } from "@/lib/checkType";
import paginatedFindMany from "@/lib/pagination";

export async function POST(req: Request) {
    const { user: decodedToken, error: authError, banned: banStatus } = await getAuthUser(req);
    if (!banStatus && authError) return authError;
    if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    
    const userId = decodedToken.userId;

    const me = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            isBanned: true
        }
    });

    if (!me?.isBanned) {
        return NextResponse.json({ error: "Only banned users should submit appeals" }, { status: 400 });
    }

    try {
        const body = await req.json();
        const { reason } = body;

        const reasonCheck = await checkString(reason, "reason", true);
        if (reasonCheck.error) return reasonCheck.error;

        const appeal = await prisma.appeal.create({
            data: {
                reason: reason.trim(),
                userId: userId,
            },
        });
        return NextResponse.json(appeal, { status: 201 });
    } catch (err) {
        console.error("Appeal POST error:", err);
        return NextResponse.json({ error: "Failed to submit appeal" }, { status: 500 });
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
    const pageSizeParam = params.get("pageSize");
    const pageParam = params.get("page");
    const statusParam = params.get("status");
    const userIdParam = params.get("userId");

    let validation = await checkAuthor(userIdParam, false);
    if (validation.error) return validation.error;

    validation = await checkStatus(statusParam, false);
    if (validation.error) return validation.error;

    try {
        const appeals = await paginatedFindMany({
            modelName: "Appeal",
            where: {
                ...(statusParam && {status: statusParam}),
                ...(userIdParam && {userId: Number(userIdParam)})
            },
            ...(pageParam && Number(pageParam) > 0 && { page: Number(pageParam) }),
            ...(pageSizeParam && Number(pageSizeParam) > 0 && { pageSize: Number(pageSizeParam) })
        })
        return NextResponse.json(appeals);
    } catch (err) {
        console.error("Appeal GET error:", err);
        return NextResponse.json({ error: "Failed to fetch appeals" }, { status: 500 });
    }
}

