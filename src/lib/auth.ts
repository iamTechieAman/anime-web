import * as jose from 'jose';

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
}

function jwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32 || secret === 'toon-player-super-secret-key-change-me') {
    throw new Error('Legacy authentication is not configured');
  }
  return new TextEncoder().encode(secret);
}

export function isLegacyAuthConfigured(): boolean {
  try { jwtSecret(); return true; } catch { return false; }
}

function validPayload(payload: Record<string, unknown>): payload is Record<string, unknown> & JWTPayload {
  return typeof payload.userId === 'string' && /^[a-f\d]{24}$/i.test(payload.userId)
    && typeof payload.email === 'string' && payload.email.length <= 254 && payload.email.includes('@')
    && typeof payload.role === 'string' && ['user', 'admin'].includes(payload.role);
}

export async function signToken(payload: JWTPayload): Promise<string> {
  if (!validPayload({ ...payload })) throw new Error('Invalid session payload');
  return new jose.SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(jwtSecret());
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  if (typeof token !== 'string' || token.length > 4096) return null;
  try {
    const { payload } = await jose.jwtVerify(token, jwtSecret(), {
      algorithms: ['HS256'],
      requiredClaims: ['iat', 'exp'],
      maxTokenAge: '24h',
      clockTolerance: 5,
    });
    if (!validPayload(payload)) return null;
    return { userId: payload.userId, email: payload.email, role: payload.role };
  } catch { return null; }
}
