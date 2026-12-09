#!/usr/bin/env node
// Postbuild step: writes sitemap.xml next to the build output. Only the leaderboard is listed.
// User profile cards (/:userId) and tag leaderboards are dynamic and noindex, so they are left out.
// The host comes from SITE_URL in src/app/seo/seo.config.ts.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const SITEMAP_PATHS = ['/leaderboard'];

export function readSiteUrl(source) {
  const match = /export const SITE_URL\s*=\s*'([^']+)'\s*;/.exec(source);
  if (!match) throw new Error('Could not read SITE_URL from seo.config.ts');
  return match[1].replace(/\/+$/, '');
}

function escapeXml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildSitemap(siteUrl, paths, buildDate) {
  const urls = paths.map((path) =>
    [
      '  <url>',
      `    <loc>${escapeXml(siteUrl + path)}</loc>`,
      `    <lastmod>${buildDate}</lastmod>`,
      '    <changefreq>daily</changefreq>',
      '    <priority>0.8</priority>',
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

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const outDir = resolve(root, 'dist/browser');
  if (!existsSync(outDir)) {
    console.error(`Build output not found: ${outDir}. Run the build first.`);
    process.exit(1);
  }
  const siteUrl = readSiteUrl(readFileSync(resolve(root, 'src/app/seo/seo.config.ts'), 'utf8'));
  writeFileSync(
    resolve(outDir, 'sitemap.xml'),
    buildSitemap(siteUrl, SITEMAP_PATHS, new Date().toISOString().slice(0, 10)),
  );
  console.log(`sitemap.xml: ${SITEMAP_PATHS.length} URL`);
}
