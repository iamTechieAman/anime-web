/**
 * ToonPlayer — Unified Catalog & Identifier Normalization Engine
 *
 * Enforces architectural invariants across Movies, TV Series, and Anime:
 * 1. Unified Content Interface: All media types share a single canonical shape.
 * 2. Scoped Identifiers: Numeric IDs are NEVER matched across different media types or namespaces.
 *    (e.g., AniList anime ID 113415 will NEVER match TMDB movie ID 113415).
 * 3. Authority-First Title Resolution: Authoritative titles from TMDB, AniList, or 2Embed
 *    are prioritized over raw scraper strings or numeric identifiers.
 * 4. Sub/Dub Variant Merging: Strips variant tags like "(Dub)", "[Sub]", "(TV)" for deduplication
 *    while preserving availability flags (hasSub, hasDub).
 * 5. Multi-Provider Reconciliation: When multiple providers yield the same title, merges
 *    sources without creating duplicate catalog records or overwriting richer metadata.
 * 6. Ambiguity Guard: When external IDs cannot be verified, uses cautious title+year matching.
 *    If confidence is low, refuses to match to avoid opening the wrong title.
 */

export type CatalogMediaType = 'movie' | 'tv' | 'anime';

export interface UnifiedCatalogItem {
    id: string; // Route ID: "550", "1399", "113415"
    canonicalId: string; // Globally unique namespaced ID: "movie:tmdb:550", "anime:al:113415"
    type: CatalogMediaType;
    title: string;
    altTitles?: string[];
    overview?: string;
    image?: string | null;
    backdrop?: string | null;
    year?: string | number | null;
    rating?: string | number | null;
    format?: string;
    href: string;
    provider: string; // 'tmdb' | 'twoembed' | 'anilist' | 'hianime' | 'allanime'
    provider_id?: string;
    tmdb_id?: number | null;
    imdb_id?: string | null;
    anilist_id?: number | null;
    mal_id?: number | null;
    hasSub?: boolean;
    hasDub?: boolean;
    popularity?: number;
    genres?: string[];
    genre_ids?: number[];
}

/**
 * Strips Sub/Dub/Language variant tags from titles for canonical deduplication.
 * E.g.: "Jujutsu Kaisen (Dub)" -> "Jujutsu Kaisen"
 *       "Bleach: Thousand-Year Blood War [Sub]" -> "Bleach: Thousand-Year Blood War"
 */
