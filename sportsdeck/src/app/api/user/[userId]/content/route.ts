import { NextResponse } from "next/server";
import paginatedFindMany from "@/lib/pagination";
import { getUserIdFromParams } from "@/lib/authHelper";

const latestHistoryInclude = {
  take: 1,
  orderBy: { createdAt: "desc" as const },
  select: {
    title: true,
    content: true,
    translation: true,
    createdAt: true,
    postId: true,
    id: true,
  },
};

const activePollsInclude = {
  where: { isDeleted: false },
  include: {
    options: {
      include: {
        _count: { select: { votes: true } },
        votes: { select: { userId: true } },
      },
    },
  },
};

const authorSelect = {
  select: {
    username: true,
    avatar: true,
  },
};

export async function GET(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { id: targetUserId, error: idError } = await getUserIdFromParams(params);
  if (idError || targetUserId === undefined) return idError;

  const { searchParams } = new URL(req.url);
  const pageSizeParam = searchParams.get("pageSize");
  const pageParam = searchParams.get("page");

  const posts = await paginatedFindMany({
    modelName: "Post",
    orderBy: { updatedAt: "desc" },
    where: {
      authorId: targetUserId,
      isDeleted: false,
      isHidden: false,
    },
    include: {
      history: latestHistoryInclude,
      polls: activePollsInclude,
      author: authorSelect,
      _count: {
        select: { comments: true },
      },
      parentPost: {
        include: {
          history: latestHistoryInclude,
          polls: activePollsInclude,
          author: authorSelect,
          _count: {
            select: { comments: true },
          },
        },
      },
    },
    ...(pageParam && Number(pageParam) > 0 && { page: Number(pageParam) }),
    ...(pageSizeParam && Number(pageSizeParam) > 0 && { pageSize: Number(pageSizeParam) }),
  });

  const content = (posts.data as any[]).map((post) => ({
    kind: post.parentId ? "reply" : "post",
    post,
    parentPost: post.parentPost ?? null,
  }));

  return NextResponse.json({
    content,
    pagination: posts.pagination,
  });
}
