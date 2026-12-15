#!/usr/bin/env node
// Writes dist/train-with-joe-join/browser/sitemap.xml from src/app/seo/routes.seo.json (postbuild).
// Only routes with "indexable": true are listed. lastmod is the git last-commit date of the
// route's source files, or the build date when git history is not available.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function loadSeoConfig(path = resolve(root, 'src/app/seo/routes.seo.json')) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function escapeXml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function absoluteUrl(siteUrl, path) {
  const clean = path === '/' ? '/' : path.replace(/\/+$/, '');
  return `${siteUrl.replace(/\/+$/, '')}${clean}`;
}

/** Most recent git commit date (YYYY-MM-DD) of the given files, or undefined. */
export function gitLastModified(files, cwd = root) {
  if (!files?.length) return undefined;
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : undefined;
  } catch {
    return undefined;
  }
}

/**
 * @param {object} config parsed routes.seo.json
 * @param {(route: object) => string | undefined} lastmodFor date per route; undefined falls back to buildDate
 * @param {string} buildDate YYYY-MM-DD
 */
export function buildSitemap(config, lastmodFor, buildDate) {
  const urls = config.routes
    .filter((route) => route.indexable === true && !route.notFound)
    .map((route) => {
      const lines = [
        '  <url>',
        `    <loc>${escapeXml(absoluteUrl(config.siteUrl, route.path))}</loc>`,
        `    <lastmod>${lastmodFor(route) ?? buildDate}</lastmod>`,
      ];
      if (route.changefreq) lines.push(`    <changefreq>${route.changefreq}</changefreq>`);
      if (typeof route.priority === 'number') lines.push(`    <priority>${route.priority.toFixed(1)}</priority>`);
      lines.push('  </url>');
      return lines.join('\n');
    });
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
  const outDir = resolve(root, 'dist/train-with-joe-join/browser');
  if (!existsSync(outDir)) {
    console.error(`Build output not found: ${outDir}. Run the build first.`);
    process.exit(1);
  }
  const config = loadSeoConfig();
  const buildDate = new Date().toISOString().slice(0, 10);
  const xml = buildSitemap(config, (route) => gitLastModified(route.sources), buildDate);
  writeFileSync(resolve(outDir, 'sitemap.xml'), xml);
  console.log(`sitemap.xml: ${config.routes.filter((r) => r.indexable && !r.notFound).length} URLs`);
}
