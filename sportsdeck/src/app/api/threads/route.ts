import { prisma } from "../../../../prisma/db";
import { NextRequest, NextResponse } from "next/server";
import paginatedFindMany from "@/lib/pagination";
import { checkAuthor, checkTeam, checkMatch, checkTags } from "@/lib/checkType";
import { getAuthUser } from "@/lib/authHelper";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  // expect tags to be in the form of tags=1,2,3 for tags id=1,2,3
  const tagsParam = params.get("tags");
  const tagList = tagsParam ? tagsParam.split(',') : [];
  const tagIds = Array.from(
    new Set(
      tagList
        .map((tag) => Number(tag))
        .filter((tagId) => Number.isInteger(tagId) && tagId > 0)
    )
  );
  const authorIdParam = Number(params.get("authorId")) || null;
  const teamIdParam = Number(params.get("teamId")) || null;
  const matchIdParam = Number(params.get("matchId")) || null;
  const pageParam = params.get("page");
  const pageSizeParam = params.get("pageSize");
  const titleParam = params.get("title");

  const threads = await paginatedFindMany({
    modelName: "DiscussionThread",
    orderBy: { updatedAt: "desc" },
    include: {
      author: { select: { id: true, avatar: true, username: true }},
      team: true,
      match: true,
      tags: true,
      mainPost: {
        include: {
          history: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
          polls: {
            where: { isDeleted: false }
          },
        },
      },
    },
    where: {
      mainPost: {
        isDeleted: false,
        isHidden: false,
      },
      ...(authorIdParam && {authorId: authorIdParam}),
      ...(teamIdParam && {teamId: teamIdParam}),
      ...(matchIdParam && {matchId: matchIdParam}),
      ...(titleParam && {
        mainPost: {
          history: {
            some: {
              title: {
                contains: titleParam,
              },
            },
          },
        },
      }),
      ...(tagIds.length > 0 && {
        AND: tagIds.map((tagId) => ({ tags: { some: { id: tagId } } })),
      }),
    },
    // invalid page/pageSize will result in default args
    ...(pageParam && Number(pageParam) > 0 && { page: Number(pageParam) }),
    ...(pageSizeParam && Number(pageSizeParam) > 0 && { pageSize: Number(pageSizeParam) }),
  })
  return NextResponse.json({ threads });
}

export async function POST(request: Request) {
  const { user: decodedToken, error: authError } = await getAuthUser(request);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const authorId = decodedToken.userId;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body"}, { status: 400 });
  }
  
  const teamId = body.teamId;
  const matchId = body.matchId;
  const tags = body.tags || []; // expect [1,2] meaning tagId=1,2

  let validation = await checkAuthor(authorId, true);
  if (validation.error) return validation.error;

  validation = await checkTeam(teamId, false);
  if (validation.error) return validation.error;

  validation = await checkMatch(matchId, false);
  if (validation.error) return validation.error;

  validation = await checkTags(tags, false);
  if (validation.error) return validation.error;
  const tagIds = [...new Set(tags.map((tagId: unknown) => Number(tagId)))];

  if (matchId && teamId) {
    return NextResponse.json({ error: "a thread cannot be associated with both a team and a match" }, { status: 400 });
  }

  try {
    const thread = await prisma.$transaction(async (tx) => {
      // Required FK cycle: DiscussionThread.mainPostId -> Post.id and Post.threadId -> DiscussionThread.id.
      // Defer FK checks so both records can be created and linked in one transaction.
      await tx.$executeRawUnsafe("PRAGMA defer_foreign_keys = ON");

      const tempMainPostId = -((Date.now() % 2000000000) + 1);

      const createdThread = await tx.discussionThread.create({
        data: {
          authorId: Number(authorId),
          mainPostId: tempMainPostId,
          ...(teamId && {teamId: Number(teamId)}),
          ...(matchId && {matchId: Number(matchId)}),
          ...(tagIds.length > 0
            ? {
                tags: {
                  connect: tagIds.map((id) => ({ id })),
                },
              }
            : {}),
        }
      });

      // create associated main post
      let postTitle = "PLACEHOLDER TITLE";
      let content = "PLACEHOLDER CONTENT";

      if (authorId == 1) { // automated post
        const currentMatch = await tx.match.findUnique({ where: { id: matchId } });
        const homeTeam = await tx.team.findUnique({ where: { id: currentMatch?.homeTeamId } });
        const awayTeam = await tx.team.findUnique({ where: { id: currentMatch?.awayTeamId } });
        const homeTeamName = homeTeam?.name;
        const awayTeamName = awayTeam?.name;
        postTitle = `Mega thread for upcoming match between ${homeTeamName} and ${awayTeamName}`;
        content = "Who would win?";
      }

      const mainPost = await tx.post.create({
        data: {
          authorId: Number(authorId),
          threadId: createdThread.id,
        },
      });

      await tx.postHistory.create({
        data: {
          title: postTitle.trim(),
          content: content.trim(),
          postId: mainPost.id,
        },
      });

      const updatedThread = await tx.discussionThread.update({
        where: { id: createdThread.id },
        data: { mainPostId: mainPost.id },
      });

      return updatedThread;
    });

    return NextResponse.json({ thread }, { status: 201 });
  } catch (error) {
    const e = error as { code?: string };
    if (e.code === "P2002") {
      return NextResponse.json({ error: "a thread with this match already exists" }, { status: 409 });
    }
    console.error("Thread creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

