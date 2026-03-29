import { NextResponse } from "next/server";
import paginatedFindMany from "@/lib/pagination";
import { getUserIdFromParams, getOptionalAuthUser, buildPostVisibilityWhere, sanitizePost } from "@/lib/authHelper";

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

  const { user: requestingUser } = await getOptionalAuthUser(req);

  const { searchParams } = new URL(req.url);
  const pageSizeParam = searchParams.get("pageSize");
  const pageParam = searchParams.get("page");

  // When viewing another user's profile, use the standard visibility rules.
  // When viewing your own profile (or admin), moderated posts are also shown.
  const isOwnerOrAdmin =
    requestingUser?.role === "admin" ||
    requestingUser?.userId === targetUserId;

  const visibilityWhere = isOwnerOrAdmin
    ? { isDeleted: false }
    : { isDeleted: false, isHidden: false, isModerated: false };

  const posts = await paginatedFindMany({
    modelName: "Post",
    orderBy: { updatedAt: "desc" },
    where: {
      authorId: targetUserId,
      ...visibilityWhere,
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

  const content = (posts.data as any[]).map((post) => {
    const sanitized = sanitizePost(post, requestingUser);
    return {
      kind: post.parentId ? "reply" : "post",
      post: sanitized,
      parentPost: sanitized.parentPost ?? null,
    };
  });

  return NextResponse.json({
    content,
    pagination: posts.pagination,
  });
}
