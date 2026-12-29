import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ZodError } from 'zod';
import { verifyToken } from '@/lib/auth';
import { isClerkServerConfigured } from '@/lib/clerkConfig';
import { auth, currentUser } from '@clerk/nextjs/server';
import connectToDatabase from '@/lib/db';
import { User } from '@/models/User';
import { RequestError } from '@/lib/security';

const privateHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export function privateJson(body: unknown, status = 200) {
    return NextResponse.json(body, { status, headers: privateHeaders });
}
export async function getLegacySession() {
    const token = (await cookies()).get('toonplayer_session')?.value;
    return token ? verifyToken(token) : null;
}
export async function requireLegacySession() {
    const session = await getLegacySession();
    if (!session) throw new RequestError(401, 'Unauthorized');
    return session;
}
/** Bind an authenticated Clerk subject to its own database row by immutable ID,
 * not an email supplied by the client. Existing legacy accounts are never silently linked. */
export async function getAccountSession() {
    let clerkId: string | null = null;
    if (isClerkServerConfigured()) {
        try { clerkId = (await auth()).userId; } catch { /* legacy session remains independently verifiable */ }
    }
    if (clerkId) {
        await connectToDatabase();
        let account = await User.findOne({ clerkId }).maxTimeMS(5000);
        if (!account) {
            const subject = await currentUser();
            const verifiedEmail = subject?.emailAddresses.find(address => address.id === subject.primaryEmailAddressId && address.verification?.status === 'verified');
            if (subject?.id !== clerkId || !verifiedEmail) throw new RequestError(403, 'A verified primary email is required');
            const email = verifiedEmail.emailAddress.toLowerCase();
            // Auth from Clerk proves the Clerk subject; it does not prove ownership of a preexisting legacy row.
            if (await User.exists({ email, clerkId: { $ne: clerkId } }).maxTimeMS(5000)) {
                throw new RequestError(409, 'An existing account requires a verified migration');
            }
            try {
                account = await User.findOneAndUpdate({ clerkId }, {
                    $setOnInsert: { clerkId, email, name: (subject.fullName || subject.username || 'ToonPlayer User').slice(0,80), role: 'user' },
                }, { upsert: true, new: true, runValidators: true }).maxTimeMS(5000);
            } catch (err) {
                if (!(typeof err === 'object' && err !== null && 'code' in err && err.code === 11000)) throw err;
                account = await User.findOne({ clerkId }).maxTimeMS(5000);
            }
            if (!account) throw new RequestError(409, 'An existing account requires a verified migration');
        }
        return { userId: account._id.toString(), profileId: clerkId, email: account.email, role: account.role };
    }
    const legacy = await getLegacySession();
    return legacy ? { ...legacy, profileId: legacy.userId } : null;
}
export async function requireAccountSession() {
    const session = await getAccountSession();
    if (!session) throw new RequestError(401, 'Unauthorized');
    return session;
}
export function routeError(err: unknown) {
    if (err instanceof RequestError) return privateJson({ error: err.message }, err.status);
    if (err instanceof ZodError) return privateJson({ error: 'Invalid input' }, 400);
    return privateJson({ error: 'Service temporarily unavailable' }, 503);
}
