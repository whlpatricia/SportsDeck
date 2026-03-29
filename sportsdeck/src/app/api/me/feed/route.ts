import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, sanitizePost } from "@/lib/authHelper";
import { prisma } from "../../../../../prisma/db";

export async function GET(request: NextRequest) {
  const { user: decodedToken, error: authError } = await getAuthUser(request);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = decodedToken.userId;

  try {
    const me = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        following: { select: { followingId: true } },
        favoriteTeam: true
      }
    });

    if (!me) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const followedUserIds = me.following.map((f) => f.followingId);

    // 1. Unified Feed: Posts from followed users + Threads from favorite team
    // We'll fetch them separately and the frontend can sort or display them.
    // For a "clean" look, we'll get the 20 most recent relevant items.
    
    const postsFromFollowing = await prisma.post.findMany({
      where: {
        authorId: { in: followedUserIds },
        isDeleted: false,
        isHidden: false,
        isModerated: false,
      },
      include: {
        author: { select: { id: true, username: true, avatar: true } },
        thread: {
            include: {
                mainPost: { include: { history: { take: 1, orderBy: { createdAt: 'desc' } } } }
            }
        },
        history: { orderBy: { createdAt: "desc" }, take: 1 },
        _count: { select: { comments: true } }
      },
      orderBy: { createdAt: "desc" },
      take: 15
    });

    let teamThreads: any[] = [];
    if (me.favoriteTeamId) {
        teamThreads = await prisma.discussionThread.findMany({
            where: {
                OR: [
                    { teamId: me.favoriteTeamId },
                    { match: { OR: [{ homeTeamId: me.favoriteTeamId }, { awayTeamId: me.favoriteTeamId }] } }
                ],
                isDeleted: false,
                authorId: { not: userId } // EXCLUDE SELF
            },
            include: {
                author: { select: { id: true, username: true, avatar: true } },
                mainPost: {
                    include: {
                        history: { orderBy: { createdAt: "desc" }, take: 1 }
                    }
                },
                tags: true,
                _count: { select: { posts: true } }
            },
            orderBy: { createdAt: "desc" },
            take: 10
        });
    }

    // 2. Right Column Data: Matches
    let teamMatches: any[] = [];
    if (me.favoriteTeamId) {
      teamMatches = await prisma.match.findMany({
        where: {
          OR: [{ homeTeamId: me.favoriteTeamId }, { awayTeamId: me.favoriteTeamId }],
          status: "FINISHED"
        },
        include: { homeTeam: true, awayTeam: true },
        orderBy: { matchDate: "desc" },
        take: 5
      });
    }

    // 3. Right Column Data: Interactions (Comments on my posts)
    const interactions = await prisma.post.findMany({
      where: {
        parentPost: { authorId: userId },
        authorId: { not: userId },
        isDeleted: false,
        isHidden: false,
        isModerated: false,
      },
      include: {
        author: { select: { id: true, username: true, avatar: true } },
        history: { orderBy: { createdAt: "desc" }, take: 1 }
      },
      orderBy: { createdAt: "desc" },
      take: 10
    });

    return NextResponse.json({
      communityFeed: {
        following: postsFromFollowing.map((p: any) => sanitizePost(p, decodedToken)),
        teamThreads: teamThreads.map((t: any) => ({
          ...t,
          mainPost: t.mainPost ? sanitizePost(t.mainPost, decodedToken) : null,
        })),
      },
      dashboard: {
        matches: teamMatches,
        interactions: interactions.map((p: any) => sanitizePost(p, decodedToken)),
        team: me.favoriteTeam
      }
    });
  } catch (err) {
    console.error("Feed error:", err);
    return NextResponse.json({ error: "Failed to fetch feed" }, { status: 500 });
  }
}
