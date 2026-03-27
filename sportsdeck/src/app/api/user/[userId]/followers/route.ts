import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams } from "@/lib/authHelper";
import paginatedFindMany from "@/lib/pagination";

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id: targetUserId, error: idError } = await getUserIdFromParams(params);
  if (idError || targetUserId === undefined) return idError;

  const { searchParams } = new URL(req.url);
  const pageSizeParam = searchParams.get("pageSize");
  const pageParam = searchParams.get("page");

  try {
    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const followers = await paginatedFindMany({
      modelName: "Follow",
      where: { followingId: targetUserId },
      orderBy: { createdAt: "desc" },
      include: {
        follower: {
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
        followers: {
          data: followers.data.map((f) => (f as { follower: unknown }).follower),
          pagination: followers.pagination,
        },
      }
    );
  } catch (error) {
    console.error("Get followers error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
