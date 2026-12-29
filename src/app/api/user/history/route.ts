import { requireAccountSession, privateJson, routeError } from '@/lib/account-route';
import { assertSameOrigin, isRateLimited, readJson, RequestError } from '@/lib/security';
import { itemIdSchema, watchHistorySchema } from '@/lib/account-input';
import connectToDatabase from '@/lib/db';
import { User } from '@/models/User';

export async function POST(req: Request) {
  try {
    const session = await requireAccountSession();
    if (isRateLimited('history:' + session.userId, 120)) throw new RequestError(429, 'Too many requests');
    const item = watchHistorySchema.parse(await readJson(req));
    await connectToDatabase();
    // One atomic update, preventing duplicate history entries under concurrent saves.
    // Explicit $literal avoids interpreting user-supplied strings as Mongo expressions.
    const result = await User.updateOne({ _id: session.userId }, [{
      $set: { history: { $slice: [{ $concatArrays: [
        { $literal: [{ ...item, updatedAt: Date.now() }] },
        { $filter: { input: { $ifNull: ['$history', []] }, as: 'entry', cond: {
          $and: [
            { $ne: ['$$entry.id', { $literal: item.id }] },
            { $ne: ['$$entry.showId', { $literal: item.showId }] },
          ],
        } } },
      ] }, 50] } },
    }], { updatePipeline: true }).maxTimeMS(5000);
    if (!result.matchedCount) throw new RequestError(404, 'User not found');
    return privateJson({ success: true });
  } catch (err) { return routeError(err); }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    const session = await requireAccountSession();
    if (isRateLimited('history:' + session.userId, 120)) throw new RequestError(429, 'Too many requests');
    const id = itemIdSchema.parse(new URL(req.url).searchParams.get('id'));
    await connectToDatabase();
    const update = id === 'all' ? { $set: { history: [] } } : { $pull: { history: { $or: [{ id }, { showId: id }] } } };
    const result = await User.updateOne({ _id: session.userId }, update).maxTimeMS(5000);
    if (!result.matchedCount) throw new RequestError(404, 'User not found');
    return privateJson({ success: true });
  } catch (err) { return routeError(err); }
}
