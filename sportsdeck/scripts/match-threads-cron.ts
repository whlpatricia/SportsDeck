import cron from "node-cron";
import { MatchThreadService } from "../src/lib/matchThreadService";
import dotenv from "dotenv";
import { prisma } from "../prisma/db";

// Load environment variables
dotenv.config();

const INTERVAL_MINUTES = parseInt(process.env.THREAD_SYNC_INTERVAL_MINUTES || "120", 10); // Default 2 hours

async function runThreadSync() {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] Starting match thread synchronization...`);
  
  try {
    const league = await prisma.league.findFirst({
      where: { name: { contains: "Premier League" } }
    });

    if (!league) {
      console.error(`[${timestamp}] Premier League not found. Run sync first.`);
      return;
    }

    await MatchThreadService.syncMatchThreads(league.id);
    console.log(`[${timestamp}] Match thread sync completed.`);
  } catch (error: any) {
    console.error(`[${timestamp}] Match thread sync failed:`, error.message);
  }
}

// 1. Run immediately on command
console.log(`Starting match thread service...`);
console.log(`Interval set to: every ${INTERVAL_MINUTES} minutes.`);
runThreadSync();

// 2. Schedule
cron.schedule(`*/${INTERVAL_MINUTES} * * * *`, () => {
  runThreadSync();
});

console.log("Match thread scheduler is active. Press Ctrl+C to stop.");
