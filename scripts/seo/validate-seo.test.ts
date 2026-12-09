import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
// @ts-expect-error plain ESM script without type declarations
import { ALLOWED_BOTS, BLOCKED_BOTS, checkRobotsPolicy, parseArgs, validateSeo } from './validate-seo.mjs';

const ORIGIN = 'https://example.test';
const DESC = 'A description that is long enough to satisfy the seventy character minimum for the check. ';

function page(route: string, overrides: Record<string, string> = {}): string {
  const canonical = route === '/' ? `${ORIGIN}/` : `${ORIGIN}${route}`;
  const parts: Record<string, string> = {
    title: `<title>Page ${route}</title>`,
    description: `<meta name="description" content="${DESC}${route}">`,
    canonical: `<link rel="canonical" href="${canonical}">`,
    robots: '<meta name="robots" content="index, follow">',
    og: ['title', 'description', 'url', 'image'].map((p) => `<meta property="og:${p}" content="x">`).join(''),
    twitter: '<meta name="twitter:card" content="summary">',
    jsonld: '<script type="application/ld+json">{"@type":"Thing"}</script>',
    body: '<h1>Heading</h1><img src="a.png" alt="a">',
    ...overrides,
  };
  const { body, ...head } = parts;
  return `<!DOCTYPE html><html><head>${Object.values(head).join('')}</head><body>${body}</body></html>`;
}

const dirs: string[] = [];

function site(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'seo-'));
  dirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    const full = join(dir, name);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return dir;
}

const POLICY_ROBOTS =
  'User-agent: *\nAllow: /\n\n' +
  ALLOWED_BOTS.map((b) => `User-agent: ${b}\nAllow: /\n`).join('\n') +
  '\n' +
  BLOCKED_BOTS.map((b) => `User-agent: ${b}\nDisallow: /\n`).join('\n');

const sitemap = (...paths: string[]) =>
  `<urlset>${paths.map((p) => `<url><loc>${ORIGIN}${p}</loc></url>`).join('')}</urlset>`;

function goodSite(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'index.html': page('/'),
    'privacy/index.html': page('/privacy'),
    '404.html': page('/404', { robots: '<meta name="robots" content="noindex, follow">' }),
    'sitemap.xml': sitemap('/', '/privacy'),
    'robots.txt': `${POLICY_ROBOTS}\nSitemap: ${ORIGIN}/sitemap.xml\n`,
    'llms.txt': '# Site',
    ...extra,
  };
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('validateSeo', () => {
  it('passes a correct site', () => {
    const { errors, pages } = validateSeo(site(goodSite()), { origin: ORIGIN });
    expect(errors).toEqual([]);
    expect(pages).toBe(2);
  });

  it('handles unquoted attributes from minified HTML', () => {
    const files = goodSite({
      'privacy/index.html': page('/privacy', { robots: '<meta name=robots content=index>' }),
    });
    expect(validateSeo(site(files), { origin: ORIGIN }).errors).toEqual([]);
  });

  it.each([
    ['missing title', { title: '' }, 'missing <title>'],
    ['long title', { title: `<title>${'x'.repeat(61)}</title>` }, 'title is 61 chars'],
    ['missing description', { description: '' }, 'description is 0 chars'],
    ['short description', { description: '<meta name="description" content="short">' }, 'description is 5 chars'],
    ['missing canonical', { canonical: '' }, 'expected 1 canonical, found 0'],
    ['wrong canonical', { canonical: '<link rel="canonical" href="https://other.test/privacy">' }, 'does not match'],
    ['no h1', { body: '<p>text</p>' }, 'expected 1 <h1>, found 0'],
    ['two h1', { body: '<h1>a</h1><h1>b</h1>' }, 'expected 1 <h1>, found 2'],
    ['missing og:image', { og: '<meta property="og:title" content="x">' }, 'missing og:description'],
    ['missing twitter:card', { twitter: '' }, 'missing twitter:card'],
    ['broken JSON-LD', { jsonld: '<script type="application/ld+json">{oops</script>' }, 'JSON-LD does not parse'],
    ['image without alt', { body: '<h1>a</h1><img src="a.png">' }, 'without alt'],
  ])('fails on %s', (_name, override, message) => {
    const files = goodSite({ 'privacy/index.html': page('/privacy', override) });
    const { errors } = validateSeo(site(files), { origin: ORIGIN });
    expect(errors.join('\n')).toContain(message);
  });

  it('fails on duplicate titles and descriptions', () => {
    const files = goodSite({
      'privacy/index.html': page('/privacy', {
        title: '<title>Page /</title>',
        description: `<meta name="description" content="${DESC}/">`,
      }),
    });
    const text = validateSeo(site(files), { origin: ORIGIN }).errors.join('\n');
    expect(text).toContain('duplicate title');
    expect(text).toContain('duplicate description');
  });

  it('fails when a noindex page is in the sitemap and when an indexable page is missing', () => {
    const files = goodSite({
      'privacy/index.html': page('/privacy', { robots: '<meta name="robots" content="noindex, follow">' }),
    });
    expect(validateSeo(site(files), { origin: ORIGIN }).errors.join('\n')).toContain('is noindex');

    const missing = goodSite({ 'sitemap.xml': sitemap('/') });
    expect(validateSeo(site(missing), { origin: ORIGIN }).errors.join('\n')).toContain(
      '/privacy is not in the sitemap',
    );
  });

  it('fails when a sitemap URL has no page', () => {
    const files = goodSite({ 'sitemap.xml': sitemap('/', '/privacy', '/gone') });
    expect(validateSeo(site(files), { origin: ORIGIN }).errors.join('\n')).toContain('/gone has no built page');
  });

  it('fails on missing robots.txt, Sitemap line and llms.txt', () => {
    const files = goodSite({ 'robots.txt': POLICY_ROBOTS });
    expect(validateSeo(site(files), { origin: ORIGIN }).errors.join('\n')).toContain('no Sitemap line');

    const none = goodSite();
    delete (none as Record<string, string | undefined>)['robots.txt'];
    delete (none as Record<string, string | undefined>)['llms.txt'];
    const text = validateSeo(site(none), { origin: ORIGIN }).errors.join('\n');
    expect(text).toContain('robots.txt is missing');
    expect(text).toContain('llms.txt is missing');
  });

  it('requires 404.html to be noindex', () => {
    const files = goodSite({ '404.html': page('/404') });
    expect(validateSeo(site(files), { origin: ORIGIN }).errors).toContain('404.html must be noindex');
  });

  it('supports a noindex-only site without sitemap and rejects indexable pages and a sitemap', () => {
    const noindex = { robots: '<meta name="robots" content="noindex, follow">' };
    const files = goodSite({ 'index.html': page('/', noindex), 'privacy/index.html': page('/privacy', noindex) });
    delete (files as Record<string, string | undefined>)['sitemap.xml'];
    const opts = { origin: ORIGIN, sitemap: false, requireNoindex: true };
    expect(validateSeo(site(files), opts).errors).toEqual([]);

    const indexable = goodSite();
    delete (indexable as Record<string, string | undefined>)['sitemap.xml'];
    expect(validateSeo(site(indexable), opts).errors.join('\n')).toContain('expected noindex');
    expect(validateSeo(site({ ...files, 'sitemap.xml': sitemap('/') }), opts).errors.join('\n')).toContain(
      'sitemap.xml must not be published',
    );
  });

  it('supports a base path in the origin and a route override for client-rendered shells', () => {
    const origin = `${ORIGIN}/app`;
    const shell = page('/', { canonical: `<link rel="canonical" href="${origin}/leaderboard">` });
    const files = {
      'index.html': shell,
      'sitemap.xml': `<urlset><url><loc>${origin}/leaderboard</loc></url></urlset>`,
      'robots.txt': `${POLICY_ROBOTS}\nSitemap: ${origin}/sitemap.xml\n`,
      'llms.txt': '# Site',
    };
    const opts = { origin, routes: { 'index.html': '/leaderboard' } };
    expect(validateSeo(site(files), opts).errors).toEqual([]);
    expect(validateSeo(site(files), { origin }).errors.join('\n')).toContain('does not match');
  });
});

