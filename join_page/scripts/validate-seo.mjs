#!/usr/bin/env node
// Checks a built static site for SEO problems. Dependency-free; works for any output directory of HTML files.
//   - title <= 60 chars, description 70-165 chars, exactly one <h1>
//   - canonical on the expected origin and matching the file path, og:title/description/url/image
//   - noindex pages stay out of the sitemap, unique titles and descriptions
//   - sitemap.xml URLs map to built pages (both directions), robots.txt has a Sitemap line
//   - 404.html is noindex
// Skipped: meta-refresh redirect pages, index.csr.html, 404.html (except the noindex check).
//
// Usage: node scripts/validate-seo.mjs <distDir> <origin>
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 70;
export const DESCRIPTION_MAX = 165;

const decode = (v) => v.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function listHtml(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = resolve(dir, name);
    if (statSync(full).isDirectory()) out.push(...listHtml(full));
    else if (name.endsWith('.html')) out.push(full);
  }
  return out;
}

function attrs(tag) {
  const result = {};
  for (const m of tag.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) result[m[1].toLowerCase()] = decode(m[2] ?? m[3]);
  return result;
}

function metaTags(html) {
  return [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]));
}

function metaContent(html, key, value) {
  return metaTags(html).find((a) => a[key] === value)?.content;
}

export function pathForFile(distDir, file) {
  let p = '/' + relative(distDir, file).split(sep).join('/');
  p = p.replace(/\/index\.html$/, '').replace(/\.html$/, '');
  return p === '' ? '/' : p;
}

export function validateSeo(distDir, origin) {
  const errors = [];
  const titles = new Map();
  const descriptions = new Map();
  const pages = new Map();
  const noindexPaths = new Set();

  for (const file of listHtml(distDir)) {
    const rel = relative(distDir, file).split(sep).join('/');
    const html = readFileSync(file, 'utf8');
    if (rel === 'index.csr.html') continue;
    if (/<meta[^>]+http-equiv=["']refresh["']/i.test(html)) continue;
    if (rel === '404.html') {
      if (!/noindex/i.test(metaContent(html, 'name', 'robots') ?? '')) errors.push('404.html must be noindex');
      continue;
    }
    // Verification files and similar fragments without a head are not pages.
    if (!/<head[\s>]/i.test(html)) continue;
    const path = pathForFile(distDir, file);
    const where = rel;
    pages.set(path, file);

    const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim());
    if (!title) errors.push(`${where}: missing <title>`);
    else {
      if (title.length > TITLE_MAX) errors.push(`${where}: title is ${title.length} chars (max ${TITLE_MAX})`);
      if (titles.has(title)) errors.push(`${where}: duplicate title with ${titles.get(title)}`);
      titles.set(title, where);
    }

    const description = metaContent(html, 'name', 'description') ?? '';
    if (description.length < DESCRIPTION_MIN || description.length > DESCRIPTION_MAX) {
      errors.push(`${where}: description is ${description.length} chars (${DESCRIPTION_MIN}-${DESCRIPTION_MAX})`);
    }
    if (description) {
      if (descriptions.has(description)) errors.push(`${where}: duplicate description with ${descriptions.get(description)}`);
      descriptions.set(description, where);
    }

    const h1s = (html.match(/<h1[\s>]/gi) ?? []).length;
    if (h1s !== 1) errors.push(`${where}: expected 1 <h1>, found ${h1s}`);

    const canonicals = [...html.matchAll(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi)].map((m) => attrs(m[0]).href);
    if (canonicals.length !== 1) errors.push(`${where}: expected 1 canonical, found ${canonicals.length}`);
    else {
      const expected = origin + (path === '/' ? '/' : path);
      if (canonicals[0] !== expected) errors.push(`${where}: canonical ${canonicals[0]} does not match ${expected}`);
    }

    for (const prop of ['og:title', 'og:description', 'og:url', 'og:image']) {
      if (!metaContent(html, 'property', prop)) errors.push(`${where}: missing ${prop}`);
    }
    if (/noindex/i.test(metaContent(html, 'name', 'robots') ?? '')) noindexPaths.add(path);
  }

  const sitemapPath = resolve(distDir, 'sitemap.xml');
  const sitemapIndex = resolve(distDir, 'sitemap-index.xml');
  const sitemapFiles = [sitemapPath, sitemapIndex].filter(existsSync);
  if (sitemapFiles.length === 0) errors.push('sitemap.xml is missing');
  else {
    const urls = new Set();
    const queue = [...sitemapFiles];
    const seen = new Set();
    while (queue.length) {
      const f = queue.pop();
      if (seen.has(f)) continue;
      seen.add(f);
      const xml = readFileSync(f, 'utf8');
      for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        const loc = decode(m[1].trim());
        if (loc.endsWith('.xml')) {
          const local = resolve(distDir, loc.replace(origin, '').replace(/^\//, ''));
          if (existsSync(local)) queue.push(local);
        } else urls.add(loc);
      }
    }
    for (const url of urls) {
      if (!url.startsWith(origin)) {
        errors.push(`sitemap: ${url} is not on ${origin}`);
        continue;
      }
      const path = url.slice(origin.length).replace(/(.)\/$/, '$1') || '/';
      if (!pages.has(path)) errors.push(`sitemap: ${url} has no built page`);
      if (noindexPaths.has(path)) errors.push(`sitemap: ${url} is noindex`);
    }
    const listed = new Set([...urls].map((u) => u.slice(origin.length).replace(/(.)\/$/, '$1') || '/'));
    for (const path of pages.keys()) if (!listed.has(path) && !noindexPaths.has(path)) errors.push(`page ${path} is not in the sitemap`);
  }

  const robots = resolve(distDir, 'robots.txt');
  if (!existsSync(robots)) errors.push('robots.txt is missing');
  else if (!/^Sitemap:\s*\S+/im.test(readFileSync(robots, 'utf8'))) errors.push('robots.txt has no Sitemap line');

  return { errors, pages: pages.size };
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const [dist, origin] = process.argv.slice(2);
  if (!dist || !origin) {
    console.error('Usage: node scripts/validate-seo.mjs <distDir> <origin>');
    process.exit(2);
  }
  const { errors, pages } = validateSeo(resolve(dist), origin.replace(/\/$/, ''));
  if (errors.length) {
    console.error(`SEO validation failed (${errors.length} problems in ${pages} pages):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`SEO validation passed for ${pages} pages.`);
}
