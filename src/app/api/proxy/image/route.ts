import { NextResponse } from 'next/server';
import { allowedMetadataImage, isRasterImage } from '@/lib/metadata-image';
import { readBoundedBody, clientAddress, isRateLimited } from '@/lib/security';
export async function GET(request: Request) {
    const target = allowedMetadataImage(new URL(request.url).searchParams.get('url'));
    if (!target) return NextResponse.json({error: 'Invalid artwork URL'}, {status: 400});
    if (isRateLimited('artwork:' + clientAddress(request), 180, 60_000)) return NextResponse.json({error: 'Rate limit exceeded'}, {status: 429});
    try {
        const res = await fetch(target, { redirect: 'error', signal: AbortSignal.timeout(8000), cache: 'no-store' });
        if (!res.ok) return NextResponse.json({error: 'Artwork unavailable'}, {status: 502});
        const type = res.headers.get('content-type')?.split(';')[0].toLowerCase() || '';
        const bytes = await readBoundedBody(new Request('https://artwork.invalid', { method: 'POST', headers: res.headers, body: res.body, duplex: 'half' } as RequestInit), 4 * 1024 * 1024);
        if (!isRasterImage(type, bytes)) return NextResponse.json({error: 'Unsupported artwork format'}, {status: 415});
        return new Response(bytes.buffer as ArrayBuffer, {headers: {'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff'}});
    } catch { return NextResponse.json({error: 'Artwork unavailable'}, {status: 502}); }
}
