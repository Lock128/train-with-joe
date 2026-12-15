import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain ESM script without type declarations
import { buildPayload, isValidKey, submit, urlsFromSitemap, writeKeyFile } from './indexnow.mjs';

const KEY = 'abcdef0123456789';
const ORIGIN = 'https://example.test';
const SITEMAP = `<urlset><url><loc>${ORIGIN}/</loc></url><url><loc>${ORIGIN}/privacy</loc></url></urlset>`;
const dirs: string[] = [];

function dirWithSitemap(): string {
  const dir = mkdtempSync(join(tmpdir(), 'indexnow-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'sitemap.xml'), SITEMAP);
  return dir;
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('indexnow', () => {
  it('validates keys', () => {
    expect(isValidKey(KEY)).toBe(true);
    expect(isValidKey(undefined)).toBe(false);
    expect(isValidKey('short')).toBe(false);
    expect(isValidKey('has spaces in it')).toBe(false);
  });

  it('extracts sitemap URLs on the origin', () => {
    expect(urlsFromSitemap(SITEMAP, ORIGIN)).toEqual([`${ORIGIN}/`, `${ORIGIN}/privacy`]);
    expect(urlsFromSitemap(SITEMAP, 'https://other.test')).toEqual([]);
  });

  it('builds the payload', () => {
    expect(buildPayload(KEY, ORIGIN, [`${ORIGIN}/`])).toEqual({
      host: 'example.test',
      key: KEY,
      keyLocation: `${ORIGIN}/${KEY}.txt`,
      urlList: [`${ORIGIN}/`],
    });
  });

  it('writes the key file only for a valid key', () => {
    const dir = dirWithSitemap();
    expect(writeKeyFile(dir, undefined).written).toBe(false);
    expect(writeKeyFile(dir, KEY).written).toBe(true);
    expect(readFileSync(join(dir, `${KEY}.txt`), 'utf8')).toBe(KEY);
  });

  it('does nothing and does not call the network when the key is unset', async () => {
    const fetchImpl = vi.fn();
    const result = await submit({ dir: dirWithSitemap(), origin: ORIGIN, key: undefined, fetchImpl });
    expect(result.submitted).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(existsSync(join(tmpdir(), 'undefined.txt'))).toBe(false);
  });

  it('submits the sitemap URLs', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ status: 202 });
    const result = await submit({ dir: dirWithSitemap(), origin: ORIGIN, key: KEY, fetchImpl });
    expect(result).toEqual({ submitted: true, count: 2 });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.indexnow.org/IndexNow');
    expect(JSON.parse(init.body).urlList).toHaveLength(2);
  });

  it('reports HTTP errors and network failures without throwing or leaking the key', async () => {
    const dir = dirWithSitemap();
    const http = await submit({ dir, origin: ORIGIN, key: KEY, fetchImpl: vi.fn().mockResolvedValue({ status: 403 }) });
    expect(http.submitted).toBe(false);
    const net = await submit({
      dir,
      origin: ORIGIN,
      key: KEY,
      fetchImpl: vi.fn().mockRejectedValue(new Error('down')),
    });
    expect(net.submitted).toBe(false);
    expect(JSON.stringify([http, net])).not.toContain(KEY);
  });
});
