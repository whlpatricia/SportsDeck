import { prisma } from "../../../../prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { checkString, checkLeague } from "@/lib/checkType";
import paginatedFindMany from "@/lib/pagination";
import { getAuthUser } from "@/lib/authHelper";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const nameParam = params.get("name");
  const leagueIdParam = params.get("leagueId");
  const leagueParam =
    leagueIdParam && leagueIdParam !== "all"
      ? Number(leagueIdParam)
      : null;
  const pageParam = params.get("page");
  const pageSizeParam = params.get("pageSize");

  const teams = await paginatedFindMany({
    modelName: "Team",
    orderBy: { name: "asc" },
    where: {
      ...(nameParam && {
        name: {
          contains: nameParam,
        },
      }),
      ...(leagueParam !== null && !Number.isNaN(leagueParam) && {leagueId: leagueParam}),
    },
    // invalid page/pageSize will result in default args
    ...(pageParam && Number(pageParam) > 0 && { page: Number(pageParam) }),
    ...(pageSizeParam && Number(pageSizeParam) > 0 && { pageSize: Number(pageSizeParam) })
  });

  return NextResponse.json({ teams });
}

export async function POST(request: Request) {
  const { user: decodedToken, error: authError } = await getAuthUser(request);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  
  if (decodedToken.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body"}, { status: 400 });
  }

  const name = body.name;
  const logo = body.logo;
  const leagueId = body.leagueId;

  let validation = await checkString(name, "name", true);
  if (validation.error) return validation.error;

  validation = await checkLeague(leagueId);
  if (validation.error) return validation.error;

  try {
    const team = await prisma.team.create({
      data: {
        name: name.trim(),
        leagueId: Number(leagueId),
        logo: logo || null,
      }
    });

    return NextResponse.json({ team }, { status: 201 });
  } catch (error) {
    const e = error as { code?: string };
    if (e.code === "P2002") {
      return NextResponse.json({ error: "team name already exists" }, { status: 409 });
    }
    console.error("Team creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

