import { NextResponse } from 'next/server';
import { disabledEndpoint } from '@/lib/disabled-endpoint';
export async function GET() {
    return NextResponse.json({ status: 'ok', timestamp: Date.now() }, { headers: { 'Cache-Control': 'no-store' } });
}
export const POST = disabledEndpoint;
