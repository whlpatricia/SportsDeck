import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams, getAuthUser } from "@/lib/authHelper";

export async function POST(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id: targetUserId, error: idError } = await getUserIdFromParams(params);
  if (idError || targetUserId === undefined) return idError;

  const { user: decodedToken, error: authError } = await getAuthUser(req);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (decodedToken.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
  }

  if (decodedToken.userId === targetUserId) {
    return NextResponse.json({ error: "Self ban not permitted" }, { status: 400 });
  }

  try {
    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (targetUser.isBanned) {
      return NextResponse.json({ error: "User is already banned" }, { status: 400 });
    }

    const updatedUser = await prisma.user.update({
      where: { id: targetUserId },
      data: { isBanned: true }
    });

    await prisma.post.updateMany({
        where: { authorId: targetUserId },
        data: { isHidden: true },
    });

    return NextResponse.json({ 
      message: "User banned successfully", 
      user: { id: updatedUser.id, isBanned: updatedUser.isBanned } 
    }, { status: 200 });

  } catch (error) {
    console.error("Ban user error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
