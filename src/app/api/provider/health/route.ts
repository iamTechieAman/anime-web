import { NextResponse } from 'next/server';
// Do not expose raw upstream diagnostics or fabricate a healthy status for untested providers.
async function snapshot() {
    return NextResponse.json({
        summary: { healthy: 0, slow: 0, offline: 0, total: 0 },
        providers: [], updatedAt: null, refreshPerformed: false,
        message: 'No provider health measurements are configured.',
    }, { headers: { 'Cache-Control': 'no-store' } });
}
export const GET = snapshot;
export const POST = snapshot;
