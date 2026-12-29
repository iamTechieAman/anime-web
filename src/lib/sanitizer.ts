/**
 * Global Input Sanitization Utility
 * Legacy text cleanup only; contextual output escaping and typed validation are still required.
 */

export function sanitizeString(str: string): string {
    if (typeof str !== 'string') return str;
    
    return str
        .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gim, "") // Remove <script> tags
        .replace(/on\w+="[^"]*"/gim, "") // Remove inline event handlers (onerror, onload, etc.)
        .replace(/javascript:[^"]*/gim, "") // Remove javascript: protocols
        .trim();
}

export function sanitizeObject<T>(obj: T): T {
    if (typeof obj !== 'object' || obj === null) {
        if (typeof obj === 'string') return sanitizeString(obj) as unknown as T;
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map(item => sanitizeObject(item)) as unknown as T;
    }

    const sanitized: any = {};
    for (const [key, value] of Object.entries(obj)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;
        sanitized[key] = sanitizeObject(value);
    }
    return sanitized as T;
}

/**
 * Escapes characters for safe embedding inside <script type="application/ld+json">.
 * Replaces '<' with unicode escape '\u003c' to prevent script tag injection breakout.
 */
export function safeJsonLd(obj: any): string {
    return JSON.stringify(obj)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026');
}

/** Syntactic URL check only. Network fetches must additionally use exact trusted host allowlists and reject redirects. */
export function isSafeExternalUrl(urlStr: string): boolean {
    if (typeof urlStr !== 'string' || /[\x00-\x20\x7f\\]/.test(urlStr)) return false;
    try {
        const u = new URL(urlStr);
        const host = u.hostname.toLowerCase().replace(/\.$/, '');
        return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password && !u.port
            && host.includes('.') && !/^\d+(\.\d+){3}$/.test(host) && !host.includes(':')
            && !host.endsWith('.local') && !host.endsWith('.internal') && !host.endsWith('.localhost');
    } catch { return false; }
}

/** Reject obfuscated schemes, protocol-relative URLs and backslash path normalization. */
export function isSafeLinkUrl(urlStr: string): boolean {
    if (typeof urlStr !== 'string' || !urlStr || /[\x00-\x20\x7f\\]/.test(urlStr)) return false;
    if (urlStr.startsWith('#') || /^\/(?!\/)/.test(urlStr)) return true;
    try {
        const u = new URL(urlStr);
        return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password;
    } catch { return false; }
}
