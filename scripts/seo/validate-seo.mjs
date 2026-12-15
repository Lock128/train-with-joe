#!/usr/bin/env node
// Checks a built static site for SEO problems. Dependency-free; works for any directory of built HTML files.
//
// Usage:
//   node scripts/seo/validate-seo.mjs --dir <build dir> --origin <https://host[/base]> [--profile join|competitors|cards]
//        [--sitemap | --no-sitemap] [--route index.html=/leaderboard]
//
// Per page: title (<= 60 chars, unique), description (70-160 chars, unique), exactly one h1, exactly one absolute
// canonical on the origin that matches the file route, og:title/description/url/image, twitter:card, JSON-LD that
// parses, every <img> has an alt attribute.
// Per site: sitemap.xml and the built pages agree (both directions, noindex pages excluded), robots.txt names the
// sitemap, llms.txt exists.
//
// Also: robots.txt policy (search bots allowed, training crawlers blocked, "*" not disallowed) and no index.csr.html.
// Skipped: meta-refresh redirect pages, files without a <head>. 404.html only has to be noindex.
// Profiles set defaults for the three public apps:
//   join         sitemap required (default)
//   competitors  no sitemap, every page must be noindex (SEO_INDEXABLE is false), origin includes the /compare base
//   cards        client-rendered shell: index.html stands for /leaderboard, sitemap required
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 70;
export const DESCRIPTION_MAX = 160;

// Policy: search and answer bots may crawl, model training crawlers are blocked (see documentation/SEO.md).
export const ALLOWED_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'DuckAssistBot',
];
export const BLOCKED_BOTS = [
  'GPTBot',
  'CCBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'Bytespider',
  'Meta-ExternalAgent',
  'cohere-ai',
];

/** Maps lower-cased user agent to its rules, for example { 'gptbot': [{ type: 'disallow', path: '/' }] }. */
export function parseRobots(text) {
  const groups = new Map();
  let current = [];
  let inRules = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key === 'user-agent') {
      if (inRules) current = [];
      inRules = false;
      const name = m[2].trim().toLowerCase();
      if (!groups.has(name)) groups.set(name, []);
      current.push(name);
    } else if (key === 'allow' || key === 'disallow') {
      inRules = true;
      for (const name of current) groups.get(name).push({ type: key, path: m[2].trim() });
    }
  }
  return groups;
}

export function checkRobotsPolicy(text) {
  const errors = [];
  const groups = parseRobots(text);
  const blocksAll = (rules) => rules.some((r) => r.type === 'disallow' && r.path === '/');
  const star = groups.get('*');
  if (!star) errors.push('robots.txt has no "User-agent: *" group');
  else if (blocksAll(star)) errors.push('robots.txt disallows "*": crawlers could not see the robots meta tag');
  for (const bot of ALLOWED_BOTS) {
    const rules = groups.get(bot.toLowerCase());
    if (!rules) errors.push(`robots.txt has no group for search bot ${bot}`);
    else if (blocksAll(rules)) errors.push(`robots.txt disallows search bot ${bot}`);
  }
  for (const bot of BLOCKED_BOTS) {
    const rules = groups.get(bot.toLowerCase());
    if (!rules || !blocksAll(rules)) errors.push(`robots.txt must disallow training crawler ${bot}`);
  }
  return errors;
}

export const PROFILES = {
  join: { sitemap: true, requireNoindex: false, routes: {} },
  competitors: { sitemap: false, requireNoindex: true, routes: {} },
  cards: { sitemap: true, requireNoindex: false, routes: { 'index.html': '/leaderboard' } },
};

const decode = (v) =>
  v
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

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
  // Quoted values and the unquoted values produced by HTML minifiers (content=foo).
  for (const m of tag.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    result[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4]);
  }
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

/**
 * @param {string} distDir
 * @param {{ origin: string, sitemap?: boolean, requireNoindex?: boolean, routes?: Record<string, string> }} options
 */
