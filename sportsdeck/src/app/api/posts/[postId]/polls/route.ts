import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import { getAuthUser } from "@/lib/authHelper";
import { isMatchThreadOpen } from "@/lib/matchThreadWindow";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ postId: string }> }
) {
  const { user: decodedToken, error: authError } = await getAuthUser(req);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;

  const resolvedParams = await params;
  const pId = parseInt(resolvedParams.postId, 10);
  if (isNaN(pId)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  const post = await prisma.post.findUnique({
    where: { id: pId },
    include: {
      thread: {
        select: {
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

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  
  if (post.isDeleted || post.isHidden) {
      return NextResponse.json({ error: "Cannot add polls to hidden/deleted posts or comments" }, { status: 400 });
    }

  if (post.thread.match && !isMatchThreadOpen(post.thread.match.matchDate)) {
    return NextResponse.json({ error: "thread is closed for this match" }, { status: 400 });
  }
  
  const { question, deadline, options } = body;

  if (!question || typeof question !== "string") {
    return NextResponse.json({ error: "Question is required and must be a string" }, { status: 400 });
  }
  if (!deadline || isNaN(Date.parse(deadline))) {
    return NextResponse.json({ error: "Valid deadline is required" }, { status: 400 });
  }
  if (!options || !Array.isArray(options) || options.length < 2 || options.length > 15) {
    return NextResponse.json({ error: "Options must be an array of 2 to 15 strings" }, { status: 400 });
  }
  if (options.some(opt => typeof opt !== "string" || opt.trim() === "")) {
    return NextResponse.json({ error: "All options must be non-empty strings" }, { status: 400 });
  }

  try {
    const newPoll = await prisma.poll.create({
      data: {
        question,
        deadline: new Date(deadline),
        authorId: currentUserId,
        postId: pId,
        options: {
          create: options.map(opt => ({ text: opt }))
        }
      },
      include: {
        options: true
      }
    });

    return NextResponse.json(newPoll, { status: 201 });
  } catch (error) {
    console.error("Create poll error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ postId: string }> }
) {
  const { user: decodedToken, error: authError } = await getAuthUser(req);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;
  const isAdmin = decodedToken.role === "admin";

  const resolvedParams = await params;
  const pId = parseInt(resolvedParams.postId, 10);
  if (isNaN(pId)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { question, deadline, options } = body;

  try {
    const poll = await prisma.poll.findFirst({
      where: { postId: pId, isDeleted: false },
      orderBy: { createdAt: "desc" },
      include: {
        post: {
          select: {
            thread: {
              select: {
                match: {
                  select: { matchDate: true },
                },
              },
            },
          },
        },
      }
    });

    if (!poll) {
      return NextResponse.json({ error: "Poll not found" }, { status: 404 });
    }

    // Authorization check: Admin or the original author
    if (!isAdmin && poll.authorId !== currentUserId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (poll.post.thread.match && !isMatchThreadOpen(poll.post.thread.match.matchDate)) {
      return NextResponse.json({ error: "thread is closed for this match" }, { status: 400 });
    }

    // Business rule: Cannot edit if votes exist
    const voteCount = await prisma.vote.count({
      where: { pollId: poll.id }
    });
    
    if (voteCount > 0) {
      return NextResponse.json({ error: "Cannot edit a poll that already has votes" }, { status: 400 });
    }

    // Validation for updates
    if (question !== undefined && (typeof question !== "string" || question.trim() === "")) {
      return NextResponse.json({ error: "Question must be a non-empty string" }, { status: 400 });
    }
    if (deadline !== undefined && isNaN(Date.parse(deadline))) {
      return NextResponse.json({ error: "Valid deadline is required" }, { status: 400 });
    }
    if (options !== undefined) {
      if (!Array.isArray(options) || options.length < 2 || options.length > 15) {
        return NextResponse.json({ error: "Options must be an array of 2 to 15 strings" }, { status: 400 });
      }
      if (options.some(opt => typeof opt !== "string" || opt.trim() === "")) {
        return NextResponse.json({ error: "All options must be non-empty strings" }, { status: 400 });
      }
    }

    const updatedPoll = await prisma.$transaction(async (tx) => {
      // If options are provided, delete old ones and create new ones
      if (options !== undefined) {
        await tx.pollOption.deleteMany({
          where: { pollId: poll.id }
        });
      }

      return await tx.poll.update({
        where: { id: poll.id },
        data: {
          ...(question !== undefined && { question }),
          ...(deadline !== undefined && { deadline: new Date(deadline) }),
          ...(options !== undefined && {
            options: {
              create: options.map((opt: string) => ({ text: opt }))
            }
          })
        },
        include: {
          options: true
        }
      });
    });

    return NextResponse.json(updatedPoll);
  } catch (error) {
    console.error("Update poll error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ postId: string }> }
) {
  const { user: decodedToken, error: authError } = await getAuthUser(req);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;
  const isAdmin = decodedToken.role === "admin";

  const resolvedParams = await params;
  const pId = parseInt(resolvedParams.postId, 10);
  if (isNaN(pId)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  try {
    const poll = await prisma.poll.findFirst({
      where: { postId: pId, isDeleted: false },
      orderBy: { createdAt: "desc" }
    });

    if (!poll) {
      return NextResponse.json({ error: "Poll not found" }, { status: 404 });
    }

    // Authorization check: Admin or the original author
    if (!isAdmin && poll.authorId !== currentUserId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Business rule: Cannot delete if votes exist (as per user requirement)
    const voteCount = await prisma.vote.count({
      where: { pollId: poll.id }
    });

    if (voteCount > 0) {
      return NextResponse.json({ error: "Cannot delete a poll that already has votes" }, { status: 400 });
    }

    await prisma.poll.update({
      where: { id: poll.id },
      data: { isDeleted: true }
    });

    return NextResponse.json({ message: "Poll deleted successfully" });
  } catch (error) {
    console.error("Delete poll error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
