import { NextResponse } from "next/server";
import { prisma } from "../../../../../../../../prisma/db";
import { getAuthUser } from "@/lib/authHelper";
import { isMatchThreadOpen } from "@/lib/matchThreadWindow";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ pollId: string; optionId: string }> }
) {
  const { user: decodedToken, error: authError } = await getAuthUser(req);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentUserId = decodedToken.userId;

  const resolvedParams = await params;
  const pId = parseInt(resolvedParams.pollId, 10);
  const oId = parseInt(resolvedParams.optionId, 10);

  if (isNaN(pId) || isNaN(oId)) {
    return NextResponse.json({ error: "Invalid poll or option ID" }, { status: 400 });
  }

  try {
    const poll = await prisma.poll.findUnique({
      where: { id: pId },
      include: {
        options: true,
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

    if (new Date() > new Date(poll.deadline)) {
      return NextResponse.json({ error: "Poll has ended" }, { status: 400 });
    }

    if (poll.post.thread.match && !isMatchThreadOpen(poll.post.thread.match.matchDate)) {
      return NextResponse.json({ error: "thread is closed for this match" }, { status: 400 });
    }

    const option = poll.options.find(o => o.id === oId);
    if (!option) {
      return NextResponse.json({ error: "Option not found in this poll" }, { status: 404 });
    }

    const existingVote = await prisma.vote.findUnique({
      where: {
        userId_pollId: {
          userId: currentUserId,
          pollId: pId
        }
      }
    });

    if (existingVote) {
      return NextResponse.json({ error: "User has already voted on this poll" }, { status: 400 });
    }

    const vote = await prisma.vote.create({
      data: {
        userId: currentUserId,
        pollId: pId,
        pollOptionId: oId
      }
    });

    return NextResponse.json(vote, { status: 201 });
  } catch (error) {
    console.error("Vote error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
