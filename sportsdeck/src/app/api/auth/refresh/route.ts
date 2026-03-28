import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../prisma/db";
import jwt from "jsonwebtoken";
import { 
    JWT_REFRESH_SECRET, 
    generateAccessToken, 
    generateRefreshToken 
} from "@/lib/authHelper";

export async function POST(req: NextRequest) {
    const refreshToken = req.cookies.get('refreshToken')?.value;

    if (!refreshToken) {
        return NextResponse.json({ error: "No refresh token provided" }, { status: 401 });
    }

    try {
        const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as any;
        
        const user = await prisma.user.findUnique({
            where: { id: decoded.userId }
        });

        if (!user || user.refreshToken !== refreshToken || user.isBanned) {
            return NextResponse.json({ error: "Invalid refresh token" }, { status: 401 });
        }

        const payload = { userId: user.id, role: user.role };
        const newAccessToken = generateAccessToken(payload);
        const newRefreshToken = generateRefreshToken(payload);

        // Rotate Refresh Token
        await prisma.user.update({
            where: { id: user.id },
            data: { refreshToken: newRefreshToken }
        });

        const response = NextResponse.json({ 
            message: "Token refreshed", 
            token: newAccessToken 
        }, { status: 200 });

        response.cookies.set('refreshToken', newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            path: '/',
            maxAge: 7 * 24 * 60 * 60 // 7 days
        });

        // Set custom header for client to update its localStorage
        response.headers.set('X-New-Access-Token', newAccessToken);

        return response;
    } catch (err) {
        console.error("Refresh error:", err);
        return NextResponse.json({ error: "Invalid refresh token" }, { status: 401 });
    }
}
