import { NextResponse } from 'next/server';
import { assertSameOrigin, clientAddress, isRateLimited, readBoundedBody, RequestError } from '@/lib/security';

const maxBytes = 4 * 1024 * 1024;
function reply(body: unknown, status = 200) {
    return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}
export async function POST(request: Request) {
    try {
        assertSameOrigin(request);
        if (isRateLimited('voice:' + clientAddress(request), 8, 60_000)) return reply({ error: 'Rate limit exceeded', text: '' }, 429);
        const contentType = request.headers.get('content-type') || '';
        if (!contentType.startsWith('multipart/form-data;')) throw new RequestError(415, 'Expected audio form data');
        const bytes = await readBoundedBody(request, maxBytes);
        const form = await new Response(bytes.buffer as ArrayBuffer, { headers: { 'Content-Type': contentType } }).formData();
        const file = form.get('file');
        if (!(file instanceof File) || !file.size || file.size > maxBytes ||
            !/^audio\/(webm|wav|x-wav|mpeg|mp4|ogg|x-m4a)(;.*)?$/i.test(file.type)) {
            throw new RequestError(415, 'Unsupported or missing audio file');
        }
        const key = process.env.OPENAI_API_KEY;
        if (!key) return reply({ error: 'Transcription unavailable; please search manually.', text: '' }, 503);
        const upstream = new FormData();
        upstream.append('file', file);
        upstream.append('model', 'whisper-1');
        const response = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', body: upstream,
            headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(15_000), redirect: 'error' });
        if (!response.ok) return reply({ error: 'Transcription unavailable', text: '' }, 502);
        const result = await response.json();
        if (typeof result.text !== 'string') return reply({ error: 'Invalid transcription response', text: '' }, 502);
        return reply({ text: result.text.slice(0, 4096) });
    } catch (err) {
        if (err instanceof RequestError) return reply({ error: err.message, text: '' }, err.status);
        return reply({ error: 'Failed to transcribe audio', text: '' }, 502);
    }
}
