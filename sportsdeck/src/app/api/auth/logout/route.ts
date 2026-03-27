import { NextResponse } from "next/server";
import { prisma } from "../../../../../prisma/db";
import { getAuthUser } from "@/lib/authHelper";

export async function POST(req: Request) {
    const { user } = await getAuthUser(req);
    
    if (user) {
        // Clear refresh token in DB
        await prisma.user.update({
            where: { id: user.userId },
            data: { refreshToken: null }
        }).catch(err => console.error("Logout DB update failed:", err));
    }

    const response = NextResponse.json({ message: "Logged out" }, { status: 200 });
    
    // Clear refresh token cookie
    response.cookies.delete('refreshToken');

    return response;
}
