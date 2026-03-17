import { NextResponse } from "next/server";
import { prisma } from "../../../../../prisma/db";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { verifyGoogleToken } from "@/lib/googleAuth";
import { JWT_SECRET } from "@/lib/authHelper";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid or missing JSON body" }, { status: 400 });
    }
    const { email: providedEmail, password, googleToken } = body;

    let email = providedEmail;
    let googleId = null;

    if (googleToken) {
      const googleUser = await verifyGoogleToken(googleToken);
      if (!googleUser) {
        return NextResponse.json({ error: "Invalid Google token" }, { status: 401 });
      }
      googleId = googleUser.googleId;
      email = googleUser.email; // Use verified email from Google
    }

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    if (!googleId && !password) {
      return NextResponse.json({ error: "Password or Google token is required" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }
    const { password: _password, ...safeUser } = user;

    if (googleId) {
      if (user.googleId === googleId) {
        const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
        return NextResponse.json({ message: "Login successful", token, user: safeUser }, { status: 200 });
      }
      return NextResponse.json({ error: "Invalid Google credentials" }, { status: 401 });
    }

    if (password && user.password) {
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (isPasswordValid) {
        const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
        return NextResponse.json({ message: "Login successful", token, user: safeUser }, { status: 200 });
      }
    }

    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
