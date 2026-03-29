import paginatedFindMany from "@/lib/pagination";
import { prisma } from "../../../../../prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, getOptionalAuthUser, buildPostVisibilityWhere, sanitizePost } from "@/lib/authHelper";

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ threadId: string }> }
) {
    const { threadId: threadIdParam } = await params;
    const threadId = Number(threadIdParam);
    if (isNaN(threadId)) {
        return NextResponse.json({ error: "Invalid thread id" }, { status: 400 });
    }

    const { user: requestingUser } = await getOptionalAuthUser(_request);

    try {
        const thread = await prisma.discussionThread.findUnique({
            where: { 
              id: threadId,
              mainPost: buildPostVisibilityWhere(requestingUser),
            },
            include: {
                team: true,
                match: { 
                  include: {
                    homeTeam: { select: { name: true } },
                    awayTeam: { select: { name: true } },
                  }
                },
                tags: true,
                mainPost: {
                    include: {
                        history: {
                          orderBy: { createdAt: "desc" },
                          take: 1,
                        },
                        author: {
                            select: {
                                username: true,
                                avatar: true
                            }
                        },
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
                    },
                    },
                },
            });


        if (!thread) {
            return NextResponse.json({ error: "thread not found" }, { status: 404 });
        }

        const posts = await paginatedFindMany({
            modelName: "Post",
            where: {
                parentId: thread.mainPost.id,
                ...buildPostVisibilityWhere(requestingUser),
            },
            orderBy: {
                comments: {
                    _count: "desc",
                },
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
        });

        const closedStatuses = ['FINISHED', 'TIMED'];
        const isClosed = thread.match
          ? closedStatuses.includes(thread.match.status.toUpperCase())
          : false;

        return NextResponse.json({ 
          mainPost: sanitizePost(thread.mainPost, requestingUser),
          comments: {
            ...posts,
            data: (posts.data as any[]).map((p) => sanitizePost(p, requestingUser)),
          },
          tags: thread.tags,
          isClosed,
          match: thread.match,
          sentimentOverall: thread.sentimentOverall,
          sentimentHome: thread.sentimentHome,
          sentimentAway: thread.sentimentAway,
         });

    } catch {
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ threadId: string }> }
) {
  const { user: decodedToken, error: authError } = await getAuthUser(_request);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;
  const isAdmin = decodedToken.role === "admin";

  const { threadId: threadIdParam } = await params;
  const threadId = Number(threadIdParam);
  if (isNaN(threadId)) {
    return NextResponse.json({ error: "Invalid thread ID" }, { status: 400 });
  }

  const body = await _request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  
  const thread = await prisma.discussionThread.findUnique({
      where: { id: threadId },
      select: { authorId: true }
    });

    if (!thread) {
      return NextResponse.json({ error: "thread not found" }, { status: 404 });
    }

    // Authorization check: Admin or the original author
    if (!isAdmin && thread.authorId !== currentUserId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updatedThread = await prisma.discussionThread.update({
      where: { id: threadId },
      data: {
        isDeleted: true
      }
    });

    return NextResponse.json({ updatedThread });
}
