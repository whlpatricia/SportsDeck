import { prisma } from "../../../../../prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/authHelper";

// GET
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ teamId: string }> }
) {
    const { teamId: teamIdParam } = await params;
    const teamId = Number(teamIdParam); // use [id]
    if (isNaN(teamId)) {
        return NextResponse.json({ error: "Invalid team id" }, { status: 400 });
    }

    try {
        const team = await prisma.team.findUnique({
            where: { id: teamId },
            include: {
                league: true,
                favoriteByUsers: { select: { id: true, username: true } },
                discussionThreads: {
                  include: {
                    mainPost: true
                  }
                },
            },
        });

        if (!team) {
            return NextResponse.json({ error: "Team not found" }, { status: 404 });
        }

        team.discussionThreads = team.discussionThreads.filter(
          (thread) => !thread.mainPost.isDeleted && !thread.mainPost.isHidden
        );

        return NextResponse.json({ team });
    } catch {
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

// PUT
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ teamId: string }> }
) {
    // Authenticate user using lib/authHelper.ts
    const auth = await getAuthUser(request);
    if ("error" in auth) return auth.error;

    const user = auth.user;
    if (user.role !== "admin") {
        return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { teamId: teamIdParam } = await params;
    const teamId = Number(teamIdParam); // use [teamId]
    if (isNaN(teamId)) {
        return NextResponse.json({ error: "Invalid team id" }, { status: 400 });
    }

    // Parse request body
    let body: any;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { name, logo, leagueId } = body;

    if (!name && !logo && !leagueId) {
        return NextResponse.json(
            { error: "At least one of 'name', 'logo', or 'leagueId' must be provided" },
            { status: 400 }
        );
    }

    // Build update object — only include fields that are provided
    const updateData: any = {};
    if (name) updateData.name = name.trim();
    if (logo) updateData.logo = logo;
    if (typeof leagueId === "number") updateData.leagueId = leagueId;

    try {
        const updatedTeam = await prisma.team.update({
            where: { id: teamId },
            data: updateData,
        });

        return NextResponse.json({ team: updatedTeam });
    } catch (error) {
        const e = error as { code?: string };
        if (e.code === "P2002") {
            return NextResponse.json({ error: "Team name already exists" }, { status: 409 });
        }
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
