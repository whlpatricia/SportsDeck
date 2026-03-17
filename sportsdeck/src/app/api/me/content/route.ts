import { NextRequest, NextResponse } from "next/server";
import paginatedFindMany from "@/lib/pagination";
import { getAuthUser } from "@/lib/authHelper";

export async function GET(request: NextRequest) {
  const { user: decodedToken, error: authError } = await getAuthUser(request);
  if (authError) return authError;
  if (!decodedToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const authorId = decodedToken.userId;

  const posts = await paginatedFindMany({
    modelName: "Post",
    orderBy: { updatedAt: "desc" },
    where: {
      authorId: authorId,
      isDeleted: false,
      isHidden: false
      },
    include: {
      history: {
        take: 1,
        orderBy: { createdAt: "desc" },
        select: {
          title: true,
          content: true
        },
      },
      polls: {
        where: { isDeleted: false }
      }
    }
    });

  return NextResponse.json({ posts });
}

