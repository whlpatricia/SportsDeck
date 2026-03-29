import { prisma } from "../../prisma/db";
import { PostCreationData } from "@/types";
import { Prisma } from "../../prisma/generated";

export async function createPost(
    data: PostCreationData,
    db: Prisma.TransactionClient | typeof prisma = prisma
) {
    // assume that all the data has been checked using checkType
    const post = await db.post.create({
      data: {
        authorId: Number(data.authorId),
        threadId: Number(data.threadId),
        parentId: Number(data.parentId)
      },
        select: {
            history: true,
            id: true
        }
    });

    await db.postHistory.create({
        data: {
            title: data.title,
            content: data.content,
            postId: post.id
        }
    });

    const updatedPost = await db.post.findUnique({
        where: { id: post.id },
        select: {
            id: true,
            threadId: true,
            authorId: true,
            history: {
                take: 1,
                orderBy: {
                    createdAt: "desc"
                },
                select: {
                    title: true,
                    content: true
                }
            }
        }

    });

    return updatedPost;
}
