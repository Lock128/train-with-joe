#!/usr/bin/env node
// Turns the prerendered /404 route into dist/train-with-joe-join/browser/404.html (postbuild).
// The hosting layer serves 404.html with a real 404 status for unknown paths; the /404 folder is removed
// so the page has no indexable URL of its own.
import { existsSync, renameSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function promote404(browserDir) {
  // Angular writes the client-side rendering fallback index.csr.html. It is an indexable copy of the shell
  // that nothing links to, so it must not be deployed.
  rmSync(resolve(browserDir, 'index.csr.html'), { force: true });
  const source = resolve(browserDir, '404/index.html');
  const target = resolve(browserDir, '404.html');
  if (!existsSync(source)) {
    if (existsSync(target)) return false;
    throw new Error(`Prerendered 404 page not found: ${source}`);
  }
  renameSync(source, target);
  rmSync(resolve(browserDir, '404'), { recursive: true, force: true });
  return true;
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const browserDir = resolve(dirname(fileURLToPath(import.meta.url)), '../dist/train-with-joe-join/browser');
  try {
    promote404(browserDir);
    console.log('404.html written');
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
