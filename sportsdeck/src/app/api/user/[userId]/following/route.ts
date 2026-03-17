import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams, getAuthUser } from "@/lib/authHelper";
import paginatedFindMany from "@/lib/pagination";

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id: targetUserId, error: idError } = await getUserIdFromParams(params);
  if (idError || targetUserId === undefined) return idError;

  const { searchParams } = new URL(req.url);
  const pageSizeParam = searchParams.get("pageSize");
  const pageParam = searchParams.get("page");

  const { error: authError } = await getAuthUser(req);
  if (authError) return authError;

  try {
    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const following = await paginatedFindMany({
      modelName: "Follow",
      where: { followerId: targetUserId },
      orderBy: { createdAt: "desc" },
      include: {
        following: {
          select: {
            id: true,
            username: true,
            avatar: true,
          },
        },
      },
      ...(pageParam && Number(pageParam) > 0 && { page: Number(pageParam) }),
      ...(pageSizeParam && Number(pageSizeParam) > 0 && { pageSize: Number(pageSizeParam) }),
    });

    return NextResponse.json(
      {
        following: {
          ...following,
          items: following.items.map((f) => (f as { following: unknown }).following),
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Get following error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
