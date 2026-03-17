import cron from "node-cron";
import { SportsApiService } from "../src/lib/sportsApiService";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const INTERVAL_MINUTES = parseInt(process.env.CRON_INTERVAL_MINUTES || "60", 10);
const COMPETITION_CODE = "PL"; // Premier League

async function runSync() {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] Starting scheduled sync for ${COMPETITION_CODE}...`);
  
  try {
    // seedData handles competition, teams, and matches (upserting as it goes)
    await SportsApiService.seedData(COMPETITION_CODE);
    console.log(`[${timestamp}] Sync completed successfully.`);
  } catch (error: any) {
    console.error(`[${timestamp}] Sync failed:`, error.message);
  }
}

// 1. Run immediately on command (startup)
console.log(`Starting cron service for ${COMPETITION_CODE}...`);
console.log(`Interval set to: every ${INTERVAL_MINUTES} minutes.`);
runSync();

// 2. Schedule for every n minutes
// Cron expression: */n * * * *
cron.schedule(`*/${INTERVAL_MINUTES} * * * *`, () => {
  runSync();
});

console.log("Cron scheduler is active. Press Ctrl+C to stop.");
