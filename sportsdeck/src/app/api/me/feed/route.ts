import { NextRequest, NextResponse } from "next/server";
import paginatedFindMany from "@/lib/pagination";
import { getAuthUser } from "@/lib/authHelper";
import { prisma } from "../../../../../prisma/db";

export async function GET(request: NextRequest) {
  const { user: decodedToken, error: authError } = await getAuthUser(request);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = decodedToken.userId;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);
  const params = request.nextUrl.searchParams;
  const pageSizeParam = params.get("pageSize");
  const pageParam = params.get("page");

  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      favoriteTeamId: true,
      following: {
        select: { followingId: true }
      }
    }
  });

  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const followedUserIds = me.following.map((f) => f.followingId);
  const threadOrFilters = [];
  if (me.favoriteTeamId) threadOrFilters.push({ teamId: me.favoriteTeamId });
  if (followedUserIds.length > 0) threadOrFilters.push({ authorId: { in: followedUserIds } });

    const postOrFilters: Array<
      { authorId: number } |
      { thread: { match: { OR: Array<{ homeTeamId: number } | { awayTeamId: number }> } } }
    > = [{ authorId: userId }];
    if (me.favoriteTeamId) {
      postOrFilters.push({
        thread: {
          match: {
            OR: [{ homeTeamId: me.favoriteTeamId }, { awayTeamId: me.favoriteTeamId }],
          },
        },
      });
    }

    const posts = await paginatedFindMany({
      modelName: "Post",
      orderBy: { updatedAt: "desc" },
      where: {
        OR: postOrFilters,
        isDeleted: false,
        isHidden: false
        },
      include: {
        history: {
          take: 1,
          orderBy: { createdAt: "desc" },
          select: {
            title: true,
            content: true
          },
        },
        polls: {
          where: { isDeleted: false }
        },
        comments: {
          where: {
            isHidden: false,
            isDeleted: false,
          },
          include: {
            history: {
              take: 1,
              orderBy: { createdAt: "desc" },
              select: {
                title: true,
                content: true,
              },
            },
            polls: {
              where: { isDeleted: false }
            },
          },
          orderBy: { updatedAt: "desc" },
        },
      },
      ...(pageParam && Number(pageParam) > 0 && { page: Number(pageParam) }),
      ...(pageSizeParam && Number(pageSizeParam) > 0 && { pageSize: Number(pageSizeParam) })
    });

  return NextResponse.json({ posts });
}