describe('robots.txt policy', () => {
  it('accepts the policy and ignores comments', () => {
    expect(checkRobotsPolicy(`# note\n${POLICY_ROBOTS}`)).toEqual([]);
  });

  it('fails when a training crawler is allowed or missing', () => {
    const allowed = POLICY_ROBOTS.replace('User-agent: GPTBot\nDisallow: /', 'User-agent: GPTBot\nAllow: /');
    expect(checkRobotsPolicy(allowed).join('\n')).toContain('must disallow training crawler GPTBot');
    const missing = POLICY_ROBOTS.replace('User-agent: cohere-ai\nDisallow: /\n', '');
    expect(checkRobotsPolicy(missing).join('\n')).toContain('cohere-ai');
  });

  it('fails when a search bot is blocked or missing', () => {
    const blocked = POLICY_ROBOTS.replace('User-agent: Claude-User\nAllow: /', 'User-agent: Claude-User\nDisallow: /');
    expect(checkRobotsPolicy(blocked).join('\n')).toContain('disallows search bot Claude-User');
    expect(checkRobotsPolicy(POLICY_ROBOTS.replace('User-agent: DuckAssistBot\nAllow: /\n', '')).join('\n')).toContain(
      'no group for search bot DuckAssistBot',
    );
  });

  it('fails when "*" is disallowed, which would hide the noindex tag from crawlers', () => {
    const text = POLICY_ROBOTS.replace('User-agent: *\nAllow: /', 'User-agent: *\nDisallow: /');
    expect(checkRobotsPolicy(text).join('\n')).toContain('disallows "*"');
  });

  it('is enforced by validateSeo and rejects index.csr.html', () => {
    const files = goodSite({ 'robots.txt': `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n` });
    expect(validateSeo(site(files), { origin: ORIGIN }).errors.join('\n')).toContain('training crawler');
    const csr = goodSite({ 'index.csr.html': page('/') });
    expect(validateSeo(site(csr), { origin: ORIGIN }).errors.join('\n')).toContain(
      'index.csr.html must not be deployed',
    );
  });
});

describe('parseArgs', () => {
  it('parses flags and rejects unknown input', () => {
    expect(parseArgs(['--dir', 'd', '--origin', 'o', '--no-sitemap', '--route', 'index.html=/x'])).toEqual({
      dir: 'd',
      origin: 'o',
      sitemap: false,
      routes: { 'index.html': '/x' },
    });
    expect(() => parseArgs(['--bogus'])).toThrow('Unknown argument');
    expect(() => parseArgs(['--profile', 'nope'])).toThrow('Unknown profile');
  });
});
