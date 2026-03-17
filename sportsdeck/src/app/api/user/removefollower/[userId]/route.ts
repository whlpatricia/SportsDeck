import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams, getAuthUser } from "@/lib/authHelper";

export async function POST(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id: followerToRemoveId, error: idError } = await getUserIdFromParams(params);
  if (idError || followerToRemoveId === undefined) return idError;

  const { user: decodedToken, error: authError } = await getAuthUser(req);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;

  try {
    const existingFollow = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: followerToRemoveId,
          followingId: currentUserId,
        }
      }
    });

    if (!existingFollow) {
      return NextResponse.json({ error: "User is not following you" }, { status: 400 });
    }

    await prisma.follow.delete({
      where: {
        followerId_followingId: {
          followerId: followerToRemoveId,
          followingId: currentUserId,
        }
      }
    });

    return NextResponse.json({ message: "Successfully removed follower" }, { status: 200 });
  } catch (error) {
    console.error("Remove follower error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
