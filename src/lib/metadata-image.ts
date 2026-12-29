// Exact host allowlist for public metadata artwork only, not streaming/CDN URLs or private documents.
const metadataHosts = new Set([
    'image.tmdb.org', 's4.anilist.co', 'cdn.myanimelist.net', 'media.kitsu.app',
    'media.kitsu.io', 'artworks.thetvdb.com', 'cdn.animenewsnetwork.com',
]);
export function allowedMetadataImage(input: string | null): URL | null {
    if (!input || input.length > 2048) return null;
    try {
        const u = new URL(input);
        return u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.hash
            && metadataHosts.has(u.hostname) ? u : null;
    } catch { return null; }
}
export function isRasterImage(type: string, bytes: Uint8Array) {
    if (type === 'image/png') return bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((b,i) => bytes[i] === b);
    if (type === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (type === 'image/webp') return bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0,4)) === 'RIFF' && String.fromCharCode(...bytes.subarray(8,12)) === 'WEBP';
    if (type === 'image/gif') return bytes.length >= 6 && ['GIF87a','GIF89a'].includes(String.fromCharCode(...bytes.subarray(0,6)));
    return false;
}
