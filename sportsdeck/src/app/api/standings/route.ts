import { prisma } from "../../../../prisma/db";
import { NextRequest, NextResponse } from "next/server";

const FINISHED_STATUSES = ["FINISHED", "TIMED"];

interface TeamStanding {
  id: number;
  name: string;
  logo: string | null;
  leagueId: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  homeWon: number;
  homeDrawn: number;
  homeLost: number;
  awayWon: number;
  awayDrawn: number;
  awayLost: number;
  points: number;
  last10Results: string[];
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const leagueIdParam = params.get("leagueId");

  try {
    const whereClause: Record<string, unknown> = {
      status: { in: FINISHED_STATUSES },
      homeTeamScore: { not: null },
      awayTeamScore: { not: null },
    };

    if (leagueIdParam && leagueIdParam !== "all") {
      const leagueId = Number(leagueIdParam);
      if (!isNaN(leagueId)) {
        whereClause.leagueId = leagueId;
      }
    }

    const matches = await prisma.match.findMany({
      where: whereClause,
      include: { homeTeam: true, awayTeam: true },
      orderBy: { matchDate: "asc" },
    });

    const teamMap = new Map<number, TeamStanding>();

    const getOrCreate = (team: { id: number; name: string; logo: string | null; leagueId: number }): TeamStanding => {
      if (!teamMap.has(team.id)) {
        teamMap.set(team.id, {
          id: team.id,
          name: team.name,
          logo: team.logo,
          leagueId: team.leagueId,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          homeWon: 0,
          homeDrawn: 0,
          homeLost: 0,
          awayWon: 0,
          awayDrawn: 0,
          awayLost: 0,
          points: 0,
          last10Results: [],
        });
      }
      return teamMap.get(team.id)!;
    };

    for (const match of matches) {
      if (match.homeTeamScore === null || match.awayTeamScore === null) continue;

      const home = getOrCreate(match.homeTeam);
      const away = getOrCreate(match.awayTeam);

      home.played++;
      away.played++;

      if (match.homeTeamScore > match.awayTeamScore) {
        home.won++;
        home.homeWon++;
        home.points += 3;
        home.last10Results.push("W");

        away.lost++;
        away.awayLost++;
        away.last10Results.push("L");
      } else if (match.homeTeamScore < match.awayTeamScore) {
        away.won++;
        away.awayWon++;
        away.points += 3;
        away.last10Results.push("W");

        home.lost++;
        home.homeLost++;
        home.last10Results.push("L");
      } else {
        home.drawn++;
        home.homeDrawn++;
        home.points += 1;
        home.last10Results.push("D");

        away.drawn++;
        away.awayDrawn++;
        away.points += 1;
        away.last10Results.push("D");
      }
    }

    const standings = Array.from(teamMap.values()).map((team) => {
      const last10 = team.last10Results.slice(-10);
      const last10Wins = last10.filter((r) => r === "W").length;
      const last10Losses = last10.filter((r) => r === "L").length;

      return {
        id: team.id,
        name: team.name,
        logo: team.logo,
        leagueId: team.leagueId,
        played: team.played,
        won: team.won,
        drawn: team.drawn,
        lost: team.lost,
        homeWon: team.homeWon,
        homeDrawn: team.homeDrawn,
        homeLost: team.homeLost,
        awayWon: team.awayWon,
        awayDrawn: team.awayDrawn,
        awayLost: team.awayLost,
        points: team.points,
        last10: last10,
        last10Wins,
        last10Losses,
      };
    });

    // Default sort: points descending, then won descending as tiebreaker
    standings.sort((a, b) => b.points - a.points || b.won - a.won);

    return NextResponse.json({ standings });
  } catch (error) {
    console.error("Standings GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
