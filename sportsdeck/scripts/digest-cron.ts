import cron from "node-cron";
import { DigestService } from "../src/lib/digestService";
import dotenv from "dotenv";
import { prisma } from "../prisma/db";

// Load environment variables
dotenv.config();

const INTERVAL_MINUTES = parseInt(process.env.DIGEST_INTERVAL_MINUTES || "1440", 10); // Default 1440m = 24h
const PREMIER_LEAGUE_CODE = "PL"; 

async function runDigest() {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] Starting AI digest generation...`);
  
  try {
    const league = await prisma.league.findFirst({
      where: { name: { contains: "Premier League" } }
    });

    if (!league) {
      console.error(`[${timestamp}] Premier League not found. Run sync first.`);
      return;
    }

    await DigestService.generateDailyDigest(league.id);
    console.log(`[${timestamp}] Digest generation completed.`);
  } catch (error: any) {
    console.error(`[${timestamp}] Digest generation failed:`, error.message);
  }
}

// 1. Run immediately on command
console.log(`Starting digest service...`);
console.log(`Interval set to: every ${INTERVAL_MINUTES} minutes.`);
runDigest();

// 2. Schedule
// Cron expression: */n * * * * for every n minutes
cron.schedule(`*/${INTERVAL_MINUTES} * * * *`, () => {
  runDigest();
});

console.log("Digest scheduler is active. Press Ctrl+C to stop.");
