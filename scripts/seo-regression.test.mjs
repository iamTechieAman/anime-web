import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getSiteOrigin, canonicalUrl, publicMetadata, privateMetadata, makeSitemap, makeRobots, buildWebsiteSchema } from '../src/lib/seo/site.ts';

test('canonical origin ignores invalid, insecure, and preview values', () => {
  for (const value of [undefined, 'http://toonplayer.in', 'https://toonplayer.in', 'https://www.toonplayer.in/', 'https://www.toonplayer.in@evil.example', 'https://example.vercel.app/preview', 'http://localhost:3000']) {
    assert.equal(getSiteOrigin(value), 'https://www.toonplayer.in');
  }
  for (const path of ['//example.org','/browse?sort=popular','/browse#hi','/\\example.org']) assert.throws(() => canonicalUrl(path));
});

test('sitemap contains unique canonical public 200 routes only', () => {
  const urls = makeSitemap().map(entry => {
    assert.equal(entry.lastModified, undefined);
    return entry.url;
  });
  assert.equal(new Set(urls).size, urls.length);
  assert.deepEqual(urls.map(url => new URL(url).pathname), ['/', '/browse','/genres','/discover','/about','/contact','/privacy','/terms']);
  for (const url of urls) assert.equal(new URL(url).search, '');
});

test('robots allow rendering assets and noindex HTML without bot-specific exceptions', () => {
  const { rules, sitemap } = makeRobots();
  assert.deepEqual(rules, { userAgent:'*',allow:'/',disallow:['/api/', '/__clerk/'] });
  assert.equal(sitemap, 'https://www.toonplayer.in/sitemap.xml');
});

test('public metadata uses canonical URL and accurate brand without duplicate title suffix', () => {
  const metadata = publicMetadata('/genres');
  assert.equal(metadata.title, 'Browse Genres');
  assert.equal(metadata.openGraph.url, 'https://www.toonplayer.in/genres');
  assert.equal(metadata.alternates.canonical, metadata.openGraph.url);
  assert.equal(metadata.robots.index, true);
  assert.equal(metadata.twitter.title, 'Browse Genres | ToonPlayer');
});

test('private and playback route metadata explicitly suppresses indexing', () => {
  const metadata = privateMetadata('Settings','Manage settings.');
  assert.equal(metadata.robots.index,false);
  assert.equal(metadata.robots.googleBot.index,false);
  const routes = ['cartoon/[id]/page.tsx','watch/[type]/[id]/page.tsx','watch/anime/[id]/page.tsx','watch/[type]/page.tsx','search/page.tsx','login/layout.tsx','register/layout.tsx','profile/layout.tsx','favorites/layout.tsx','history/layout.tsx','watchlist/layout.tsx','settings/page.tsx','health/layout.tsx','sso-callback/layout.tsx','genre/[id]/layout.tsx','az-list/[letter]/layout.tsx'];
  for (const route of routes) {
    const source = readFileSync(new URL('../src/app/' + route,import.meta.url),'utf8');
    assert.match(source,/export const metadata = privateMetadata\(/,route);
    assert.doesNotMatch(source,/VideoObject|aggregateRating|application\/ld\+json/,route);
  }
});

test('homepage structured data asserts only truthful website identity', () => {
  const schema = buildWebsiteSchema();
  assert.equal(schema['@type'],'WebSite');
  assert.equal(schema.name,'ToonPlayer');
  assert.equal(schema.url,'https://www.toonplayer.in/');
  assert.doesNotMatch(JSON.stringify(schema), /WatchAction|VideoObject|aggregateRating|uploadDate|FAQPage|1080p|ad-free/i);
});
