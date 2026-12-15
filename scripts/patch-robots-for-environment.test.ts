import { afterEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const SCRIPT = resolve(__dirname, 'patch-robots-for-environment.sh');
const dirs: string[] = [];

function html(robots: string): string {
  return `<html><head><meta name="robots" content="${robots}"></head><body></body></html>`;
}

function buildDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'robots-'));
  dirs.push(dir);
  const files: Record<string, string> = {
    'index.html': html('index, follow'),
    'privacy/index.html': html('index,follow'),
    'terms/index.html': html('index, follow'),
    '404.html': html('noindex, follow'),
    'robots.txt': 'User-agent: *\nAllow: /\nSitemap: https://trainwithjoe.app/sitemap.xml\n',
    'sitemap.xml': '<urlset></urlset>',
    'llms.txt': '# Train with Joe',
  };
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

function run(namespace: string, dir: string): void {
  execFileSync('bash', [SCRIPT, namespace], {
    env: { PATH: process.env.PATH ?? '', JOIN_PAGE_BUILD_DIR: dir, FRONTEND_BUILD_DIR: join(dir, 'missing') },
    stdio: 'pipe',
  });
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('patch-robots-for-environment.sh', () => {
  it('noindexes every html file and removes sitemap and llms.txt for non-production', () => {
    const dir = buildDir();
    run('sandbox', dir);
    for (const f of ['index.html', 'privacy/index.html', 'terms/index.html']) {
      expect(readFileSync(join(dir, f), 'utf8')).toContain('content="noindex, nofollow"');
    }
    expect(readFileSync(join(dir, '404.html'), 'utf8')).toContain('content="noindex, follow"');
    expect(readFileSync(join(dir, 'robots.txt'), 'utf8')).toBe('User-agent: *\nDisallow: /\n');
    expect(existsSync(join(dir, 'sitemap.xml'))).toBe(false);
    expect(existsSync(join(dir, 'llms.txt'))).toBe(false);
  });

  it('leaves production output untouched', () => {
    const dir = buildDir();
    run('production', dir);
    expect(readFileSync(join(dir, 'privacy/index.html'), 'utf8')).toContain('content="index,follow"');
    expect(existsSync(join(dir, 'sitemap.xml'))).toBe(true);
    expect(existsSync(join(dir, 'llms.txt'))).toBe(true);
  });
});
