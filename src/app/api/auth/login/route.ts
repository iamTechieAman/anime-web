import { comparePassword } from '@/lib/hashing';
import { signToken, isLegacyAuthConfigured } from '@/lib/auth';
import { clientAddress, isRateLimited, logSecurityEvent, readJson, RequestError } from '@/lib/security';
import { loginSchema } from '@/lib/account-input';
import { privateJson, routeError } from '@/lib/account-route';
import connectToDatabase from '@/lib/db';
import { User } from '@/models/User';

// A valid dummy bcrypt hash ensures unknown accounts take the password-check path.
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.3JU8BqaLraHKaMDtRYM.3V/51vXBqwS';

export async function POST(req: Request) {
  try {
    if (!isLegacyAuthConfigured()) throw new RequestError(503, 'Account sign-in unavailable');
    if (isRateLimited('login-ip:' + clientAddress(req), 30, 60_000)) throw new RequestError(429, 'Too many attempts. Try again later.');
    const validated = loginSchema.parse(await readJson(req));
    if (isRateLimited('login-account:' + validated.email, 5, 60_000)) throw new RequestError(429, 'Too many attempts. Try again later.');
    await connectToDatabase();
    const user = await User.findOne({ email: validated.email }).select('name email role +password').maxTimeMS(5000);
    const passwordMatches = await comparePassword(validated.password, user?.password || DUMMY_HASH);
    if (!user?.password || !passwordMatches) {
      logSecurityEvent({ event: 'auth_failure' });
      return privateJson({ error: 'Invalid credentials' }, 401);
    }
    const token = await signToken({ userId: user._id.toString(), email: user.email, role: user.role });
    logSecurityEvent({ event: 'auth_success' });
    const response = privateJson({ user: { id: user._id.toString(), name: user.name, email: user.email } });
    response.cookies.set('toonplayer_session', token, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 24 * 60 * 60,
    });
    return response;
  } catch (err) { return routeError(err); }
}
