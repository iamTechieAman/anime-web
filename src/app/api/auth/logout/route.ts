import { assertSameOrigin } from '@/lib/security';
import { privateJson, routeError } from '@/lib/account-route';

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const response = privateJson({ success: true, message: 'Logged out successfully' });
    response.cookies.set('toonplayer_session', '', {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax',
      path: '/', maxAge: 0, expires: new Date(0),
    });
    return response;
  } catch (err) { return routeError(err); }
}
