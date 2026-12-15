import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { promote404 } from './generate-404.mjs';
import { buildSitemap, readSeoConfig, writeSitemap } from './generate-sitemap.mjs';
import { readGaMeasurementId, renderSiteConfigFile } from './generate-site-config.mjs';

const config = (indexable) =>
  `export const SEO_INDEXABLE = ${indexable};\nexport const SITE_BASE_URL = 'https://example.test/compare';\n`;
const competitors = JSON.stringify({ competitors: [{ slug: 'a' }, { slug: 'b-c' }] });

test('readSeoConfig reads the literals from seo.config.ts', () => {
  assert.deepEqual(readSeoConfig(config(false)), { indexable: false, baseUrl: 'https://example.test/compare' });
  assert.equal(readSeoConfig(config(true)).indexable, true);
  assert.throws(() => readSeoConfig('nothing'));
});

test('the real seo.config.ts is parseable', () => {
  const source = readFileSync(new URL('../src/app/seo/seo.config.ts', import.meta.url), 'utf8');
  assert.equal(typeof readSeoConfig(source).indexable, 'boolean');
});

test('no sitemap is written while the site is noindex', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'sitemap-'));
  writeFileSync(join(outDir, 'sitemap.xml'), 'old');
  const count = writeSitemap({
    outDir,
    seoConfigSource: config(false),
    competitorsJson: competitors,
    buildDate: '2025-01-01',
  });
  assert.equal(count, 0);
  assert.equal(existsSync(join(outDir, 'sitemap.xml')), false);
});

test('sitemap lists the overview and every slug when indexable, and robots.txt references it', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'sitemap-'));
  writeFileSync(join(outDir, 'robots.txt'), 'User-agent: *\nAllow: /\n');
  const count = writeSitemap({
    outDir,
    seoConfigSource: config(true),
    competitorsJson: competitors,
    buildDate: '2025-01-01',
  });
  assert.equal(count, 3);
  const xml = readFileSync(join(outDir, 'sitemap.xml'), 'utf8');
  assert.match(xml, /<loc>https:\/\/example\.test\/compare<\/loc>/);
  assert.match(xml, /<loc>https:\/\/example\.test\/compare\/b-c<\/loc>/);
  assert.match(
    readFileSync(join(outDir, 'robots.txt'), 'utf8'),
    /Sitemap: https:\/\/example\.test\/compare\/sitemap\.xml/,
  );
  assert.equal(buildSitemap('https://x.test', [], '2025-01-01').includes('<url>'), true);
});

test('promote404 moves 404/index.html to 404.html', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nf-'));
  mkdirSync(join(dir, '404'));
  writeFileSync(join(dir, '404/index.html'), '<html></html>');
  assert.equal(promote404(dir), true);
  assert.equal(existsSync(join(dir, '404.html')), true);
  assert.equal(existsSync(join(dir, '404')), false);
  assert.throws(() => promote404(mkdtempSync(join(tmpdir(), 'nf-'))));
});

test('only real GA4 ids are accepted, placeholders and empty values are not', () => {
  assert.equal(readGaMeasurementId({ GA_MEASUREMENT_ID: 'G-ABC123XYZ9' }), 'G-ABC123XYZ9');
  assert.equal(readGaMeasurementId({ GA_MEASUREMENT_ID: 'GA_MEASUREMENT_ID' }), '');
  assert.equal(readGaMeasurementId({ GA_MEASUREMENT_ID: "G-1'; alert(1)" }), '');
  assert.equal(readGaMeasurementId({}), '');
  assert.match(renderSiteConfigFile({ gaMeasurementId: '' }), /gaMeasurementId: ''/);
});

test('promote404 removes the index.csr.html fallback', () => {
  const dir = mkdtempSync(join(tmpdir(), 'csr-'));
  mkdirSync(join(dir, '404'));
  writeFileSync(join(dir, '404/index.html'), '<html></html>');
  writeFileSync(join(dir, 'index.csr.html'), '<html></html>');
  promote404(dir);
  assert.equal(existsSync(join(dir, 'index.csr.html')), false);
});
