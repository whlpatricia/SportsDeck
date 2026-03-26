import { NextResponse } from "next/server";
import { prisma } from "../../../../prisma/db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get('q');

  try {
    const tags = await prisma.tag.findMany({
      where: search ? {
        name: {
          contains: search,
        }
      } : undefined,
      select: {
        id: true,
        name: true,
      },
      take: 20,
    });
    return NextResponse.json(tags);
  } catch (error) {
    console.error("Error fetching tags:", error);
    return NextResponse.json({ error: "Failed to fetch tags" }, { status: 500 });
  }
}
