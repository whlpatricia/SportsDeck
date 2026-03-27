import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function isTokenExpired(token: string) {
    try {
        const payloadBase64 = token.split('.')[1];
        const payloadJson = atob(payloadBase64);
        const payload = JSON.parse(payloadJson);
        // Use a 10-second buffer to be safe
        return payload.exp * 1000 < Date.now() + 10000;
    } catch (e) {
        return true;
    }
}

export async function middleware(req: NextRequest) {
    const { pathname } = req.nextUrl;
    
    // Only intercept API calls, but skip auth routes to avoid loops or errors
    if (pathname.startsWith('/api/') && 
        !pathname.includes('/auth/login') && 
        !pathname.includes('/auth/signup') && 
        !pathname.includes('/auth/refresh')) {
        
        const authHeader = req.headers.get('Authorization');
        
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            
            if (isTokenExpired(token)) {
                // Try refresh token logic
                try {
                    const refreshUrl = new URL('/api/auth/refresh', req.url);
                    const refreshRes = await fetch(refreshUrl, {
                        method: 'POST',
                        headers: {
                            'Cookie': req.headers.get('Cookie') || '',
                        }
                    });
                    
                    if (refreshRes.ok) {
                        const data = await refreshRes.json();
                        const newAT = data.token;
                        
                        // Clone the request with updated Authorization header
                        const requestHeaders = new Headers(req.headers);
                        requestHeaders.set('Authorization', `Bearer ${newAT}`);
                        
                        // Create response with modified request headers
                        const response = NextResponse.next({
                            request: {
                                headers: requestHeaders,
                            }
                        });
                        
                        // Forward the Set-Cookie from refresh response (important for RT rotation)
                        const setCookie = refreshRes.headers.get('set-cookie');
                        if (setCookie) {
                            response.headers.set('set-cookie', setCookie);
                        }
                        
                        // Let the client know about the new AT so it can update localStorage
                        response.headers.set('X-New-Access-Token', newAT);
                        response.headers.set('Access-Control-Expose-Headers', 'X-New-Access-Token');
                        
                        return response;
                    }
                } catch (err) {
                    console.error("Middleware refresh fetch failed:", err);
                    // On failure, we just let it proceed. getAuthUser will return 401.
                }
            }
        }
    }
    
    return NextResponse.next();
}

export const config = {
    matcher: ['/api/:path*'],
};
