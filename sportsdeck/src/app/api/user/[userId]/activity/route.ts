import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams, getOptionalAuthUser } from "@/lib/authHelper";

const MAX_RANGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id, error } = await getUserIdFromParams(params);
  if (error || id === undefined) return error;

  const { user: requestingUser } = await getOptionalAuthUser(req);
  const isOwnerOrAdmin =
    requestingUser?.role === "admin" || requestingUser?.userId === id;

  const url = new URL(req.url);
  const daysRaw = url.searchParams.get("days");
  const days = Number(daysRaw);

  if (!daysRaw || !Number.isInteger(days) || days < 1) {
    return NextResponse.json(
      { error: "Invalid or missing query param. Use ?days=N where N is an integer between 1 and 30" },
      { status: 400 }
    );
  }

  if (days > MAX_RANGE_DAYS) {
    return NextResponse.json(
      { error: `Date range cannot exceed ${MAX_RANGE_DAYS} days` },
      { status: 400 }
    );
  }

  const today = new Date();
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const start = new Date(end.getTime() - (days - 1) * DAY_MS);
  const endExclusive = new Date(end.getTime() + DAY_MS);

  const posts = await prisma.post.findMany({
    where: {
      authorId: id,
      isDeleted: false,
      ...(!isOwnerOrAdmin && { isHidden: false, isModerated: false }),
      createdAt: {
        gte: start,
        lt: endExclusive
      }
    },
    select: {
      createdAt: true
    }
  });

  const countByDate = new Map<string, number>();
  for (const post of posts) {
    const day = post.createdAt.toISOString().slice(0, 10);
    countByDate.set(day, (countByDate.get(day) ?? 0) + 1);
  }

  const activity: Array<{ date: string; postcount: number }> = [];
  for (let i = 0; i < days; i++) {
    const date = new Date(start.getTime() + i * DAY_MS).toISOString().slice(0, 10);
    activity.push({ date, postcount: countByDate.get(date) ?? 0 });
  }

  return NextResponse.json({
    userId: id,
    days,
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
    activity
  });
}
