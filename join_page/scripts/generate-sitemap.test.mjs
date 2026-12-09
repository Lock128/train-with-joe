import assert from 'node:assert/strict';
import { test } from 'node:test';
import { absoluteUrl, buildSitemap, loadSeoConfig } from './generate-sitemap.mjs';

const config = loadSeoConfig();

test('lists only indexable routes with absolute apex URLs', () => {
  const xml = buildSitemap(config, () => undefined, '2026-01-02');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, [
    'https://trainwithjoe.app/',
    'https://trainwithjoe.app/privacy',
    'https://trainwithjoe.app/terms',
    'https://trainwithjoe.app/impressum',
  ]);
  assert.ok(!xml.includes('delete-data'));
  assert.ok(!xml.includes('404'));
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
});

test('uses the per-route lastmod and falls back to the build date', () => {
  const xml = buildSitemap(config, (route) => (route.path === '/privacy' ? '2025-05-06' : undefined), '2026-01-02');
  assert.match(xml, /<loc>https:\/\/trainwithjoe\.app\/privacy<\/loc>\n {4}<lastmod>2025-05-06<\/lastmod>/);
  assert.match(xml, /<loc>https:\/\/trainwithjoe\.app\/<\/loc>\n {4}<lastmod>2026-01-02<\/lastmod>/);
});

test('absoluteUrl never adds trailing-slash variants', () => {
  assert.equal(absoluteUrl('https://trainwithjoe.app/', '/'), 'https://trainwithjoe.app/');
  assert.equal(absoluteUrl('https://trainwithjoe.app', '/terms/'), 'https://trainwithjoe.app/terms');
});

test('route SEO config has unique titles <= 60 chars and descriptions of 140-160 chars', () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const route of config.routes) {
    assert.ok(route.title.length <= 60, `${route.path} title is ${route.title.length} chars`);
    assert.ok(
      route.description.length >= 140 && route.description.length <= 160,
      `${route.path} description is ${route.description.length} chars`,
    );
    assert.ok(!/\u2014/.test(route.title + route.description), `${route.path} contains an em dash`);
    titles.add(route.title);
    descriptions.add(route.description);
  }
  assert.equal(titles.size, config.routes.length);
  assert.equal(descriptions.size, config.routes.length);
});
