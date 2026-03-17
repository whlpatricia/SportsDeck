/*
  Warnings:

  - You are about to drop the column `title` on the `DiscussionThread` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DiscussionThread" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "authorId" INTEGER NOT NULL,
    "teamId" INTEGER,
    "matchId" INTEGER,
    "mainPostId" INTEGER NOT NULL,
    "sentimentOverall" TEXT,
    "sentimentHome" TEXT,
    "sentimentAway" TEXT,
    CONSTRAINT "DiscussionThread_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DiscussionThread_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DiscussionThread_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DiscussionThread_mainPostId_fkey" FOREIGN KEY ("mainPostId") REFERENCES "Post" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_DiscussionThread" ("authorId", "createdAt", "id", "mainPostId", "matchId", "sentimentAway", "sentimentHome", "sentimentOverall", "teamId", "updatedAt") SELECT "authorId", "createdAt", "id", "mainPostId", "matchId", "sentimentAway", "sentimentHome", "sentimentOverall", "teamId", "updatedAt" FROM "DiscussionThread";
DROP TABLE "DiscussionThread";
ALTER TABLE "new_DiscussionThread" RENAME TO "DiscussionThread";
CREATE UNIQUE INDEX "DiscussionThread_matchId_key" ON "DiscussionThread"("matchId");
CREATE UNIQUE INDEX "DiscussionThread_mainPostId_key" ON "DiscussionThread"("mainPostId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
