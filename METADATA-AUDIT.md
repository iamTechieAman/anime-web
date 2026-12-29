# Metadata integration audit

## Implemented and verified
- Public metadata API routes use fixed official TMDB/AniList endpoints, not unofficial media extraction. TMDB requires a server-side `TMDB_API_KEY` or `TMDB_READ_ACCESS_TOKEN`; no built-in API secrets. AniList uses documented public POST/GraphQL metadata requests.
- Bounded 5-second request deadlines, 2 MiB response cap, no redirects, bounded in-memory 256-entry TTL cache / 64 concurrent cache loads, single-flight and bounded stale fallback. No bulk persistent AniList dataset.
- Search supports normalized multilingual titles and preserves provider-specific media identity. Exact IDs from different media namespaces are never conflated; no fabricated seasons/episode availability or language tracks.
- Live, partial, stale and exact snapshot responses are distinguished. All providers unavailable returns HTTP 503 rather than representing the failure as an empty successful result. Partial and stale/snapshot responses use no-store HTTP caching.
- Detail lookups do not retry a different media type at the same numeric ID. Anime detail uses exact numeric AniList identity. No playback URLs or downloads are returned. Keyword-based discovery now reports `method: keyword` rather than suggesting it has performed AI inference or scanned streaming databases.
- Alphabetical browsing is explicitly approximate since these documented APIs do not expose a complete A–Z cursor. A local fallback never claims an unrelated genre is a matching result.

## Required before live use
- The site owner must obtain and configure their own TMDB credential under the applicable licence and verify attribution. TMDB is free for noncommercial use with attribution; commercial uses require the appropriate licence: https://developer.themoviedb.org/docs/faq
- AniList public API terms prohibit bulk hoarding, backup/database replication and competing non-complementary services. Confirm project fit and commercial licence if required: https://docs.anilist.co/guide/terms-of-use
- The requested Play4u, HDPlay4u, ToonPlay integration has not been enabled. Existing public pages do not establish authorized API rights or a licensed metadata API contract. Request provider-approved API documentation and scope/rights, then add a server-side exact allowlist adapter with schema validation, limited rate and payload, explicit source attribution, and mock tests. Do not bypass controls, extract stream URLs or reproduce unauthorized media.
- API contract checks: https://docs.anilist.co/guide/graphql/queries/media ; https://docs.anilist.co/guide/graphql/pagination ; https://developer.themoviedb.org/docs/search-and-query-for-details ; https://developer.themoviedb.org/docs/append-to-response
- No live credentials or production provider requests were exercised during verification. Existing local TMDB snapshot data is labeled as cached/snapshot information. Its freshness and licence must be checked before production publication.

## Focused tests
From the repo root:
```sh
./node_modules/.bin/esbuild tests/metadata-audit.test.ts --bundle --platform=node --format=cjs --outfile=/tmp/toon-metadata-audit.cjs
node --test /tmp/toon-metadata-audit.cjs
```
11 tests passed against mocked provider responses, covering fixed hosts, coalescing, input validation, complete/partial failure, media identity, malformed upstream metadata, language normalization, stale fallback, bounded response sizes, discovery, and exact AniList details.
