import { NextResponse } from "next/server";
import { SportsApiService } from "@/lib/sportsApiService";
import { getAuthUser } from "@/lib/authHelper";

const CRON_SECRET = process.env.CRON_SECRET;

/**
 * API route to manually trigger or schedule the Premier League sync.
 * Can be called with:
 * 1. Bearer Token (if user is admin)
 * 2. Authorization: Bearer <CRON_SECRET> (for external cron jobs)
 */
export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  
  // Check for CRON_SECRET if defined
  const isCronSecretValid = CRON_SECRET && authHeader === `Bearer ${CRON_SECRET}`;
  
  if (!isCronSecretValid) {
    // Fallback to normal admin check
    const { user: decodedToken, error: authError } = await getAuthUser(request);
    
    if (authError || !decodedToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (decodedToken.role !== "admin") {
      return NextResponse.json({ error: "Forbidden: Admin only" }, { status: 403 });
    }
  }

  try {
    console.log("Starting scheduled/manual sync for Premier League (PL)...");
    
    // Seed data handles competition, teams, and matches (upserts)
    // Using "PL" for Premier League
    await SportsApiService.seedData("PL");
    
    return NextResponse.json({ 
      success: true, 
      message: "Premier League data sync completed successfully." 
    });
  } catch (error: any) {
    console.error("Error during Premier League sync:", error);
    return NextResponse.json({ 
      error: "Failed to sync Premier League data", 
      details: error.message 
    }, { status: 500 });
  }
}

// Allow GET for easier testing/manual trigger from browser if needed (still secured)
export async function GET(request: Request) {
  return POST(request);
}

