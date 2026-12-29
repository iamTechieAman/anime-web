import { getLegacySession, privateJson, routeError } from '@/lib/account-route';
import connectToDatabase from '@/lib/db';
import { User } from '@/models/User';

export async function GET() {
  try {
    const session = await getLegacySession();
    if (!session) return privateJson({ user: null });
    await connectToDatabase();
    const user = await User.findById(session.userId).select('name email role').maxTimeMS(5000);
    return privateJson({ user: user ? { id: user._id.toString(), name: user.name, email: user.email, role: user.role } : null });
  } catch (err) { return routeError(err); }
}
