import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { prisma } from "../../prisma/db";

export const JWT_SECRET = process.env.JWT_SECRET || "build_time_placeholder";
export const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "fallback_refresh_secret";

export async function getUserIdFromParams(params: Promise<{ userId: string }>) {
  const { userId } = await params;
  const id = parseInt(userId, 10);
  if (isNaN(id)) {
    return { error: NextResponse.json({ error: "Invalid user ID" }, { status: 400 }) };
  }
  return { id };
}

export function generateAccessToken(payload: any) {
    return jwt.sign(payload, JWT_SECRET!, { expiresIn: '15m' });
}

export function generateRefreshToken(payload: any) {
    return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: '7d' });
}

export async function getOptionalAuthUser(req: Request) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { user: null };
  }
  const token = authHeader.split(" ")[1];
  try {
    const decodedToken = jwt.verify(token, JWT_SECRET!) as any;
    return { user: decodedToken };
  } catch {
    return { user: null };
  }
}

export function buildPostVisibilityWhere(
  requestingUser: { userId: number; role: string } | null
) {
  // Admins see everything except hard-deleted posts
  if (requestingUser?.role === "admin") {
    return { isDeleted: false };
  }
  // Authenticated regular users: hidden or moderated posts are only visible if
  // the requesting user is the author
  if (requestingUser) {
    return {
      isDeleted: false,
      AND: [
        { OR: [{ isHidden: false }, { authorId: requestingUser.userId }] },
        { OR: [{ isModerated: false }, { authorId: requestingUser.userId }] },
      ],
    };
  }
  // Unauthenticated: only fully public posts
  return { isDeleted: false, isHidden: false, isModerated: false };
}

export function sanitizePost(
  post: any,
  requestingUser: { userId: number; role: string } | null
): any {
  if (!post) return post;

  const { isDeleted, isHidden, isModerated, ...rest } = post;

  const isAdminOrAuthor =
    requestingUser?.role === "admin" ||
    requestingUser?.userId === post.authorId;

  const result: any = { ...rest };

  if (isAdminOrAuthor) {
    result.isHidden = isHidden;
    result.isModerated = isModerated;
  }

  // Recursively sanitize nested post relations
  if (result.parentPost !== undefined) {
    result.parentPost = result.parentPost
      ? sanitizePost(result.parentPost, requestingUser)
      : null;
  }
  if (Array.isArray(result.comments)) {
    result.comments = result.comments.map((c: any) =>
      sanitizePost(c, requestingUser)
    );
  }
  if (result.thread?.mainPost !== undefined) {
    result.thread = {
      ...result.thread,
      mainPost: sanitizePost(result.thread.mainPost, requestingUser),
    };
  }

  return result;
}

export async function getAuthUser(req: Request) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const token = authHeader.split(" ")[1];
  try {
    const decodedToken = jwt.verify(token, JWT_SECRET!) as any;
    const user = await prisma.user.findUnique({
      where: { id: decodedToken.userId }
    });
    if (user?.isBanned && req.method !== "GET") {
      return { error: NextResponse.json({ error: "Unauthorized: Banned" }, { status: 403 }), banned: true, user: decodedToken };
    }
    return { user: decodedToken };
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
        return { error: NextResponse.json({ error: "Token expired" }, { status: 401 }), expired: true };
    }
    return { error: NextResponse.json({ error: "Invalid token" }, { status: 401 }) };
  }
}
