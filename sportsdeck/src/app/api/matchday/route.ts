import { prisma } from "../../../../prisma/db";
import { NextRequest, NextResponse } from "next/server";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseDateParam(dateParam: string | null) {
  if (!dateParam) {
    return new Date();
  }

  const parts = dateParam.split("-");
  if (parts.length !== 3) {
    return null;
  }

  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);

  if ([year, month, day].some(Number.isNaN)) {
    return null;
  }

  return new Date(Date.UTC(year, month, day, 12, 0, 0, 0));
}

function formatDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function startOfUtcDay(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

function endOfUtcDay(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
}

export async function GET(request: NextRequest) {
  const selectedDate = parseDateParam(request.nextUrl.searchParams.get("date"));

  if (!selectedDate) {
    return NextResponse.json({ error: "Invalid date format. Use YYYY-MM-DD" }, { status: 400 });
  }

  const selectedDay = startOfUtcDay(selectedDate);
  const weekStart = new Date(selectedDay);
  weekStart.setUTCDate(selectedDay.getUTCDate() - selectedDay.getUTCDay());
  const weekEnd = new Date(weekStart.getTime() + (6 * MS_PER_DAY));

  try {
    const matches = await prisma.match.findMany({
      where: {
        matchDate: {
          gte: startOfUtcDay(weekStart),
          lte: endOfUtcDay(weekEnd),
        },
      },
      select: {
        matchDate: true,
      },
      orderBy: {
        matchDate: "asc",
      },
    });

    const countsByDate = new Map<string, number>();
    for (const match of matches) {
      const key = formatDateKey(match.matchDate);
      countsByDate.set(key, (countsByDate.get(key) ?? 0) + 1);
    }

    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weekStart.getTime() + (index * MS_PER_DAY));
      const key = formatDateKey(date);
      return {
        date: key,
        matchCount: countsByDate.get(key) ?? 0,
      };
    });

    return NextResponse.json({
      selectedDate: formatDateKey(selectedDay),
      weekStart: formatDateKey(weekStart),
      weekEnd: formatDateKey(weekEnd),
      days,
    });
  } catch (error) {
    console.error("Matchday GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
