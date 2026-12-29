// Run against a locally built test server; does not fetch third-party resources.
import test from 'node:test';
import assert from 'node:assert/strict';

const target = new URL(process.env.SEO_TEST_URL || 'http://127.0.0.1:3000');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname), 'Use a local QA server only');
const origin = 'https://www.toonplayer.in';

const request = async path => {
  const response = await fetch(new URL(path, target), { redirect: 'manual', headers: {'User-Agent':'Googlebot'} });
  return { response, body: await response.text() };
};

test('sitemap and robots are deterministic and canonical', async () => {
  const robots = await request('/robots.txt');
  assert.equal(robots.response.status,200);
  assert.match(robots.body,/Sitemap: https:\/\/www\.toonplayer\.in\/sitemap\.xml/);
  assert.doesNotMatch(robots.body,/Disallow: \/_next/);
  const sitemap = await request('/sitemap.xml');
  assert.equal(sitemap.response.status,200);
  assert.equal((sitemap.body.match(/<loc>/g) || []).length, 8);
  assert.doesNotMatch(sitemap.body,/\/watch\/|\/cartoon\/|\/search|<lastmod>/i);
});

test('public routes are accessible with separate canonical and title', async () => {
  for (const path of ['/', '/browse','/genres','/discover','/about','/contact','/privacy','/terms']) {
    const {response, body} = await request(path);
    assert.equal(response.status,200,path);
    const canonical=body.match(/rel="canonical" href="([^"]+)"/);
    assert.ok(canonical && new URL(canonical[1]).href===new URL(path,origin).href,path);
    assert.doesNotMatch(body,/<meta name="robots" content="[^"]*noindex/,path);
    assert.doesNotMatch(body,/<title>[^<]*ToonPlayer[^<]*ToonPlayer<\/title>/,path);
  }
});

test('search and playback-detail HTML are explicitly noindexed', async () => {
  for (const path of ['/search','/watch/movie/test-id','/watch/anime/test-id','/cartoon/test-id']) {
    const {response, body} = await request(path);
    assert.equal(response.status,200,path);
    assert.match(body,/<meta name="robots" content="[^"]*noindex/,path);
    assert.doesNotMatch(body,/"@type":"VideoObject"|"aggregateRating"/,path);
  }
});
