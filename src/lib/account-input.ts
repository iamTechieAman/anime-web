import { z } from 'zod';

const id = z.string().min(1).max(256).refine(value => !/[\x00-\x1f\x7f]/.test(value));
const title = z.string().trim().min(1).max(512);
const poster = z.string().max(2048).refine(value => value === '' || (!/[\x00-\x20\x7f\\]/.test(value) && (/^https?:\/\//i.test(value) || /^\/(?!\/)/.test(value))));
const password = z.string().min(1).max(72).refine(value => new TextEncoder().encode(value).length <= 72, 'Password is too long');
const email = z.string().trim().toLowerCase().email().max(254);

export const loginSchema = z.object({ email, password });
export const registerSchema = z.object({
    email,
    password: password.refine(value => value.length >= 8 && /[A-Z]/.test(value) && /[0-9]/.test(value), 'Password must include an uppercase letter and a number'),
    name: z.string().trim().min(2).max(80).refine(value => !/[\x00-\x1f\x7f]/.test(value)),
});

export const itemIdSchema = id;
const base = z.object({ id, showId: id, type: z.enum(['anime', 'movie', 'tv']), title, poster });
const seconds = z.number().finite().min(0).max(24 * 60 * 60);
export const watchHistorySchema = base.extend({
    episodeId: id.optional(),
    episodeNumber: z.number().finite().min(0).max(100_000).optional(),
    season: z.number().int().min(0).max(1000).optional(),
    currentTime: seconds.default(0),
    duration: seconds.default(0),
});
export const watchlistSchema = base;

const pushHosts = new Set([
    'fcm.googleapis.com',
    'updates.push.services.mozilla.com',
    'web.push.apple.com',
    'wns.windows.com',
]);
export function isAllowedPushEndpoint(value: string): boolean {
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.port && !url.username && !url.password
            && !url.hash && pushHosts.has(url.hostname.toLowerCase()) && url.pathname.length > 1;
    } catch { return false; }
}
export const pushSubscriptionSchema = z.object({
    endpoint: z.string().max(2048).refine(isAllowedPushEndpoint),
    keys: z.object({
        p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
        auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
    }),
});
