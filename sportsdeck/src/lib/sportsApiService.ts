import { prisma } from "../../prisma/db";

const API_KEY = process.env.FOOTBALL_DATA_API_KEY;
const BASE_URL = "https://api.football-data.org/v4";

/**
 * Service to interface with football-data.org API
 */
export class SportsApiService {
  /**
   * Helper method to fetch from the API
   */
  private static async fetchApi(endpoint: string) {
    if (!API_KEY) {
      console.warn("FOOTBALL_DATA_API_KEY is not defined in environment variables. API calls will fail.");
      throw new Error("FOOTBALL_DATA_API_KEY is not defined");
    }

    const response = await fetch(`${BASE_URL}${endpoint}`, {
      headers: {
        "X-Auth-Token": API_KEY,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Failed to fetch from football-data.org: ${response.status} ${response.statusText} ${JSON.stringify(errorData)}`);
    }

    return response.json();
  }

  /**
   * Seeds the database with competition, teams, and matches for a given competition code (e.g., 'PL', 'CL')
   */
  static async seedData(competitionCode: string) {
    console.log(`Seeding data for competition: ${competitionCode}...`);
    
    // 1. Fetch competition info
    const competition = await this.fetchApi(`/competitions/${competitionCode}`);
    
    // 2. Upsert League
    const league = await prisma.league.upsert({
      where: { id: competition.id },
      update: { name: competition.name },
      create: { 
        id: competition.id, 
        name: competition.name 
      },
    });
    console.log(`League ${league.name} (ID: ${league.id}) upserted.`);

    // 3. Fetch and upsert teams for this competition
    const teamsData = await this.fetchApi(`/competitions/${competitionCode}/teams`);
    console.log(`Found ${teamsData.teams.length} teams.`);
    
    for (const teamData of teamsData.teams) {
      await prisma.team.upsert({
        where: { id: teamData.id },
        update: {
          name: teamData.name,
          logo: teamData.crest,
          venue: teamData.venue || null,
          leagueId: league.id,
        },
        create: {
          id: teamData.id,
          name: teamData.name,
          logo: teamData.crest,
          venue: teamData.venue || null,
          leagueId: league.id,
        },
      });
    }
    console.log(`Teams for ${competitionCode} upserted.`);

    // 4. Fetch and upsert matches for this competition
    await this.updateMatches(competitionCode);
    console.log(`Seeding for ${competitionCode} completed.`);
  }

  /**
   * Updates matches for a given competition
   */
  static async updateMatches(competitionCode: string) {
    console.log(`Updating matches for competition: ${competitionCode}...`);
    
    const matchesData = await this.fetchApi(`/competitions/${competitionCode}/matches`);
    const competitionId = matchesData.competition.id;
    
    // Ensure league exists
    const league = await prisma.league.findUnique({
      where: { id: competitionId }
    });

    if (!league) {
      await prisma.league.create({
        data: {
          id: competitionId,
          name: matchesData.competition.name
        }
      });
    }

    let updatedCount = 0;
    for (const matchData of matchesData.matches) {
      // Ensure teams exist (in case we didn't run seedData first)
      const homeTeam = await this.ensureTeamExists(matchData.homeTeam, competitionId);
      await this.ensureTeamExists(matchData.awayTeam, competitionId);

      const venue = matchData.venue || homeTeam.venue || "TBD";

      await prisma.match.upsert({
        where: { id: matchData.id },
        update: {
          homeTeamScore: matchData.score?.fullTime?.home ?? null,
          awayTeamScore: matchData.score?.fullTime?.away ?? null,
          status: matchData.status,
          matchDate: new Date(matchData.utcDate),
          venue: venue,
        },
        create: {
          id: matchData.id,
          homeTeamId: matchData.homeTeam.id,
          awayTeamId: matchData.awayTeam.id,
          matchDate: new Date(matchData.utcDate),
          venue: venue,
          homeTeamScore: matchData.score?.fullTime?.home ?? null,
          awayTeamScore: matchData.score?.fullTime?.away ?? null,
          status: matchData.status,
          leagueId: competitionId,
        },
      });
      updatedCount++;
    }
    
    console.log(`Updated ${updatedCount} matches for ${competitionCode}.`);
  }

  /**
   * Synchronizes matches for a specific date range.
   * Useful for the "real-time, not live" requirement (e.g., syncing everything up to yesterday).
   * @param dateFrom Format YYYY-MM-DD
   * @param dateTo Format YYYY-MM-DD
   */
  static async syncMatchesForDateRange(dateFrom: string, dateTo: string, competitionCode?: string) {
    console.log(`Syncing matches from ${dateFrom} to ${dateTo}...`);
    
    const endpoint = competitionCode 
      ? `/competitions/${competitionCode}/matches?dateFrom=${dateFrom}&dateTo=${dateTo}`
      : `/matches?dateFrom=${dateFrom}&dateTo=${dateTo}`;
      
    const matchesData = await this.fetchApi(endpoint);
    let updatedCount = 0;

    for (const matchData of matchesData.matches) {
      const competitionId = matchData.competition.id;
      
      await this.ensureLeagueExists(competitionId, matchData.competition.name);
      const homeTeam = await this.ensureTeamExists(matchData.homeTeam, competitionId);
      await this.ensureTeamExists(matchData.awayTeam, competitionId);

      const venue = matchData.venue || homeTeam.venue || "TBD";

      await prisma.match.upsert({
        where: { id: matchData.id },
        update: {
          homeTeamScore: matchData.score?.fullTime?.home ?? null,
          awayTeamScore: matchData.score?.fullTime?.away ?? null,
          status: matchData.status,
          matchDate: new Date(matchData.utcDate),
          venue: venue,
        },
        create: {
          id: matchData.id,
          homeTeamId: matchData.homeTeam.id,
          awayTeamId: matchData.awayTeam.id,
          matchDate: new Date(matchData.utcDate),
          venue: venue,
          homeTeamScore: matchData.score?.fullTime?.home ?? null,
          awayTeamScore: matchData.score?.fullTime?.away ?? null,
          status: matchData.status,
          leagueId: competitionId,
        },
      });
      updatedCount++;
    }

    console.log(`Synced ${updatedCount} matches for the range ${dateFrom} to ${dateTo}.`);
  }

  /**
   * Updates currently live matches
   */
  static async updateLiveMatches() {
    console.log("Updating live matches...");
    
    const matchesData = await this.fetchApi("/matches?status=LIVE");
    let updatedCount = 0;
    
    for (const matchData of matchesData.matches) {
      const competitionId = matchData.competition.id;
      
      // Ensure teams and league exist
      await this.ensureLeagueExists(competitionId, matchData.competition.name);
      const homeTeam = await this.ensureTeamExists(matchData.homeTeam, competitionId);
      await this.ensureTeamExists(matchData.awayTeam, competitionId);

      const venue = matchData.venue || homeTeam.venue || "TBD";

      await prisma.match.upsert({
        where: { id: matchData.id },
        update: {
          homeTeamScore: matchData.score?.fullTime?.home ?? null,
          awayTeamScore: matchData.score?.fullTime?.away ?? null,
          status: matchData.status,
          matchDate: new Date(matchData.utcDate),
          venue: venue,
        },
        create: {
          id: matchData.id,
          homeTeamId: matchData.homeTeam.id,
          awayTeamId: matchData.awayTeam.id,
          matchDate: new Date(matchData.utcDate),
          venue: venue,
          homeTeamScore: matchData.score?.fullTime?.home ?? null,
          awayTeamScore: matchData.score?.fullTime?.away ?? null,
          status: matchData.status,
          leagueId: competitionId,
        },
      });
      updatedCount++;
    }
    
    console.log(`Updated ${updatedCount} live matches.`);
  }

  /**
   * Helper to ensure a league exists
   */
  private static async ensureLeagueExists(leagueId: number, name: string) {
    const existingLeague = await prisma.league.findUnique({
      where: { id: leagueId }
    });

    if (!existingLeague) {
      await prisma.league.create({
        data: {
          id: leagueId,
          name: name
        }
      });
    }
  }

  /**
   * Helper to ensure a team exists in the database
   */
  private static async ensureTeamExists(teamData: any, leagueId: number) {
    let team = await prisma.team.findUnique({
      where: { id: teamData.id }
    });

    if (!team) {
      team = await prisma.team.create({
        data: {
          id: teamData.id,
          name: teamData.name,
          logo: teamData.crest,
          leagueId: leagueId,
          venue: teamData.venue || null
        }
      });
    }
    return team;
  }
}
