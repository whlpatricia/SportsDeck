import { NextResponse } from "next/server";
import { prisma } from "../../../../../prisma/db";
import { MatchThreadService } from "@/lib/matchThreadService";
import { getAuthUser } from "@/lib/authHelper";

const CRON_SECRET = process.env.CRON_SECRET;

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  const isCronSecretValid = CRON_SECRET && authHeader === `Bearer ${CRON_SECRET}`;
  
  if (!isCronSecretValid) {
    const { user: decodedToken, error: authError } = await getAuthUser(request);
    if (authError || !decodedToken || decodedToken.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const league = await prisma.league.findFirst({ where: { name: { contains: 'Premier League' } } });
    if (league) {
      await MatchThreadService.syncMatchThreads(league.id);
    }
    return NextResponse.json({ success: true, message: "Match threads sync completed." });
  } catch (error: any) {
    console.error("Error during match threads sync:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return POST(request);
}
