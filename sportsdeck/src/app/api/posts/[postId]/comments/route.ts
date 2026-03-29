import paginatedFindMany from "@/lib/pagination";
import { NextRequest, NextResponse } from "next/server";
import { getOptionalAuthUser, buildPostVisibilityWhere, sanitizePost } from "@/lib/authHelper";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ postId: string }> }
) {
    const { postId: postIdParam } = await params;
    const postId = Number(postIdParam);
    if (isNaN(postId)) {
        return NextResponse.json({ error: "Invalid post id" }, { status: 400 });
    }

    const { user: requestingUser } = await getOptionalAuthUser(request);

    const searchParams = request.nextUrl.searchParams;
    const pageParam = searchParams.get("page");
    const pageSizeParam = searchParams.get("pageSize");

    try {
        const comments = await paginatedFindMany({
            modelName: "Post",
            where: {
                parentId: postId,
                ...buildPostVisibilityWhere(requestingUser),
            },
            orderBy: {
                createdAt: "desc"
            },
            include: {
                polls: {
                  where: { isDeleted: false },
                  include: {
                    options: {
                      include: {
                        _count: { select: { votes: true } },
                        votes: { select: { userId: true } }
                      }
                    }
                  }
                },
                author: {
                    select: {
                        username: true,
                        avatar: true
                    }
                },
                history: {
                    orderBy: { createdAt: "desc" },
                    take: 1,
                    select: {
                        content: true
                    },
                },
                _count: {
                    select: { comments: true }
                }
            },
            ...(pageParam && Number(pageParam) > 0 && { page: Number(pageParam) }),
            ...(pageSizeParam && Number(pageSizeParam) > 0 && { pageSize: Number(pageSizeParam) }),
        });

        return NextResponse.json({
            ...comments,
            data: (comments.data as any[]).map((p) => sanitizePost(p, requestingUser)),
        });

    } catch (error) {
        console.error("Error fetching comments:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
