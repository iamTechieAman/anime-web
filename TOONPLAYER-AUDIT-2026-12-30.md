# ToonPlayer global audit — 30 December 2026

Base: main commit `60fbb733afa4d93596906842bb46ad1ecf930163` in `iamTechieAman/anime-web`. New work is meant for a review branch, not an automatic production deployment. The old main is not modified by local QA.

## Scope and notable changes
- All ten requested UI patterns on real controls: expand search; skeleton-to-result handoff; selected tab indicator; squash on toggles; origin-aware popup; magnetic and velocity feedback for fine pointers; actual async progress; deliberate hold/keyboard confirmation; liquid heart reflecting persisted local watchlist. Reduced-motion, touch and keyboard behavior; no timer pretending a write succeeded. Browser fixture suite includes rapid filter changes, navigation and viewport sizes 390/768/1024/1440.
- Corrected Browse cancellation/race, delayed query/save state and responsive layout. Removed hardcoded fallback title IDs, fabricated viewer counts, live gaming status, unsupported premium catalogue and misleading performance/free-HD claims. Metadata-only title pages show an honest no-authorized-playback message, without automatic embed/download/source requests.
- Public metadata from documented TMDB/AniList endpoints only: bounded requests, validated shapes, current/partial/stale/snapshot flags and same-query fallback. No fake ratings/seasons, mixed identifiers, made-up sources or bulk collection. Keyword discovery is honestly described as keyword discovery, not unverified AI inference.
- Added source-only catalogue cache refresh workflow with fixed owner-approved origin, bounded requests and no arbitrary URLs. Requires repository `TOONPLAYER_PUBLIC_URL` variable, applicable provider terms/credentials and deployment. No new live cron invocation or third-party scraping performed.
- Security: removed hardcoded fallback credentials and unsafe arbitrary remote HTML/media proxy, destructive GET seed/report routes, untrusted stream resolvers and download routes. Fixed SSRF boundaries, no universal API CORS, explicit private no-store, validated user payloads, rate limits and identity-scoped Clerk-to-Mongo mapping. Removed automatic unsafe profile upload to another signed-in account. Guest mode never mounts a dummy Clerk SDK; protected APIs remain protected.
- PWA: replaced old broad Workbox runtime caches with a minimal first-party service worker caching only hashed static shell assets and offline message. Retires previous API/RSC/page caches. Does not persist private user history, auth, streaming media or cross-origin resources.
- Dependency patch upgrade (Next 16.5.3, compatible current patched Mongoose/Axios/Zod and native tooling updates); removed old Workbox abstraction; legacy scraper/build tooling placed outside active production runtime. Restored real framework/library type declarations and TypeScript build gate. Docker standalone configuration corrected, but Docker/native builds require separate acceptance.
- SEO: 8 deterministic canonical public routes, legitimate metadata descriptions, accurate brand title and structured website data, no fabricated reviews or video schema, no indexing of personal/watch/search routes or unsafe playback content. Removed broad Vercel index/cache overrides. Robots permits rendering assets. Ranking/indexing requires live Search Console or deployment inspection; no guarantee of ranking.

## Important provider boundaries
Play4u.org and HDPlay4u.net describe personal/non-commercial use and prohibit security circumvention; ToonPlay.in describes third-party embedded streams. No documented authorized partner API or rights to integrate their playback were established. Do not turn the existing project into a media proxy using undocumented or bypassed playback links. No new auto scraping, extraction, anti-bot bypass or live streaming was enabled. Authorized partner API documentation, actual provider credentials and rights are needed for any future connection. Official metadata also has terms: see METADATA-AUDIT.md and TMDB/AniList reference links. The requested Scrapling framework is used only to parse and audit the owner's local HTML; no stealth, bypass, external stream or audio download was used.

## Start and verify
```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm start
```
Set your own server-side TMDB credentials and approved Clerk/MongoDB/VAPID configuration as applicable. No credentials included. The build uses retained catalogue snapshots by default; opt in to `REFRESH_STATIC_METADATA=true` only with an authorized TMDB key. Never share secrets or use the old exposed default/API key; rotate it if it was yours.

- User accounts with legacy email collisions are not automatically linked; migration needs verified ownership. Production database and configured Clerk auth/push require real staged acceptance.
- QA: `npm test` is a local mocked metadata/security/SEO/PWA test suite. UI smoke: `TEST_BASE_URL=http://127.0.0.1:3139 CHROME_PATH=/path/to/chromium npm run test:ui` against a local running build. HTTP-only suite: `SEO_TEST_URL=http://127.0.0.1:3000 node --test scripts/seo-http-smoke.mjs scripts/local-http-security-smoke.mjs`. Scrapling parser-only audit: install `scrapling==0.4.4` in a QA virtualenv then `python scripts/scrapling-seo-audit.py --port 3000`.
- Production dependency npm audit reduced 54 reported advisories (including 7 critical) to 0 after compatible upgrades. Full dependency audit still reports 26 **development/tooling** issues (0 critical; 16 high, 9 moderate, 1 low). Do not forcibly downgrade Cheerio or upgrade major browser/build tooling just to hide warnings. Only active production runtime dependency audit shows zero. This is not a guarantee of security.
- No real service credentials, external media, provider payment, audio or push notification were used. No production deploy or ranking claim.

## Final acceptance and deployment status
- Production Next build: compiled and TypeScript accepted; all 92/92 static pages generated. Lint: 0 errors, 4 navigation warnings (full reload paths).
- Automated tests: 35/35 passed (16 metadata, 10 security, 6 SEO, 3 PWA).
- Actual production-mode loopback server: 6/6 HTTP smoke tests passed; Scrapling parsed 12 local pages for title/canonical/noindex.
- Browser global sweep: all checks passed including three exact-identity browse-to-details journeys, cross-namespace search (five viewport widths: 320, 390, 768, 1024, 1440), page shells, expected redirects, no uncaught JavaScript exceptions and no prohibited source requests. Metadata is synthetic fixture data, not a live provider availability check.
- All ten browser UI checkpoints passed after the final source build. Reduce-motion changes and AMOLED theme persist after reload. Same exact search title opens correct typed details; image-less titles now show fallback cards. Browser automation bypassed the service worker to isolate document navigation; separate PWA and HTTP checks cover the worker's policy.
- Local source commits exist on branch `fix/toonplayer-global-audit-2026-12-30`. An attempted push was rejected because GitHub credentials are not configured. No Vercel deployment was performed or verified. Main remains untouched. Secure repository and deployment authorization are required before publishing.
- Real video playback, auto-unmute, external source discovery and automatic switching are NOT verified or enabled: no authorized playback provider. Browser sound autoplay requires user activation. Live Clerk/Mongo/push, physical-device performance and SEO ranking require separate live acceptance.
