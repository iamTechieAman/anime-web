import mongoose from 'mongoose';

type ConnectionCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalCache = globalThis as typeof globalThis & { toonplayerMongoose?: ConnectionCache };
const cached = globalCache.toonplayerMongoose ??= { conn: null, promise: null };

async function connectToDatabase(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Database not configured');
  if (cached.conn?.connection.readyState === 1) return cached.conn;
  if (cached.conn) { cached.conn = null; cached.promise = null; }
  if (!cached.promise) {
    cached.promise = mongoose.connect(uri, {
      bufferCommands: false,
      maxPoolSize: 5,
      minPoolSize: 0,
      maxIdleTimeMS: 30_000,
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 5_000,
      socketTimeoutMS: 15_000,
    });
  }
  const pending = cached.promise;
  try {
    cached.conn = await pending;
    return cached.conn;
  } catch (err) {
    if (cached.promise === pending) { cached.conn = null; cached.promise = null; }
    throw err;
  }
}
export default connectToDatabase;
