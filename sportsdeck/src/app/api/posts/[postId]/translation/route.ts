import { prisma } from "../../../../../../prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { useGemini } from "@/lib/GeminiUtils";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  const { postId: postIdStr } = await params;
  const postId = Number(postIdStr);

  if (isNaN(postId)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  try {
    // 1. Fetch the post and all its history entries
    const post = await prisma.post.findUnique({
      where: { id: postId, isHidden: false, isDeleted: false },
      include: {
        history: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const histories = post.history;

    if (histories.length === 0) {
      return NextResponse.json({ error: "Post history not found" }, { status: 404 });
    }

    // 2. Loop through all histories and translate any that don't have a translation yet
    for (const entry of histories) {
      if (!entry.translation) {
        const prompt = `Translate the following sports-related post content into English. If it is already in English, return it as is. Do not add any commentary or extra text.\n\nContent: ${entry.content}`;
        const translatedContent = await useGemini(prompt);
        
        if (translatedContent) {
          const cleanTranslation = translatedContent.trim();
          await prisma.postHistory.update({
            where: { id: entry.id },
            data: { translation: cleanTranslation },
          });
          entry.translation = cleanTranslation; // Update local entry to potentially return as latest
        }
      }
    }

    // 3. Return the translation of the newest entry
    const latestTranslation = histories[0].translation;

    if (!latestTranslation) {
      return NextResponse.json({ error: "Translation failed" }, { status: 500 });
    }

    return NextResponse.json({ translation: latestTranslation });
  } catch (error) {
    console.error("Translation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