export function validateSeo(distDir, options) {
  const origin = options.origin.replace(/\/$/, '');
  const sitemapRequired = options.sitemap ?? true;
  const requireNoindex = options.requireNoindex ?? false;
  const routes = options.routes ?? {};
  const basePath = new URL(origin).pathname.replace(/\/$/, '');

  const errors = [];
  const titles = new Map();
  const descriptions = new Map();
  const pages = new Map();
  const noindexPaths = new Set();
  const toPath = (url) => url.slice(origin.length).replace(/\/$/, '') || '/';

  for (const file of listHtml(distDir)) {
    const rel = relative(distDir, file).split(sep).join('/');
    const html = readFileSync(file, 'utf8');
    if (rel === 'index.csr.html') {
      errors.push('index.csr.html must not be deployed (an indexable copy of the shell, removed by generate-404.mjs)');
      continue;
    }
    if (metaTags(html).some((a) => a['http-equiv']?.toLowerCase() === 'refresh')) continue;
    if (rel === '404.html') {
      if (!/noindex/i.test(metaContent(html, 'name', 'robots') ?? '')) errors.push('404.html must be noindex');
      continue;
    }
    // Verification files and similar fragments without a head are not pages.
    if (!/<head[\s>]/i.test(html)) continue;
    const path = routes[rel] ?? pathForFile(distDir, file);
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
      if (descriptions.has(description)) {
        errors.push(`${where}: duplicate description with ${descriptions.get(description)}`);
      }
      descriptions.set(description, where);
    }

    const h1s = (html.match(/<h1[\s>]/gi) ?? []).length;
    if (h1s !== 1) errors.push(`${where}: expected 1 <h1>, found ${h1s}`);

    const canonicals = [...html.matchAll(/<link\b[^>]*>/gi)]
      .map((m) => attrs(m[0]))
      .filter((a) => a.rel === 'canonical')
      .map((a) => a.href);
    if (canonicals.length !== 1) errors.push(`${where}: expected 1 canonical, found ${canonicals.length}`);
    else {
      const expected = path === '/' ? (basePath ? origin : origin + '/') : origin + path;
      if (canonicals[0] !== expected) errors.push(`${where}: canonical ${canonicals[0]} does not match ${expected}`);
    }

    for (const prop of ['og:title', 'og:description', 'og:url', 'og:image']) {
      if (!metaContent(html, 'property', prop)) errors.push(`${where}: missing ${prop}`);
    }
    if (!metaContent(html, 'name', 'twitter:card')) errors.push(`${where}: missing twitter:card`);

    for (const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        JSON.parse(m[1]);
      } catch (e) {
        errors.push(`${where}: JSON-LD does not parse (${e.message})`);
      }
    }

    for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
      if (!('alt' in attrs(m[0]))) errors.push(`${where}: <img> without alt attribute: ${m[0].slice(0, 80)}`);
    }

    const noindex = /noindex/i.test(metaContent(html, 'name', 'robots') ?? '');
    if (noindex) noindexPaths.add(path);
    else if (requireNoindex) errors.push(`${where}: expected noindex for this site`);
  }

  const sitemapPath = resolve(distDir, 'sitemap.xml');
  if (!sitemapRequired) {
    if (existsSync(sitemapPath)) errors.push('sitemap.xml must not be published for this site');
  } else if (!existsSync(sitemapPath)) errors.push('sitemap.xml is missing');
  else {
    const urls = new Set();
    const queue = [sitemapPath];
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
      const path = toPath(url);
      if (!pages.has(path)) errors.push(`sitemap: ${url} has no built page`);
      if (noindexPaths.has(path)) errors.push(`sitemap: ${url} is noindex`);
    }
    const listed = new Set([...urls].filter((u) => u.startsWith(origin)).map(toPath));
    for (const path of pages.keys()) {
      if (!listed.has(path) && !noindexPaths.has(path)) errors.push(`page ${path} is not in the sitemap`);
    }
  }

  const robots = resolve(distDir, 'robots.txt');
  if (!existsSync(robots)) errors.push('robots.txt is missing');
  else {
    errors.push(...checkRobotsPolicy(readFileSync(robots, 'utf8')));
  }
  if (existsSync(robots) && sitemapRequired) {
    const sitemapLine = readFileSync(robots, 'utf8').match(/^Sitemap:\s*(\S+)/im)?.[1];
    if (!sitemapLine) errors.push('robots.txt has no Sitemap line');
    else if (!sitemapLine.startsWith(origin)) errors.push(`robots.txt Sitemap ${sitemapLine} is not on ${origin}`);
  }

  if (!existsSync(resolve(distDir, 'llms.txt'))) errors.push('llms.txt is missing');

  return { errors, pages: pages.size };
}

export function parseArgs(argv) {
  const opts = { routes: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dir') opts.dir = argv[++i];
    else if (a === '--origin') opts.origin = argv[++i];
    else if (a === '--profile') opts.profile = argv[++i];
    else if (a === '--sitemap') opts.sitemap = true;
    else if (a === '--no-sitemap') opts.sitemap = false;
    else if (a === '--route') {
      const [file, route] = (argv[++i] ?? '').split('=');
      if (file && route) opts.routes[file] = route;
    } else throw new Error(`Unknown argument: ${a}`);
  }
  if (opts.profile && !PROFILES[opts.profile]) throw new Error(`Unknown profile: ${opts.profile}`);
  return opts;
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    opts = {};
  }
  if (!opts.dir || !opts.origin) {
    console.error(
      'Usage: node scripts/seo/validate-seo.mjs --dir <build dir> --origin <origin> ' +
        '[--profile join|competitors|cards] [--sitemap|--no-sitemap] [--route file=/path]',
    );
    process.exit(2);
  }
  const profile = PROFILES[opts.profile ?? 'join'];
  const { errors, pages } = validateSeo(resolve(opts.dir), {
    origin: opts.origin,
    sitemap: opts.sitemap ?? profile.sitemap,
    requireNoindex: profile.requireNoindex,
    routes: { ...profile.routes, ...opts.routes },
  });
  if (errors.length) {
    console.error(`SEO validation failed (${errors.length} problems in ${pages} pages):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`SEO validation passed for ${pages} pages.`);
}
