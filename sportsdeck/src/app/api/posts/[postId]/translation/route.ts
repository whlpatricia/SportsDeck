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
        const prompt = `Translate the following sports-related post into English. If it is already in English, return it as is. Do not add any commentary or extra text.
        Title: ${entry.title || ''}
        Content: ${entry.content}
        Return the translation as a JSON object with two fields: "title" and "content".
        Example: {"title": "Hello", "content": "How are you?"}
        If there is no title, leave the "title" field as null.`;
        
        let translatedText = await useGemini(prompt);
        
        if (translatedText) {
          translatedText = translatedText.trim();
          // Strip markdown code blocks if present
          if (translatedText.startsWith("```")) {
            translatedText = translatedText.replace(/^```(json)?\n?/, "").replace(/\n?```$/, "");
          }
          
          try {
            const parsed = JSON.parse(translatedText);
            const cleanTranslation = JSON.stringify(parsed);
            await prisma.postHistory.update({
              where: { id: entry.id },
              data: { translation: cleanTranslation },
            });
            entry.translation = cleanTranslation;
          } catch (e) {
             console.error("Failed to parse translation JSON:", translatedText);
             // Fallback to plain string if Gemini failed JSON format
             const cleanTranslation = JSON.stringify({ title: null, content: translatedText });
             await prisma.postHistory.update({
               where: { id: entry.id },
               data: { translation: cleanTranslation },
             });
             entry.translation = cleanTranslation;
          }
        }
      }
    }

    // 3. Return the translation of the newest entry
    const latestTranslationStr = histories[0].translation;

    if (!latestTranslationStr) {
      return NextResponse.json({ error: "Translation failed" }, { status: 500 });
    }

    try {
      const translation = JSON.parse(latestTranslationStr);
      return NextResponse.json({ translation });
    } catch (e) {
      // Fallback for old entries that were just strings
      return NextResponse.json({ translation: { title: null, content: latestTranslationStr } });
    }
  } catch (error) {
    console.error("Translation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
