import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getUserIdFromParams, getOptionalAuthUser } from "@/lib/authHelper";

const DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id, error } = await getUserIdFromParams(params);
  if (error || id === undefined) return error;

  const { user: requestingUser } = await getOptionalAuthUser(req);
  const isOwnerOrAdmin =
    requestingUser?.role === "admin" || requestingUser?.userId === id;

  // Window: today (inclusive) going back 29 days, so 30 buckets total
  const today = new Date();
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const start = new Date(end.getTime() - (DAYS - 1) * DAY_MS);
  const endExclusive = new Date(end.getTime() + DAY_MS);

  const posts = await prisma.post.findMany({
    where: {
      authorId: id,
      isDeleted: false,
      ...(!isOwnerOrAdmin && { isHidden: false, isModerated: false }),
      createdAt: { gte: start, lt: endExclusive },
    },
    select: { createdAt: true },
  });

  // Bucket posts into UTC date strings
  const countByDate = new Map<string, number>();
  for (const post of posts) {
    const day = post.createdAt.toISOString().slice(0, 10);
    countByDate.set(day, (countByDate.get(day) ?? 0) + 1);
  }

  // Emit one entry per day so the caller always gets exactly 30 ordered points
  const activity: Array<{ date: string; postcount: number }> = [];
  for (let i = 0; i < DAYS; i++) {
    const date = new Date(start.getTime() + i * DAY_MS).toISOString().slice(0, 10);
    activity.push({ date, postcount: countByDate.get(date) ?? 0 });
  }

  return NextResponse.json({
    userId: id,
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
    activity,
  });
}
