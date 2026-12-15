import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { promote404 } from './generate-404.mjs';

test('moves 404/index.html to 404.html and removes the folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'twj-404-'));
  try {
    mkdirSync(join(dir, '404'));
    writeFileSync(join(dir, '404/index.html'), '<h1>Page not found</h1>');
    assert.equal(promote404(dir), true);
    assert.equal(readFileSync(join(dir, '404.html'), 'utf8'), '<h1>Page not found</h1>');
    assert.equal(existsSync(join(dir, '404')), false);
    assert.equal(promote404(dir), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('fails when nothing was prerendered', () => {
  const dir = mkdtempSync(join(tmpdir(), 'twj-404-'));
  try {
    assert.throws(() => promote404(dir));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('removes the index.csr.html fallback so it is not deployed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'twj-404-'));
  try {
    mkdirSync(join(dir, '404'));
    writeFileSync(join(dir, '404/index.html'), '<h1>Page not found</h1>');
    writeFileSync(join(dir, 'index.csr.html'), '<html></html>');
    promote404(dir);
    assert.equal(existsSync(join(dir, 'index.csr.html')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
