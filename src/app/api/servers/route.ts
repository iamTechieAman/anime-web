import { NextResponse } from 'next/server';
export async function GET() {
    return NextResponse.json({ success: true, servers: [], isFallback: false, availability: 'not-configured' }, { headers: { 'Cache-Control': 'no-store' } });
}
