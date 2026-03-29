import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams } from "@/lib/authHelper";

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id, error } = await getUserIdFromParams(params);
  if (error || id === undefined) return error;

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        favoriteTeam: true,
        _count: {
          select: {
            following: true,
            followedBy: true
          }
        },
      },
      omit: {
        password: true,
        googleId: true
      }
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }


    return NextResponse.json({
      user: {
        ...user,
        _count: {
          following: user._count.following,
          followers: user._count.followedBy,
        },
      },
    }, { status: 200 });

  } catch (error) {
    console.error("Profile GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
