const mongoose = require('mongoose');
const webpush = require('web-push');

const send = process.argv.includes('--send');
const title = process.env.PUSH_TITLE;
const body = process.env.PUSH_BODY;
const hosts = new Set(['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com', 'wns.windows.com']);
function valid(sub) {
  try {
    const u = new URL(sub.endpoint);
    return u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.hash &&
      hosts.has(u.hostname) && u.pathname.length > 1 && /^[A-Za-z0-9_-]{87}$/.test(sub.keys.p256dh) &&
      /^[A-Za-z0-9_-]{22}$/.test(sub.keys.auth);
  } catch { return false; }
}
async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Missing database configuration');
  if (send) {
    if (!title || title.length > 80 || !body || body.length > 200 || !process.env.NEXT_PUBLIC_VAPID_KEY || !process.env.VAPID_PRIVATE_KEY) {
      throw new Error('Explicit notification text and VAPID keys required');
    }
    webpush.setVapidDetails('mailto:contact@toonplayer.in', process.env.NEXT_PUBLIC_VAPID_KEY, process.env.VAPID_PRIVATE_KEY);
  }
  await mongoose.connect(uri, {serverSelectionTimeoutMS: 5000, socketTimeoutMS: 10000});
  let eligible = 0, sent = 0, failed = 0;
  const seen = new Set();
  for await (const user of mongoose.connection.db.collection('users').find({'pushSubscriptions.0': {$exists: true}}, {projection: {pushSubscriptions: 1}})) {
    for (const sub of (user.pushSubscriptions || []).slice(0,10)) {
      if (!valid(sub) || seen.has(sub.endpoint)) continue;
      if (eligible >= 10000) break;
      seen.add(sub.endpoint); eligible++;
      if (!send) continue;
      try {
        await webpush.sendNotification(sub, JSON.stringify({title, body, url: 'https://toonplayer.in'}), {timeout: 8000, TTL: 3600});
        sent++;
      } catch { failed++; }
    }
    if (eligible >= 10000) break;
  }
  console.log(send ? `Sent: ${sent}; failed: ${failed}` : `Dry-run: ${eligible} validated unique subscriptions; no notifications sent.`);
  if (failed) process.exitCode = 1;
}
run().catch(() => { console.error('Notification script failed'); process.exitCode = 1; }).finally(() => mongoose.disconnect());
