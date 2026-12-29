import { requireAccountSession, privateJson, routeError } from '@/lib/account-route';
import { assertSameOrigin, isRateLimited, readJson, RequestError } from '@/lib/security';
import { itemIdSchema, watchlistSchema } from '@/lib/account-input';
import connectToDatabase from '@/lib/db';
import { User } from '@/models/User';

export async function POST(req: Request) {
  try {
    const session = await requireAccountSession();
    if (isRateLimited('favorite:' + session.userId, 60)) throw new RequestError(429, 'Too many requests');
    const item = watchlistSchema.parse(await readJson(req));
    await connectToDatabase();
    const result = await User.updateOne(
      { _id: session.userId, 'watchlist.id': { $ne: item.id } },
      { $push: { watchlist: { $each: [{ ...item, addedAt: Date.now() }], $position: 0, $slice: 300 } } },
      { runValidators: true }
    ).maxTimeMS(5000);
    if (result.matchedCount === 0 && !await User.exists({ _id: session.userId }).maxTimeMS(5000)) throw new RequestError(404, 'User not found');
    return privateJson({ success: true });
  } catch (err) { return routeError(err); }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const session = await requireAccountSession();
    if (isRateLimited('favorite:' + session.userId, 60)) throw new RequestError(429, 'Too many requests');
    const id = itemIdSchema.parse(new URL(req.url).searchParams.get('id'));
    await connectToDatabase();
    const result = await User.updateOne({ _id: session.userId }, { $pull: { watchlist: { id } } }).maxTimeMS(5000);
    if (!result.matchedCount) throw new RequestError(404, 'User not found');
    return privateJson({ success: true });
  } catch (err) { return routeError(err); }
}
