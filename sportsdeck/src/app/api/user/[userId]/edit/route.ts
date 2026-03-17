import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams, getAuthUser } from "@/lib/authHelper";

export async function PUT(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id, error: idError } = await getUserIdFromParams(params);
  if (idError || id === undefined) return idError;

    const { user: decodedToken, error: authError, banned: banStatus } = await getAuthUser(req);
    if (!banStatus && authError) return authError;
    if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (decodedToken.userId !== id && decodedToken.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid or missing JSON body" }, { status: 400 });
    }
    const { favoriteTeamId, avatar, username } = body;

    const dataToUpdate: any = {};
    
    if (favoriteTeamId !== undefined) {
      dataToUpdate.favoriteTeamId = favoriteTeamId === null ? null : parseInt(favoriteTeamId, 10);
      if (dataToUpdate.favoriteTeamId !== null && isNaN(dataToUpdate.favoriteTeamId)) {
         return NextResponse.json({ error: "Invalid favoriteTeamId" }, { status: 400 });
      }
    }
    
    if (avatar !== undefined) {
      dataToUpdate.avatar = avatar;
    }
    
    if (username !== undefined) {
      dataToUpdate.username = username;
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: dataToUpdate,
      select: {
        id: true,
        username: true,
        avatar: true,
        favoriteTeamId: true,
        favoriteTeam: true
      }
    });

    return NextResponse.json({ message: "Profile updated successfully", user: updatedUser }, { status: 200 });

  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
