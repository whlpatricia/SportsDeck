import { prisma } from "../../prisma/db";

export class MatchThreadService {
  /**
   * Ensures every match in a league has a corresponding discussion thread.
   */
  static async syncMatchThreads(leagueId: number) {
    console.log(`Syncing match threads for league ID: ${leagueId}...`);

    // 1. Get all matches for the league that don't have a thread yet
    const matches = await prisma.match.findMany({
      where: {
        leagueId: leagueId,
        discussionThread: { is: null }
      },
      include: {
        homeTeam: true,
        awayTeam: true,
      }
    });

    console.log(`Found ${matches.length} matches needing threads.`);

    const SYSTEM_AUTHOR_ID = 1;

    // 2. Ensure system user exists
    await prisma.user.upsert({
      where: { id: SYSTEM_AUTHOR_ID },
      update: {},
      create: {
        id: SYSTEM_AUTHOR_ID,
        email: "system@sportsdeck.com",
        username: "System",
        role: "admin"
      }
    });

    // 3. Ensure "match" tag exists
    const matchTag = await prisma.tag.upsert({
      where: { name: "match" },
      update: {},
      create: { name: "match" }
    });

    let createdCount = 0;

    for (const match of matches) {
      const threadTitle = `${match.homeTeam.name} vs ${match.awayTeam.name} - ${new Date(match.matchDate).toLocaleDateString()}`;
      
      await prisma.$transaction(async (tx) => {
        // Required FK cycle: DiscussionThread.mainPostId -> Post.id and Post.threadId -> DiscussionThread.id.
        // Defer FK checks so both records can be created and linked in one transaction.
        await tx.$executeRawUnsafe("PRAGMA defer_foreign_keys = ON");

        const tempMainPostId = -((Date.now() % 2000000000) + 1);

        // Create the Thread
        const thread = await tx.discussionThread.create({
          data: {
            authorId: SYSTEM_AUTHOR_ID,
            matchId: match.id,
            mainPostId: tempMainPostId,
            tags: {
              connect: { id: matchTag.id }
            }
          }
        });

        // Create the Initial Post
        const post = await tx.post.create({
          data: {
            authorId: SYSTEM_AUTHOR_ID,
            threadId: thread.id,
          }
        });

        // Populate Post History
        await tx.postHistory.create({
          data: {
            title: threadTitle,
            content: `Welcome to the official discussion thread for ${match.homeTeam.name} vs ${match.awayTeam.name}.\n\n**Venue:** ${match.venue}\n**Date:** ${new Date(match.matchDate).toUTCString()}`,
            postId: post.id
          }
        });

        // Link the thread to the main post
        await tx.discussionThread.update({
          where: { id: thread.id },
          data: { mainPostId: post.id }
        });
      });

      createdCount++;
    }

    console.log(`Successfully created ${createdCount} match threads.`);
  }
}
