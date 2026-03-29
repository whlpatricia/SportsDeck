import { prisma } from "../../../../../prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, getOptionalAuthUser, buildPostVisibilityWhere, sanitizePost } from "@/lib/authHelper";
import { checkString } from "@/lib/checkType";
import { createPost } from "@/lib/prismaUtil";
import { useGeminiToModerate, getPostSentiment } from "@/lib/GeminiUtils";
import { Prisma } from "../../../../../prisma/generated";
import { isMatchThreadOpen } from "@/lib/matchThreadWindow";

async function handleSentiment(
  postId: number,
  threadId: number,
  authorId: number,
  content: string,
  tx: Prisma.TransactionClient
) {
  const thread = await tx.discussionThread.findUnique({
    where: { id: threadId },
    include: { 
      match: {
        include: {
          homeTeam: true,
          awayTeam: true
        }
      } 
    }
  });

  // Only proceed if it is a match related thread
  if (!thread || !thread.matchId || !thread.match) return;

  const author = await tx.user.findUnique({
    where: { id: authorId },
    select: { favoriteTeamId: true }
  });

  const homeTeamId = thread.match.homeTeamId;
  const awayTeamId = thread.match.awayTeamId;
  const homeTeamName = thread.match.homeTeam.name;
  const awayTeamName = thread.match.awayTeam.name;
  const userFavTeamId = author?.favoriteTeamId;

  let sentiment = 0.0;
  let context = `Match: ${homeTeamName} vs ${awayTeamName}.`;

  if (userFavTeamId === homeTeamId) {
    context += ` The author is a fan of the home team (${homeTeamName}).`;
    sentiment = await getPostSentiment(content, context);
  } else if (userFavTeamId === awayTeamId) {
    context += ` The author is a fan of the away team (${awayTeamName}).`;
    sentiment = await getPostSentiment(content, context);
  } else {
    // 0 if fan is not associated with any of the match's teams
    sentiment = 0.0;
  }

  await tx.post.update({
    where: { id: postId },
    data: { sentiment }
  });

  // Recalculate thread sentiment (Overall Mood and Team-Specific Mood)
  const allPosts = await tx.post.findMany({
    where: { threadId: threadId, sentiment: { not: null } },
    include: { author: { select: { favoriteTeamId: true } } }
  });

  const overallScores = allPosts.map((p: any) => p.sentiment as number);
  const homeScores = allPosts.filter((p: any) => p.author.favoriteTeamId === homeTeamId).map((p: any) => p.sentiment as number);
  const awayScores = allPosts.filter((p: any) => p.author.favoriteTeamId === awayTeamId).map((p: any) => p.sentiment as number);

  const avg = (scores: number[]) => scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  const label = (score: number) => {
    if (score > 0.3) return "POSITIVE";
    if (score < -0.3) return "NEGATIVE";
    return "NEUTRAL";
  };

  await tx.discussionThread.update({
    where: { id: threadId },
    data: {
      sentimentOverall: label(avg(overallScores)),
      sentimentHome: label(avg(homeScores)),
      sentimentAway: label(avg(awayScores))
    }
  });
}

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ postId: string }> }
) {
    const { postId: postIdParam } = await params;
    const postId = Number(postIdParam);
    if (isNaN(postId)) {
        return NextResponse.json({ error: "Invalid post id" }, { status: 400 });
    }

    const { user: requestingUser } = await getOptionalAuthUser(_request);

    try {
        const post = await prisma.post.findUnique({
            where: { 
              id: postId,
              ...buildPostVisibilityWhere(requestingUser),
            },
            include: {
                author: {
                    select: {
                        id: true,
                        username: true,
                        avatar: true
                    }
                },
                polls: {
                  where: { isDeleted: false },
                  include: {
                    options: {
                      include: {
                        _count: { select: { votes: true } },
                        votes: { select: { userId: true } }
                      }
                    }
                  }
                },
                history: {
                        orderBy: { createdAt: "desc" },
                        take: 1,
                    },
                },
            });


        if (!post) {
            return NextResponse.json({ error: "post not found" }, { status: 404 });
        }

        return NextResponse.json({ post: sanitizePost(post, requestingUser) });

    } catch {
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ postId: string }> }
) {
  const { user: decodedToken, error: authError } = await getAuthUser(_request);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;

  const resolvedParams = await params;
  const body = await _request.json().catch(() => null);
    if (!body || typeof body !== "object") {
        return NextResponse.json({ error: "Invalid JSON body"}, { status: 400 });
    }

  const postId = Number(resolvedParams.postId);
  const content = body.content;

  if (isNaN(postId)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  try {
    const parent = await prisma.post.findUnique({
      where: { id: postId },
      include: {
        thread: {
          include: {
            match: {
              select: { matchDate: true },
            },
          },
        },
      },
    });

    if (!parent) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    if (parent.isHidden || parent.isDeleted || parent.isModerated) {
      return NextResponse.json({ error: "Post should not be accessible" }, { status: 400 });
    }

    if (parent.thread.match && !isMatchThreadOpen(parent.thread.match.matchDate)) {
      return NextResponse.json({ error: "thread is closed for this match" }, { status: 400 });
    }

    let validation = await checkString("content", content, true);
    if (validation.error) return validation.error;

    // Moderation logic outside transaction to avoid timeouts
    let moderationData = { toxicity_score: 0, reason: "" };
    try {
      const moderationResponse = await useGeminiToModerate(content);
      moderationData = JSON.parse(moderationResponse);
    } catch (e) {
      console.error("Moderation parse error:", e);
    }
    const { toxicity_score, reason } = moderationData;

    const comment = await prisma.$transaction(async (tx) => {
        let createdComment = await createPost({
            authorId: currentUserId,
            threadId: parent.threadId,
            title: null,
            content: content,
            parentId: postId
        }, tx) as any;

        // do nothing if moderation failed or not toxic
        if (toxicity_score && Number(toxicity_score) > 6) {
            await tx.report.create({
                data: {
                    postId: createdComment.id,
                    reason: `New comment moderation: ${reason}`,
                    aiScore: Number(toxicity_score),
                    aiVerdict: reason,
                    reporterId: 1
                }
            });
            createdComment = await tx.post.update({
                where: { id: createdComment.id },
                data: { isModerated: true }
            }) as any;
        };

        // Trigger sentiment analysis only if it is a reply to something in a thread
        await handleSentiment(createdComment.id, parent.threadId, currentUserId, content, tx);
        
        return createdComment;
    });

    
    return NextResponse.json(sanitizePost(comment, decodedToken), { status: 201 });
  } catch (error) {
    console.error("Create post error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  _request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  const { user: decodedToken, error: authError } = await getAuthUser(_request);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;
  const isAdmin = decodedToken.role === "admin";

  const { postId: postIdParam } = await params;
  const postId = Number(postIdParam);
  if (isNaN(postId)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  const body = await _request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const post = await prisma.post.findUnique({
      where: { id: postId },
      include: {
        mainPostFor: true,
        history: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        thread: {
          include: {
            match: {
              select: { matchDate: true },
            },
          },
        },  
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Authorization check: Admin or the original author
    if (!isAdmin && post.authorId !== currentUserId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (post.thread.match && !isMatchThreadOpen(post.thread.match.matchDate)) {
      return NextResponse.json({ error: "thread is closed for this match" }, { status: 400 });
    }

    if (post.isDeleted || post.isHidden) {
      return NextResponse.json({ error: "Cannot edit hidden/deleted posts or comments" }, { status: 400 });
    }

    const isMainPost = post.mainPostFor !== null;
    const { title, content } = body;

    // Validation logic
    if (!isMainPost && title !== undefined) {
      return NextResponse.json({ error: "Only main posts can have titles" }, { status: 400 });
    }

    if (title === undefined && content === undefined) {
      return NextResponse.json({ error: "At least one of title or content must be provided" }, { status: 400 });
    }

    if (title !== undefined) {
      const validation = await checkString(title, "title", true);
      if (validation.error) return validation.error;
    }

    if (content !== undefined) {
      const validation = await checkString(content, "content", true);
      if (validation.error) return validation.error;
    }

    const newTitle = title !== undefined ? title : post.history[0]?.title;
    const newContent = content !== undefined ? content : post.history[0]?.content;

    // Moderation logic outside transaction to avoid timeouts
    let moderationData: any = { toxicity_score: 0, reason: "" };
    try {
      const moderationResponse = await useGeminiToModerate(newContent);
      // Clean up the response text just in case
      let cleanResponse = moderationResponse.trim();
      // Handle potential markdown if strip failed
      if (cleanResponse.includes('{')) {
          cleanResponse = cleanResponse.substring(cleanResponse.indexOf('{'), cleanResponse.lastIndexOf('}') + 1);
      }
      moderationData = JSON.parse(cleanResponse);
    } catch (e) {
      console.error("Moderation parse error:", e);
    }
    
    const toxicityScore = Number(moderationData.toxicity_score) || 0;
    const moderationReason = moderationData.reason || "";

    if (toxicityScore > 6) {
      await prisma.report.create({
        data: {
          postId: post.id,
          reason: `Post edit blocked (toxic content): ${moderationReason}`,
          aiScore: toxicityScore,
          aiVerdict: moderationReason,
          reporterId: 1, // System reporter
        },
      });
      await prisma.post.update({
        where: { id: post.id },
        data: { isModerated: true },
      });
      return NextResponse.json({ 
        error: "Your edit was blocked due to inappropriate content.",
        reason: moderationReason 
      }, { status: 400 });
    }

    const updatedPost = await prisma.$transaction(async (tx) => {
      // Create new history entry to preserve old versions
      await tx.postHistory.create({
        data: {
          postId: post.id,
          title: newTitle,
          content: newContent,
        },
      });

      // Recalculate sentiment for the post and thread
      await handleSentiment(post.id, post.threadId, post.authorId, newContent, tx);

      // Return the updated post with latest history
      return await tx.post.findUnique({
        where: { id: post.id },
        include: {
          history: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });
    });

    return NextResponse.json(sanitizePost(updatedPost, decodedToken));
  } catch (error) {
    console.error("Edit post error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  const { user: decodedToken, error: authError } = await getAuthUser(_request);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;
  const isAdmin = decodedToken.role === "admin";

  const { postId: postIdParam } = await params;
  const postId = Number(postIdParam);
  if (isNaN(postId)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }
  
  const post = await prisma.post.findUnique({
      where: { id: postId },
      include: {
        mainPostFor: true,
        history: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Authorization check: Admin or the original author
    if (!isAdmin && post.authorId !== currentUserId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updatedPost = await prisma.post.update({
      where: { id: postId },
      data: {
        isDeleted: true
      }
    });

    return NextResponse.json({ updatedPost });
}
