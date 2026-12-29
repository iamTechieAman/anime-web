import { NextResponse } from 'next/server';

/** No arbitrary URL fetching or redistribution from the application's trusted origin. */
export async function disabledEndpoint() {
    return NextResponse.json({ success: false, error: 'This endpoint is unavailable pending a verified, authorized provider integration.' }, {
        status: 410, headers: { 'Cache-Control': 'no-store' },
    });
}
