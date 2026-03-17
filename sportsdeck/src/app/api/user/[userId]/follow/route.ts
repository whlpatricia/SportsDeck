import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams, getAuthUser } from "@/lib/authHelper";

export async function POST(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id: targetUserId, error: idError } = await getUserIdFromParams(params);
  if (idError || targetUserId === undefined) return idError;

  const { user: decodedToken, error: authError } = await getAuthUser(req);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;

  if (currentUserId === targetUserId) {
    return NextResponse.json({ error: "Cannot follow yourself" }, { status: 400 });
  }

  try {
    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const existingFollow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: currentUserId,
          followingId: targetUserId,
        }
      }
    });

    if (existingFollow) {
      return NextResponse.json({ error: "Already following this user" }, { status: 409 });
    }

    const follow = await prisma.follow.create({
      data: {
        followerId: currentUserId,
        followingId: targetUserId,
      }
    });

    return NextResponse.json({ message: "Successfully followed user", follow }, { status: 200 });
  } catch (error) {
    console.error("Follow error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
