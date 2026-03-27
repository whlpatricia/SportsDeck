import { NextResponse } from "next/server";
import { prisma } from "../../../../../prisma/db";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { verifyGoogleToken } from "@/lib/googleAuth";
import { JWT_SECRET, generateAccessToken, generateRefreshToken } from "@/lib/authHelper";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid or missing JSON body" }, { status: 400 });
    }
    const { email: providedEmail, password, username, googleToken } = body;

    let email = providedEmail;
    let googleId = null;
    let avatar = null;

    if (googleToken) {
      const googleUser = await verifyGoogleToken(googleToken);
      if (!googleUser) {
        return NextResponse.json({ error: "Invalid Google token" }, { status: 401 });
      }
      googleId = googleUser.googleId;
      email = googleUser.email; // Use verified email from Google
      avatar = googleUser.picture || null;
    }

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    if (!googleId && !password) {
      return NextResponse.json({ error: "Password or Google token is required" }, { status: 400 });
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      if (googleId && !existingUser.googleId) {
         const updatedUser = await prisma.user.update({
            where: { email },
            data: { 
              googleId,
              avatar: existingUser.avatar || avatar,
            },
            omit: { password: true }
         });
         const payload = { userId: updatedUser.id, role: updatedUser.role };
         const token = generateAccessToken(payload);
         const refreshToken = generateRefreshToken(payload);

         await prisma.user.update({
             where: { id: updatedUser.id },
             data: { refreshToken }
         });

         const response = NextResponse.json({ message: "Account linked to Google", token, user: updatedUser }, { status: 200 });
         response.cookies.set('refreshToken', refreshToken, {
             httpOnly: true,
             secure: process.env.NODE_ENV === 'production',
             sameSite: 'strict',
             path: '/',
             maxAge: 7 * 24 * 60 * 60 // 7 days
         });

         return response;
      }
      return NextResponse.json({ error: "User already exists" }, { status: 409 });
    }

    let hashedPassword = null;
    if (password) {
      hashedPassword = await bcrypt.hash(password, 10);
    }

    const newUser = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        googleId,
        username: username || email.split('@')[0],
        avatar,
      },
      omit: { password: true }
    });

    const payload = { userId: newUser.id, role: newUser.role };
    const token = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    await prisma.user.update({
        where: { id: newUser.id },
        data: { refreshToken }
    });

    const response = NextResponse.json({ message: "User created successfully", token, user: newUser }, { status: 201 });
    response.cookies.set('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 7 * 24 * 60 * 60 // 7 days
    });

    return response;
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
