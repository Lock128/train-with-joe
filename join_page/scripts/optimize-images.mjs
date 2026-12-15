#!/usr/bin/env node
// One-off image optimisation for the join page. Run manually with `node scripts/optimize-images.mjs`
// and commit the results. Not part of the build.
//
// - src/assets/og-image.png: 1200x655 (same ratio as the 1408x768 original), palette PNG under 300 KB.
//   Keep og:image:width/height in src/app/seo/routes.seo.json in sync.
// - src/assets/favicon.png: 32x32.
// - src/assets/apple-touch-icon.png: 180x180, generated from the largest favicon source available.
//
// Already optimised files are skipped, so a second run changes nothing.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const assets = resolve(dirname(fileURLToPath(import.meta.url)), '../src/assets');

async function writeIfSmaller(file, buffer) {
  const path = resolve(assets, file);
  const before = existsSync(path) ? readFileSync(path).length : Infinity;
  if (buffer.length < before) {
    writeFileSync(path, buffer);
    console.log(`${file}: ${before === Infinity ? 'new' : before} -> ${buffer.length} bytes`);
  } else {
    console.log(`${file}: unchanged (${before} bytes)`);
  }
}

const faviconSource = readFileSync(resolve(assets, 'favicon.png'));
const faviconMeta = await sharp(faviconSource).metadata();
// Only process sources that have not been optimised yet, so re-running does not degrade quality.
if ((faviconMeta.width ?? 0) > 32) {
  const touch = await sharp(faviconSource)
    .resize(180, 180)
    .flatten({ background: '#ffffff' })
    .png({ palette: true, quality: 90, compressionLevel: 9 })
    .toBuffer();
  await writeIfSmaller('apple-touch-icon.png', touch);
  await writeIfSmaller(
    'favicon.png',
    await sharp(faviconSource).resize(32, 32).png({ palette: true, quality: 90, compressionLevel: 9 }).toBuffer(),
  );
}

const ogSource = readFileSync(resolve(assets, 'og-image.png'));
if (((await sharp(ogSource).metadata()).width ?? 0) > 1200) {
  await writeIfSmaller(
    'og-image.png',
    await sharp(ogSource)
      .resize(1200, 655, { fit: 'cover' })
      .flatten({ background: '#ffffff' })
      .png({ palette: true, quality: 70, colours: 128, compressionLevel: 9, effort: 10 })
      .toBuffer(),
  );
}
