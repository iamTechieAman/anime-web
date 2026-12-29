import { requireAccountSession, privateJson, routeError } from '@/lib/account-route';
import { isRateLimited, readJson, RequestError } from '@/lib/security';
import { pushSubscriptionSchema } from '@/lib/account-input';
import connectToDatabase from '@/lib/db';
import { User } from '@/models/User';

export async function POST(req: Request) {
  try {
    const session = await requireAccountSession();
    if (isRateLimited('subscribe:' + session.userId, 10)) throw new RequestError(429, 'Too many requests');
    const subscription = pushSubscriptionSchema.parse(await readJson(req, 8192));
    await connectToDatabase();
    const result = await User.updateOne(
      { _id: session.userId },
      [{ $set: { pushSubscriptions: { $slice: [{ $concatArrays: [
        { $literal: [subscription] },
        { $filter: { input: { $ifNull: ['$pushSubscriptions', []] }, as: 'entry', cond: { $ne: ['$$entry.endpoint', { $literal: subscription.endpoint }] } } },
      ] }, 10] } } }],
      { updatePipeline: true }
    ).maxTimeMS(5000);
    if (!result.matchedCount) throw new RequestError(404, 'User not found');
    return privateJson({ success: true, message: 'Subscribed to push notifications' });
  } catch (err) { return routeError(err); }
}
