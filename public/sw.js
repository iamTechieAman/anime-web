/* ToonPlayer's first-party service worker. Only immutable same-origin static
   resources are cached. User/API/RSC/media data always use the network. */
const STATIC_CACHE = "toonplayer-static-v2";
const RETIRED = new Set([
  "apis", "pages", "pages-rsc", "pages-rsc-prefetch", "next-data", "start-url", "cross-origin",
  "static-data-assets", "static-video-assets", "static-audio-assets", "static-image-assets",
  "static-js-assets", "static-style-assets", "static-font-assets", "next-static-js-assets", "next-image",
  "google-fonts-webfonts", "google-fonts-stylesheets", "dev",
]);
const MAX_ENTRIES = 90;
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    try {
      const response = await fetch("/offline.html", { cache: "reload", credentials: "same-origin" });
      if (response.ok) await (await caches.open(STATIC_CACHE)).put("/offline.html", response);
    } catch { /* Do not prevent update if the network is already offline. */ }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => RETIRED.has(name) || name.startsWith("workbox-precache-") || (name.startsWith("toonplayer-static-") && name !== STATIC_CACHE)).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      return (await caches.match("/offline.html", { cacheName: STATIC_CACHE })) ||
        new Response("ToonPlayer is offline. Reconnect and try again.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }));
    return;
  }
  // Never cache API requests, personalized HTML, RSC, query-dependent or media responses.
  if (!url.pathname.startsWith("/_next/static/") || url.search || request.headers.has("RSC") ||
      !["script", "style", "font"].includes(request.destination)) return;
  event.respondWith((async () => {
    const cache = await caches.open(STATIC_CACHE);
    const hit = await cache.match(request);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok && response.type === "basic" && !/private|no-store/i.test(response.headers.get("Cache-Control") || "")) {
      try {
        await cache.put(request, response.clone());
        const entries = await cache.keys();
        for (const old of entries.slice(0, Math.max(0, entries.length - MAX_ENTRIES))) await cache.delete(old);
      } catch { /* Storage quota must not break the network response. */ }
    }
    return response;
  })());
});
self.addEventListener("push", event => {
  let data;
  try { data = event.data?.json(); } catch { return; }
  if (!data || typeof data !== "object" || typeof data.title !== "string" || typeof data.body !== "string") return;
  let target = "/";
  try {
    const url = new URL(typeof data.url === "string" ? data.url : "/", self.location.origin);
    if (url.origin === self.location.origin && !url.pathname.startsWith("/api/")) target = url.pathname + url.search;
  } catch {}
  event.waitUntil(self.registration.showNotification(data.title.slice(0, 100), { body: data.body.slice(0, 240), icon: "/icon-192x192.png", data: { url: target } }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  let target = new URL("/", self.location.origin);
  try {
    const parsed = new URL(event.notification.data?.url || "/", self.location.origin);
    if (parsed.origin === self.location.origin && !parsed.pathname.startsWith("/api/")) target = parsed;
  } catch {}
  event.waitUntil(self.clients.openWindow(target.href));
});
