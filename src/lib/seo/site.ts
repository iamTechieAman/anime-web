import type { Metadata, MetadataRoute } from 'next/dist/types';

// The verified public brand domain is also the fallback in previews.
const DEFAULT_ORIGIN = 'https://www.toonplayer.in';
export const SITE_NAME = 'ToonPlayer';
export const SITE_DESCRIPTION = 'Discover information about anime, movies and television series, browse genres, and organize your personal list.';

export function getSiteOrigin(configured = process.env.NEXT_PUBLIC_SITE_URL): string {
  if (!configured) return DEFAULT_ORIGIN;
  try {
    const url = new URL(configured);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        url.pathname !== '/' || url.search || url.hash) return DEFAULT_ORIGIN;
    const host = url.hostname.toLowerCase();
    if (host === 'toonplayer.in' || host === 'www.toonplayer.in') return DEFAULT_ORIGIN;
    // Preview, loopback and internal deployment addresses must never become canonical.
    return DEFAULT_ORIGIN;
  } catch {
    return DEFAULT_ORIGIN;
  }
}

export function canonicalUrl(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//') || /[?#\\]/.test(path)) {
    throw new Error('Canonical path must be an absolute site path without query or fragment');
  }
  return new URL(path, getSiteOrigin()).toString();
}

const PUBLIC_PAGES = {
  '/': { title: 'Anime, Movies & TV Discovery', description: SITE_DESCRIPTION },
  '/browse': { title: 'Browse Titles', description: 'Explore title information and browse anime, movie and television metadata by category.' },
  '/genres': { title: 'Browse Genres', description: 'Explore genres including action, comedy, romance and animation.' },
  '/discover': { title: 'Title Discovery', description: 'Explore recommendations for movies, television and anime by mood or interests.' },
  '/about': { title: 'About', description: 'Learn about ToonPlayer and its technology.' },
  '/contact': { title: 'Contact & Support', description: 'Contact the ToonPlayer team for assistance, bug reports and copyright inquiries.' },
  '/privacy': { title: 'Privacy Policy', description: 'Learn how ToonPlayer handles privacy and personal data.' },
  '/terms': { title: 'Terms of Service', description: 'Read ToonPlayer’s terms of service and usage guidelines.' },
} as const;

export type PublicPath = keyof typeof PUBLIC_PAGES;

export function publicMetadata(path: PublicPath): Metadata {
  const { title, description } = PUBLIC_PAGES[path];
  const brandTitle = `${title} | ${SITE_NAME}`;
  return {
    title: path === '/' ? { absolute: brandTitle } : title,
    description,
    alternates: { canonical: canonicalUrl(path) },
    openGraph: {
      title: brandTitle, description, url: canonicalUrl(path),
      siteName: SITE_NAME, type: 'website', locale: 'en_US',
      images: [{ url: canonicalUrl('/icon-512x512.png'), width: 512, height: 512, alt: 'ToonPlayer' }],
    },
    twitter: {
      card: 'summary_large_image', title: brandTitle, description,
      images: [canonicalUrl('/icon-512x512.png')],
    },
    robots: { index: true, follow: true },
  };
}

export function privateMetadata(title: string, description: string): Metadata {
  return {
    title, description,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  };
}

export function makeSitemap(): MetadataRoute.Sitemap {
  // No fabricated freshness or playback links; variants canonicalize to their parent page.
  return Object.keys(PUBLIC_PAGES).map(path => ({ url: canonicalUrl(path) }));
}

export function makeRobots(): MetadataRoute.Robots {
  return {
    // Crawlers need JS/CSS to render; allow noindex HTML routes to be read and excluded.
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/__clerk/'] },
    sitemap: canonicalUrl('/sitemap.xml'),
  };
}

export function buildWebsiteSchema() {
  const url = canonicalUrl('/');
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${url}#website`,
    url,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    inLanguage: 'en',
  };
}
