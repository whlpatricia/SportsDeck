import { prisma } from "../../prisma/db";
import { NextResponse } from "next/server";

type ValidationResult = { error?: NextResponse };

export async function checkString(str: unknown, name: string, required: boolean): Promise<ValidationResult> {
    if (!str && required) {
        return { error: NextResponse.json({ error: `${name} is required` }, { status: 400 }) };
      }
    
    if (!str) {
        return {};
    }

    if (typeof str !== "string") {
        return { error: NextResponse.json({ error: `${name} should be a string` }, { status: 400 }) };
    }
    if (str.trim().length === 0) {
        return { error: NextResponse.json({ error: `${name} cannot be empty` }, { status: 400 }) };
    }
    return {};
}

export async function checkLeague(leagueId: unknown): Promise<ValidationResult> {
    const id = Number(leagueId);

    if (!Number.isInteger(id) || id <= 0) {
    return { error: NextResponse.json({ error: "leagueId must be a positive integer" }, { status: 400 }) };
    }

    const league = await prisma.league.findUnique({ where: { id: id } });
    
    if (!league) {
    return { error: NextResponse.json({ error: "league not found" }, { status: 400 }) };
    }
    return {};
}

export async function checkAuthor(authorId: unknown, required: boolean): Promise<ValidationResult> {
    if (!authorId && required) {
        return { error: NextResponse.json({ error: "authorId is required" }, { status: 400 }) };
    }
    if (!authorId) {
        return {};
    }

    const id = Number(authorId);
    if (!Number.isInteger(id) || id <= 0) {
    return { error: NextResponse.json({ error: "authorId must be a positive integer" }, { status: 400 }) };
    }

    const author = await prisma.user.findUnique({ where: { id: id } });
    if (!author) {
    return { error: NextResponse.json({ error: "author not found" }, { status: 400 }) };
    }
    return {};
}

export async function checkTeam(teamId: unknown, required: boolean): Promise<ValidationResult> {
    if (!teamId && required) {
        return { error: NextResponse.json({ error: "teamId is required" }, { status: 400 }) };
    }
    if (!teamId) {
        return {};
    }
    const id = Number(teamId);

    if (!Number.isInteger(id) || id <= 0) {
    return { error: NextResponse.json({ error: "teamId must be a positive integer" }, { status: 400 }) };
    }

    const team = await prisma.team.findUnique({ where: { id: id } });
    if (!team) {
    return { error: NextResponse.json({ error: "team not found" }, { status: 400 }) };
    }
    return {};
}

export async function checkMatch(matchId: unknown, required: boolean): Promise<ValidationResult> {
    if (!matchId && required) {
        return { error: NextResponse.json({ error: "matchId is required" }, { status: 400 }) };
    }
    if (!matchId) {
        return {};
    }
    const id = Number(matchId);

    if (!Number.isInteger(id) || id <= 0) {
    return { error: NextResponse.json({ error: "matchId must be a positive integer" }, { status: 400 }) };
    }

    const match = await prisma.match.findUnique({ where: { id: id } });
    if (!match) {
    return { error: NextResponse.json({ error: "match not found" }, { status: 400 }) };
    }
    return {};
}

export async function checkTags(tags: unknown, required: boolean): Promise<ValidationResult> {
    if (!tags && required) {
        return { error: NextResponse.json({ error: "tags are required" }, { status: 400 }) };
    }

    if (!Array.isArray(tags)) {
        return { error: NextResponse.json({ error: "tags must be an array of positive integers" }, { status: 400 }) };
    }

    const ids = [...new Set(tags.map((tagId) => Number(tagId)))];

    if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
        return { error: NextResponse.json({ error: "tags must be an array of positive integers" }, { status: 400 }) };
    }

    const count = await prisma.tag.count({
        where: { id: { in: ids } },
    });

    if (count !== ids.length) {
        return { error: NextResponse.json({ error: "one or more tags not found" }, { status: 400 }) };
    }

    return {};
}

export async function checkStatus(status: unknown, required: boolean): Promise<ValidationResult> {
    if (!status && required) {
        return { error: NextResponse.json({ error: `status is required` }, { status: 400 }) };
      }
    
    if (!status) {
        return {};
    }

    if (typeof status !== "string") {
        return { error: NextResponse.json({ error: `status should be a string` }, { status: 400 }) };
    }
    if (!["pending", "approved", "dismissed"].includes(status.trim())) {
        return { error: NextResponse.json({ error: `status has to be one of pending, approved, dismissed` }, { status: 400 }) };
    }
    return {};
}

export async function checkPost(postId: unknown, required: boolean): Promise<ValidationResult> {
    if (!postId && required) {
        return { error: NextResponse.json({ error: "postId is required" }, { status: 400 }) };
    }
    if (!postId) {
        return {};
    }

    const id = Number(postId);
    if (!Number.isInteger(id) || id <= 0) {
    return { error: NextResponse.json({ error: "postId must be a positive integer" }, { status: 400 }) };
    }

    const post = await prisma.post.findUnique({ where: { id: id } });
    if (!post) {
    return { error: NextResponse.json({ error: "post not found" }, { status: 400 }) };
    }
    return {};
}