import { hashPassword } from '@/lib/hashing';
import { isLegacyAuthConfigured } from '@/lib/auth';
import { clientAddress, isRateLimited, logSecurityEvent, readJson, RequestError } from '@/lib/security';
import { registerSchema } from '@/lib/account-input';
import { privateJson, routeError } from '@/lib/account-route';
import connectToDatabase from '@/lib/db';
import { User } from '@/models/User';

export async function POST(req: Request) {
  try {
    if (!isLegacyAuthConfigured()) throw new RequestError(503, 'Account registration unavailable');
    if (isRateLimited('register:' + clientAddress(req), 10, 60_000)) throw new RequestError(429, 'Too many requests');
    const validated = registerSchema.parse(await readJson(req));
    await connectToDatabase();
    if (await User.exists({ email: validated.email }).maxTimeMS(5000)) {
      return privateJson({ error: 'User already exists' }, 409);
    }
    await User.create({ email: validated.email, password: await hashPassword(validated.password), name: validated.name, role: 'user' });
    logSecurityEvent({ event: 'auth_success' });
    return privateJson({ message: 'User created successfully' }, 201);
  } catch (err) {
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === 11000) return privateJson({ error: 'User already exists' }, 409);
    return routeError(err);
  }
}
