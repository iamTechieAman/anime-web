import { getAccountSession, privateJson, routeError } from '@/lib/account-route';
import connectToDatabase from '@/lib/db';
import { User } from '@/models/User';

export async function GET() {
  try {
    const session = await getAccountSession();
    if (!session) return privateJson({ user: null });
    await connectToDatabase();
    const user = await User.findById(session.userId).select('name email avatar role history watchlist').maxTimeMS(5000).lean();
    if (!user) return privateJson({ user: null });
    return privateJson({ user: {
      id: session.profileId, name: user.name, email: user.email, avatar: user.avatar,
      role: user.role, history: user.history, watchlist: user.watchlist,
    } });
  } catch (err) { return routeError(err); }
}
