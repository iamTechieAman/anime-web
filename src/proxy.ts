import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { isClerkServerConfigured } from '@/lib/clerkConfig';
import { verifyToken } from '@/lib/auth';
import { NextResponse, type NextRequest } from 'next/server';

const isPrivatePage = createRouteMatcher(['/profile(.*)', '/account(.*)', '/admin(.*)', '/dashboard(.*)']);
const isClerkPrivateApi = createRouteMatcher(['/api/user/profile(.*)', '/api/user/update(.*)', '/api/user/delete(.*)']);
const isAccountMutation = (request: NextRequest) => request.nextUrl.pathname === '/api/subscribe' || (request.nextUrl.pathname.startsWith('/api/user/') && request.nextUrl.pathname !== '/api/user/me');
async function hasLegacySession(request: NextRequest) {
    const token = request.cookies.get('toonplayer_session')?.value;
    return !!token && !!(await verifyToken(token));
}
function deny() {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
}
const clerkHandler = clerkMiddleware(async (auth, rawRequest) => {
    const request = rawRequest as NextRequest;
    if (isClerkPrivateApi(request)) {
        if (!(await auth()).userId) return deny();
    } else if (isAccountMutation(request)) {
        if (!(await auth()).userId && !await hasLegacySession(request)) return deny();
    } else if (isPrivatePage(request)) {
        await auth.protect({ unauthenticatedUrl: new URL('/login', request.url).toString() });
    }
    return NextResponse.next();
});

export default async function middleware(request: NextRequest, event: Parameters<typeof clerkHandler>[1]) {
    // API handlers verify signed Clerk or independent legacy sessions. Cookie presence is not authorization.
    // No user-agent exemption. In particular, crawler strings do not bypass authentication.
    try {
        if (!isClerkServerConfigured()) throw new Error('Authentication not configured');
        return await clerkHandler(request, event);
    }
    catch {
        if (isClerkPrivateApi(request)) return deny();
        if (isAccountMutation(request) && !await hasLegacySession(request)) return deny();
        if (isPrivatePage(request)) return NextResponse.redirect(new URL('/login?error=auth_unavailable', request.url));
        return NextResponse.next();
    }
}

export const config = {
    matcher: [
        '/((?!_next|[^?]*\\.(?:html?|css|js|json|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
        '/(api|trpc)(.*)', '/__clerk/(.*)',
    ],
};
