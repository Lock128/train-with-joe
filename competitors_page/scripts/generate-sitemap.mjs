#!/usr/bin/env node
// Postbuild step. When SEO_INDEXABLE is true in src/app/seo/seo.config.ts, writes
// dist/competitor-comparison/browser/sitemap.xml (overview plus one URL per competitor slug from
// src/assets/config/competitors.json) and appends a Sitemap line to robots.txt.
// When it is false (current default) no sitemap is written, because every page is noindex.
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Reads SEO_INDEXABLE and SITE_BASE_URL literals from seo.config.ts. */
export function readSeoConfig(source) {
  const indexable = /export const SEO_INDEXABLE\s*=\s*(true|false)\s*;/.exec(source);
  const baseUrl = /export const SITE_BASE_URL\s*=\s*'([^']+)'\s*;/.exec(source);
  if (!indexable || !baseUrl) throw new Error('Could not read SEO_INDEXABLE and SITE_BASE_URL from seo.config.ts');
  return { indexable: indexable[1] === 'true', baseUrl: baseUrl[1].replace(/\/+$/, '') };
}

function escapeXml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildSitemap(baseUrl, slugs, buildDate) {
  const entries = [
    { loc: baseUrl, priority: '1.0' },
    ...slugs.map((slug) => ({ loc: `${baseUrl}/${slug}`, priority: '0.7' })),
  ];
  const urls = entries.map((entry) =>
    [
      '  <url>',
      `    <loc>${escapeXml(entry.loc)}</loc>`,
      `    <lastmod>${buildDate}</lastmod>`,
      '    <changefreq>monthly</changefreq>',
      `    <priority>${entry.priority}</priority>`,
      '  </url>',
    ].join('\n'),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function readSlugs(json) {
  return JSON.parse(json).competitors.map((competitor) => competitor.slug);
}

/** Returns the number of URLs written, or 0 when indexing is disabled (any old sitemap is removed). */
export function writeSitemap({ outDir, seoConfigSource, competitorsJson, buildDate }) {
  const { indexable, baseUrl } = readSeoConfig(seoConfigSource);
  const sitemapPath = resolve(outDir, 'sitemap.xml');
  if (!indexable) {
    rmSync(sitemapPath, { force: true });
    return 0;
  }
  const slugs = readSlugs(competitorsJson);
  writeFileSync(sitemapPath, buildSitemap(baseUrl, slugs, buildDate));
  const robotsPath = resolve(outDir, 'robots.txt');
  if (existsSync(robotsPath)) appendFileSync(robotsPath, `\nSitemap: ${baseUrl}/sitemap.xml\n`);
  return slugs.length + 1;
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const outDir = resolve(root, 'dist/competitor-comparison/browser');
  if (!existsSync(outDir)) {
    console.error(`Build output not found: ${outDir}. Run the build first.`);
    process.exit(1);
  }
  const count = writeSitemap({
    outDir,
    seoConfigSource: readFileSync(resolve(root, 'src/app/seo/seo.config.ts'), 'utf8'),
    competitorsJson: readFileSync(resolve(root, 'src/assets/config/competitors.json'), 'utf8'),
    buildDate: new Date().toISOString().slice(0, 10),
  });
  console.log(count ? `sitemap.xml: ${count} URLs` : 'sitemap.xml skipped (SEO_INDEXABLE is false)');
}
