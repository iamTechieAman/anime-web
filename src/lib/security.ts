/** Process-local defensive limits; distributed quotas still belong at the trusted gateway. */
import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

export interface SecurityLog {
    event: 'auth_success' | 'auth_failure' | 'api_error' | 'suspicious_traffic' | 'idor_attempt';
    ip?: string;
    userId?: string;
    resource?: string;
    details?: unknown;
    timestamp: string;
}
export function logSecurityEvent(log: Omit<SecurityLog, 'timestamp'>) {
    // No user-controlled bodies, email addresses, authorization values or request IPs are logged.
    console.warn('[SECURITY EVENT]', JSON.stringify({ event: log.event, timestamp: new Date().toISOString() }));
}

export class RequestError extends Error {
    constructor(public readonly status: number, message: string) { super(message); }
}

const MAX_RATE_KEYS = 10_000;
const rateLimitMap = new Map<string, { count: number; expiresAt: number }>();
export function isRateLimited(key: string, limit = 5, windowMs = 60_000): boolean {
    const now = Date.now();
    const hash = createHash('sha256').update(key).digest('hex');
    const current = rateLimitMap.get(hash);
    if (current && current.expiresAt > now) {
        if (current.count >= limit) return true;
        current.count++;
        return false;
    }
    if (rateLimitMap.size >= MAX_RATE_KEYS) {
        for (const [id, entry] of rateLimitMap) if (entry.expiresAt <= now) rateLimitMap.delete(id);
        if (rateLimitMap.size >= MAX_RATE_KEYS && !rateLimitMap.has(hash)) return true;
    }
    rateLimitMap.set(hash, { count: 1, expiresAt: now + windowMs });
    return false;
}

/** Only use proxy-set headers on the corresponding deployment, otherwise shared quota. */
export function clientAddress(req: Request): string {
    const raw = process.env.VERCEL === '1'
        ? req.headers.get('x-vercel-forwarded-for')
        : process.env.CF_PAGES === '1' ? req.headers.get('cf-connecting-ip') : null;
    const ip = raw?.trim() ?? '';
    return isIP(ip) ? ip : 'unknown';
}

export function assertSameOrigin(req: Request): void {
    if (req.headers.get('sec-fetch-site') === 'cross-site') throw new RequestError(403, 'Cross-site request denied');
    const origin = req.headers.get('origin');
    if (!origin) return; // API clients may omit Origin; server-side authentication still applies.
    try {
        if (new URL(origin).origin !== new URL(req.url).origin) throw new Error('Cross-origin');
    } catch { throw new RequestError(403, 'Cross-site request denied'); }
}

/** Enforce body bounds while reading the stream, not just client-supplied Content-Length. */
export async function readBoundedBody(req: Request, maxBytes = 16_384): Promise<Uint8Array> {
    const stated = req.headers.get('content-length');
    if (stated !== null && (!/^\d+$/.test(stated) || Number(stated) > maxBytes)) {
        throw new RequestError(413, 'Request body too large');
    }
    if (!req.body) throw new RequestError(400, 'Missing request body');
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > maxBytes) {
                await reader.cancel().catch(() => {});
                throw new RequestError(413, 'Request body too large');
            }
            chunks.push(value);
        }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return bytes;
}

export async function readJson(req: Request, maxBytes = 16_384): Promise<unknown> {
    assertSameOrigin(req);
    if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        throw new RequestError(415, 'Expected application/json');
    }
    const body = await readBoundedBody(req, maxBytes);
    try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body)); }
    catch { throw new RequestError(400, 'Invalid JSON'); }
}

/** Explicit secret, minimum 32 bytes, and constant-time token comparison. */
export function requireServiceToken(req: Request, secret: string | undefined): void {
    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) throw new RequestError(503, 'Administrative endpoint not configured');
    const authorization = req.headers.get('authorization');
    const token = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1] ?? '';
    const supplied = createHash('sha256').update(token).digest();
    const expected = createHash('sha256').update(secret).digest();
    if (!timingSafeEqual(supplied, expected)) throw new RequestError(401, 'Unauthorized');
}
