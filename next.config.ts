import type { NextConfig } from "next/dist/server/config-shared";

// Protect private routes and API responses at the CDN as well as in handlers.
// No permissive cross-origin proxy or global API cache rules.
const privateHeaders = [
  { key: "Cache-Control", value: "private, no-store, max-age=0" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];
const nextConfig: NextConfig = {
  compress: true,
  ...(process.env.BUILD_STANDALONE === "true" ? { output: "standalone" as const } : {}),
  turbopack: {},
  experimental: { cpus: 2, workerThreads: false },
  images: {
    // CDN-delivered artwork is dimensioned by UI. Avoid server-side retrieval of
    // arbitrary image/stream URLs and unsafe SVG optimizer processing.
    unoptimized: true,
    dangerouslyAllowSVG: false,
    contentDispositionType: "attachment",
    remotePatterns: [
      { protocol: "https", hostname: "api.dicebear.com" },
      { protocol: "https", hostname: "img.clerk.com" },
      { protocol: "https", hostname: "s4.anilist.co" },
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "cdn.myanimelist.net" },
      { protocol: "https", hostname: "media.kitsu.io" },
      { protocol: "https", hostname: "artworks.thetvdb.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), fullscreen=(self)" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      ...["/api/auth/:path*", "/api/user/:path*", "/api/subscribe/:path*", "/api/transcribe/:path*", "/api/servers/:path*",
          "/api/provider/:path*", "/api/proxy/:path*", "/api/download/:path*", "/api/resolve-embed/:path*", "/api/health/:path*",
          "/login/:path*", "/register/:path*", "/profile/:path*", "/settings/:path*", "/favorites/:path*", "/watchlist/:path*", "/history/:path*", "/sso-callback/:path*"].map(source => ({ source, headers: privateHeaders })),
      {
        source: "/watch/:path*",
        headers: [
          ...privateHeaders,
          { key: "Content-Security-Policy", value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline' https://*.clerk.accounts.dev https://clerk.toonplayer.in" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "img-src 'self' data: blob: https://image.tmdb.org https://s4.anilist.co https://img.clerk.com https://cdn.myanimelist.net",
            "media-src 'self' blob:",
            "connect-src 'self' https://*.clerk.accounts.dev https://clerk.toonplayer.in",
            "frame-src 'self' https://*.clerk.accounts.dev https://clerk.toonplayer.in",
            "worker-src 'self' blob:",
            "font-src 'self' data: https://fonts.gstatic.com",
            "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'",
          ].join("; ") },
        ],
      },
      { source: "/cartoon/:path*", headers: privateHeaders },
      { source: "/sw.js", headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Service-Worker-Allowed", value: "/" },
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
      ] },
      ...["/manifest.webmanifest", "/manifest.json"].map(source => ({ source, headers: [
        { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
        { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" },
      ] })),
    ];
  },
  async rewrites() {
    return [
      { source: "/manifest.json", destination: "/manifest.webmanifest" },
      { source: "/anime", destination: "/browse?type=tv&language=ja" },
      { source: "/movies", destination: "/browse?type=movie" },
      { source: "/tv", destination: "/browse?type=tv" },
      { source: "/trending", destination: "/discover" },
      { source: "/top-rated", destination: "/browse?sort_by=vote_average.desc" },
    ];
  },
};
export default nextConfig;