export function cleanBaseTitle(title: string): string {
    if (!title) return '';
    return title
        .replace(/\s*[\(\[]\s*(?:sub|dub|raw|tv|uncensored|dual audio|english dub|hindi dub)\s*[\)\]]/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Normalizes title for fuzzy comparison (lowercase, alphanumeric only).
 */
export function normalizeSearchKey(title: string): string {
    return cleanBaseTitle(title)
        .normalize('NFKC').toLowerCase()
        .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Detects whether a title indicates Sub or Dub variant.
 */
export function detectLanguageVariant(title: string): { isSub: boolean; isDub: boolean } {
    const lower = (title || '').toLowerCase();
    const isDub = /\b(dub|english dub|hindi dub|dual audio)\b/i.test(lower);
    const isSub = /\b(sub|raw)\b/i.test(lower) || !isDub; // default to sub if not explicitly dub
    return { isSub, isDub };
}

/**
 * Generates the canonical watch URL for any catalog item.
 */
export function buildCanonicalHref(
    type: CatalogMediaType,
    id: string | number,
    options?: { season?: number; episode?: number | string; provider?: string }
): string {
    const cleanId = String(id).replace(/^(tmdb|twoembed|al|mal):[a-z]+:/i, '');

    if (type === 'movie') {
        return `/watch/movie/${encodeURIComponent(cleanId)}`;
    }

    if (type === 'tv') {
        const s = options?.season || 1;
        const e = options?.episode || 1;
        return `/watch/tv/${encodeURIComponent(cleanId)}?s=${s}&e=${e}`;
    }

    // Anime
    const ep = options?.episode || 1;
    const providerParam = options?.provider ? `&provider=${encodeURIComponent(options.provider)}` : '';
    return `/watch/anime/${encodeURIComponent(cleanId)}?ep=${encodeURIComponent(String(ep))}${providerParam}`;
}

/**
 * Verifies whether two items can be matched with high confidence.
 * Returns true only if verified external identifiers match or cautious title+year matches.
 */
export function isConfidentMatch(a: UnifiedCatalogItem, b: UnifiedCatalogItem): boolean {
    // RULE 1: Never match items of different media types
    if (a.type !== b.type) return false;

    // A disagreement in any shared authoritative namespace is a collision,
    // not a fuzzy duplicate (same-name remakes and series are common).
    const idFields = ['tmdb_id','imdb_id','anilist_id','mal_id'] as const;
    let verified = false;
    for (const field of idFields) {
        if (a[field] == null || b[field] == null) continue;
        if (String(a[field]).toLowerCase() !== String(b[field]).toLowerCase()) return false;
        verified = true;
    }
    if (verified || a.canonicalId === b.canonicalId) return true;
    if (a.provider === b.provider) return false;
    const keyA = normalizeSearchKey(a.title), keyB = normalizeSearchKey(b.title);
    if (!keyA || keyA !== keyB || !a.year || !b.year) return false;
    // Without comparable IDs, same title/year from distinct providers can
    // still be ambiguous; also require an exact, nonempty format.
    return String(a.year).slice(0,4) === String(b.year).slice(0,4)
        && Boolean(a.format) && a.format === b.format;

}

/**
 * Merges two matching records, preserving richer metadata and aggregating language variants.
 */
export function mergeCatalogItems(primary: UnifiedCatalogItem, incoming: UnifiedCatalogItem): UnifiedCatalogItem {

    // Prefer authoritative title (avoid raw numeric strings or scraper tags)
    let bestTitle = primary.title;
    if (/^\d+$/.test(bestTitle) && !/^\d+$/.test(incoming.title)) {
        bestTitle = cleanBaseTitle(incoming.title);
    } else {
        bestTitle = cleanBaseTitle(primary.title);
    }

    // Combine alternate titles without duplicates
    const combinedAlt = Array.from(new Set([
        ...(primary.altTitles || []),
        ...(incoming.altTitles || []),
        incoming.title,
    ])).filter(t => Boolean(t) && t !== bestTitle);

    return {
        ...primary,
        title: bestTitle,
        altTitles: combinedAlt,
        overview: primary.overview || incoming.overview || '',
        image: primary.image || incoming.image || null,
        backdrop: primary.backdrop || incoming.backdrop || null,
        year: primary.year || incoming.year || null,
        rating: primary.rating || incoming.rating || null,
        tmdb_id: primary.tmdb_id || incoming.tmdb_id || null,
        imdb_id: primary.imdb_id || incoming.imdb_id || null,
        anilist_id: primary.anilist_id || incoming.anilist_id || null,
        mal_id: primary.mal_id || incoming.mal_id || null,
        hasSub: primary.hasSub || incoming.hasSub || false,
        hasDub: primary.hasDub || incoming.hasDub || false,
    };
}

/**
 * Deduplicates an array of catalog items using scoped identifier mapping and cautious title matching.
 */
export function deduplicateCatalogItems(items: UnifiedCatalogItem[]): UnifiedCatalogItem[] {
    const result: UnifiedCatalogItem[] = [];

    for (const item of items) {
        if (!item || !item.title) continue;

        const normalizedItem: UnifiedCatalogItem = {
            ...item,
            title: cleanBaseTitle(item.title),
            hasSub: item.hasSub ?? false,
            hasDub: item.hasDub ?? false,
        };

        // Find existing match
        const matchIndex = result.findIndex(existing => isConfidentMatch(existing, normalizedItem));

        if (matchIndex >= 0) {
            result[matchIndex] = mergeCatalogItems(result[matchIndex], normalizedItem);
        } else {
            result.push(normalizedItem);
        }
    }

    return result;
}
