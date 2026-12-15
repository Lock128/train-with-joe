#!/usr/bin/env node
// Optional IndexNow support (https://www.indexnow.org). Safe by design: with INDEXNOW_KEY unset, or on any network
// error, it prints a notice and exits 0. The key value is never printed.
//
// Usage:
//   INDEXNOW_KEY=... node scripts/seo/indexnow.mjs write-key --dir <build dir>
//       writes <build dir>/<key>.txt (the key ownership file) before the S3 sync
//   INDEXNOW_KEY=... node scripts/seo/indexnow.mjs submit --dir <build dir> --origin https://trainwithjoe.app
//       POSTs every URL of <build dir>/sitemap.xml to the IndexNow endpoint after the deployment is live
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ENDPOINT = 'https://api.indexnow.org/IndexNow';

/** IndexNow keys are 8 to 128 characters of a-z, A-Z, 0-9 and dashes. */
export function isValidKey(key) {
  return typeof key === 'string' && /^[A-Za-z0-9-]{8,128}$/.test(key);
}

export function urlsFromSitemap(xml, origin) {
  const urls = [];
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = m[1].trim();
    if (url.startsWith(origin) && !url.endsWith('.xml')) urls.push(url);
  }
  return urls;
}

export function buildPayload(key, origin, urls) {
  return { host: new URL(origin).host, key, keyLocation: `${origin}/${key}.txt`, urlList: urls };
}

export function writeKeyFile(dir, key) {
  if (!isValidKey(key)) return { written: false, reason: 'INDEXNOW_KEY is not set or not a valid IndexNow key' };
  writeFileSync(resolve(dir, `${key}.txt`), key);
  return { written: true };
}

export async function submit({ dir, origin, key, fetchImpl = fetch }) {
  if (!isValidKey(key)) return { submitted: false, reason: 'INDEXNOW_KEY is not set or not a valid IndexNow key' };
  const sitemap = resolve(dir, 'sitemap.xml');
  if (!existsSync(sitemap)) return { submitted: false, reason: 'no sitemap.xml in the build directory' };
  const urls = urlsFromSitemap(readFileSync(sitemap, 'utf8'), origin);
  if (urls.length === 0) return { submitted: false, reason: 'the sitemap has no URLs' };
  try {
    const response = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(buildPayload(key, origin, urls)),
    });
    // 200 and 202 are accepted. Anything else is reported but never fails the deployment.
    if (response.status === 200 || response.status === 202) return { submitted: true, count: urls.length };
    return { submitted: false, reason: `IndexNow answered HTTP ${response.status}` };
  } catch (e) {
    return { submitted: false, reason: `network error: ${e instanceof Error ? e.message : 'unknown'}` };
  }
}

function option(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

async function main(argv) {
  const [command] = argv;
  const dir = option(argv, '--dir');
  const origin = option(argv, '--origin')?.replace(/\/$/, '');
  const key = process.env.INDEXNOW_KEY;
  if (command === 'write-key' && dir) {
    const result = writeKeyFile(dir, key);
    console.log(result.written ? 'IndexNow: key file written.' : `IndexNow: skipped (${result.reason}).`);
  } else if (command === 'submit' && dir && origin) {
    const result = await submit({ dir, origin, key });
    console.log(
      result.submitted ? `IndexNow: submitted ${result.count} URLs.` : `IndexNow: skipped (${result.reason}).`,
    );
  } else {
    console.error('Usage: node scripts/seo/indexnow.mjs write-key --dir <dir> | submit --dir <dir> --origin <origin>');
  }
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main(process.argv.slice(2)).then(
    () => process.exit(0),
    () => {
      console.log('IndexNow: skipped (unexpected error).');
      process.exit(0);
    },
  );
}
