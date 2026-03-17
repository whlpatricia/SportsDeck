import { prisma } from "../../../../prisma/db";
import { Prisma } from "../../../../prisma/generated/client";
import { NextRequest, NextResponse } from "next/server";

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const dateParam = params.get("date"); // Expected format: YYYY-MM-DD
  const pageParam = params.get("page");
  const pageSizeParam = params.get("pageSize");

  const page = pageParam && Number(pageParam) > 0 ? Number(pageParam) : 1;
  let pageSize = pageSizeParam && Number(pageSizeParam) > 0 ? Number(pageSizeParam) : DEFAULT_PAGE_SIZE;
  if (pageSize > MAX_PAGE_SIZE) pageSize = MAX_PAGE_SIZE;

  const whereClause: Prisma.MatchWhereInput = {};

  if (dateParam) {
    const parts = dateParam.split("-");
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1; // 0-indexed
      const day = parseInt(parts[2], 10);

      if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
        const startOfDay = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
        const endOfDay = new Date(Date.UTC(year, month, day, 23, 59, 59, 999));

        whereClause.matchDate = {
          gte: startOfDay,
          lte: endOfDay,
        };
      } else {
        return NextResponse.json({ error: "Invalid date format. Use YYYY-MM-DD" }, { status: 400 });
      }
    } else {
      return NextResponse.json({ error: "Invalid date format. Use YYYY-MM-DD" }, { status: 400 });
    }
  }

  try {
    const totalCount = await prisma.match.count({ where: whereClause });
    const skip = (page - 1) * pageSize;

    const matches = await prisma.match.findMany({
      where: whereClause,
      orderBy: { matchDate: "asc" },
      include: {
        homeTeam: true,
        awayTeam: true,
        league: true,
      },
      skip,
      take: pageSize,
    });

    return NextResponse.json({
      items: matches,
      totalCount,
      page,
      pageSize,
      totalPages: Math.ceil(totalCount / pageSize),
    });
  } catch (error) {
    console.error("Matches GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
