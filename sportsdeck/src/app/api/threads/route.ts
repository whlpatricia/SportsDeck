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
  
  const tagNamesParam = params.get("tagNames");
  const tagNamesList = tagNamesParam ? tagNamesParam.split(',').map(t => t.trim().toLowerCase()).filter(Boolean) : [];

  const authorIdParam = Number(params.get("authorId")) || null;
  const teamIdParam = Number(params.get("teamId")) || null;
  const matchIdParam = Number(params.get("matchId")) || null;
  const authorNameParam = params.get("authorName");
  const teamNameParam = params.get("teamName");
  const pageParam = params.get("page");
  const pageSizeParam = params.get("pageSize");
  const titleParam = params.get("title");
  const queryParam = params.get("query");
  
  const dateFromParam = params.get("dateFrom");
  const dateToParam = params.get("dateTo");

  const threads = await paginatedFindMany({
    modelName: "DiscussionThread",
    orderBy: { createdAt: "desc" },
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
      ...(authorNameParam && {
        author: {
          username: {
            contains: authorNameParam,
          }
        }
      }),
      ...(teamNameParam && {
        OR: [
          {
            team: {
              name: {
                contains: teamNameParam,
              }
            }
          },
          {
            match: {
              OR: [
                { homeTeam: { name: { contains: teamNameParam } } },
                { awayTeam: { name: { contains: teamNameParam } } }
              ]
            }
          }
        ]
      }),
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
      ...(queryParam && {
        mainPost: {
          history: {
            some: {
              OR: [
                { title: { contains: queryParam } },
                { content: { contains: queryParam } },
              ],
            },
          },
        },
      }),
      ...(tagIds.length > 0 && {
        AND: tagIds.map((tagId) => ({ tags: { some: { id: tagId } } })),
      }),
      ...(tagNamesList.length > 0 && {
        AND: tagNamesList.map((tagName) => ({ tags: { some: { name: tagName } } })),
      }),
      ...((dateFromParam || dateToParam) && {
        createdAt: {
          ...(dateFromParam && { gte: new Date(dateFromParam) }),
          ...(dateToParam && { lte: new Date(dateToParam) }),
        }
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
  const tags = body.tags || []; // array of strings
  const title = body.title;
  const content = body.content;

  if (authorId !== 1 && (!title || !content)) {
    return NextResponse.json({ error: "title and content are required" }, { status: 400 });
  }

  let validation = await checkAuthor(authorId, true);
  if (validation.error) return validation.error;

  validation = await checkTeam(teamId, false);
  if (validation.error) return validation.error;

  validation = await checkMatch(matchId, false);
  if (validation.error) return validation.error;

  if (matchId && teamId) {
    return NextResponse.json({ error: "a thread cannot be associated with both a team and a match" }, { status: 400 });
  }

  try {
    const thread = await prisma.$transaction(async (tx) => {
      // Find or create tags
      const tagIds: number[] = [];
      const restrictedTags = ["match", "daily digest", "digest"];
      
      if (Array.isArray(tags)) {
        for (const tagName of tags) {
          if (typeof tagName === 'string' && tagName.trim() !== '') {
            const normalizedName = tagName.toLowerCase().trim();
            
            // Restrict specific tags for non-system users
            if (authorId !== 1 && restrictedTags.includes(normalizedName)) {
              throw new Error(`TAG_RESTRICTED:${normalizedName}`);
            }

            const tag = await tx.tag.upsert({
              where: { name: normalizedName },
              update: {},
              create: { name: normalizedName },
            });
            tagIds.push(tag.id);
          }
        }
      }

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
      let postTitle = title || "PLACEHOLDER TITLE";
      let postContent = content || "PLACEHOLDER CONTENT";

      if (authorId == 1 && matchId && !title) { // automated post fallback
        const currentMatch = await tx.match.findUnique({ where: { id: matchId } });
        const homeTeam = await tx.team.findUnique({ where: { id: currentMatch?.homeTeamId } });
        const awayTeam = await tx.team.findUnique({ where: { id: currentMatch?.awayTeamId } });
        const homeTeamName = homeTeam?.name;
        const awayTeamName = awayTeam?.name;
        postTitle = `Mega thread for upcoming match between ${homeTeamName} and ${awayTeamName}`;
        postContent = "Who would win?";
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
          content: postContent.trim(),
          postId: mainPost.id,
        },
      });

      const updatedThread = await tx.discussionThread.update({
        where: { id: createdThread.id },
        data: { mainPostId: mainPost.id },
        include: { tags: true }
      });

      return updatedThread;
    });

    return NextResponse.json({ thread }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('TAG_RESTRICTED')) {
      const tag = error.message.split(':')[1];
      return NextResponse.json({ error: `You do not have permission to use the '${tag}' tag.` }, { status: 403 });
    }
    const e = error as { code?: string };
    if (e.code === "P2002") {
      return NextResponse.json({ error: "a thread with this match already exists" }, { status: 409 });
    }
    console.error("Thread creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

