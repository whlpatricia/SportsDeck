import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams } from "@/lib/authHelper";

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id, error } = await getUserIdFromParams(params);
  if (error || id === undefined) return error;

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        avatar: true,
        favoriteTeam: true,
        followedBy: {
          orderBy: { createdAt: "desc" },
          select: {
            follower: {
              select: {
                id: true,
                username: true,
                avatar: true,
              }
            }
          }
        },
        following: {
          orderBy: { createdAt: "desc" },
          select: {
            following: {
              select: {
                id: true,
                username: true,
                avatar: true,
              }
            }
          }
        },
        discussionThreads: {
          orderBy: { createdAt: "desc" }
        },
        posts: {
          where: {
            isHidden: false,
            author: {
              isBanned: false
            }
          },
          include: {
            history: {
              orderBy: { createdAt: "desc" },
              take: 1
            }
          },
          orderBy: { createdAt: "desc" }
        }
      }
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { followedBy, following, ...rest } = user;

    return NextResponse.json({
      ...rest,
      followers: followedBy.map((f) => f.follower),
      following: following.map((f) => f.following)
    }, { status: 200 });

  } catch (error) {
    console.error("Profile GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
