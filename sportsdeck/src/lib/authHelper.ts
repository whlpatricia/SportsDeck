import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { prisma } from "../../prisma/db";

export const JWT_SECRET = process.env.JWT_SECRET;
export const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "fallback_refresh_secret";

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in .env");
}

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
