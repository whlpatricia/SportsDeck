-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PostHistory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "translation" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "postId" INTEGER NOT NULL,
    CONSTRAINT "PostHistory_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_PostHistory" ("content", "createdAt", "id", "postId", "title", "translation") SELECT "content", "createdAt", "id", "postId", "title", "translation" FROM "PostHistory";
DROP TABLE "PostHistory";
ALTER TABLE "new_PostHistory" RENAME TO "PostHistory";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
