// Thumbnails (WebP) + untouched full JPEGs for event galleries.
// Regenerates changed photos and deletes outputs that no longer have a source.
import sharp from 'sharp';
import { readdir, mkdir, writeFile, copyFile, stat, rm } from 'node:fs/promises';
import path from 'node:path';

const SRC = 'events-src';
const OUT = 'assets/events';
const THUMB = 600;

const mtime = async (p) => (await stat(p).catch(() => null))?.mtimeMs ?? 0;
const isStale = async (input, output) => (await mtime(output)) < (await mtime(input));

async function prune(root, keep) {
  let removed = 0;
  for (const entry of await readdir(root, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(root, entry.name);
    if (entry.isDirectory()) {
      removed += await prune(p, keep);
      if (!(await readdir(p)).length) await rm(p, { recursive: true });
    } else if (!keep.has(p)) {
      await rm(p);
      removed++;
    }
  }
  return removed;
}

if (!(await stat(SRC).catch(() => null))) {
  await rm(OUT, { recursive: true, force: true });
  await rm('_data/events.json', { force: true });
  console.log('No events-src folder, skipping.');
  process.exit(0);
}

const manifest = {};
const keep = new Set();
const dirs = (await readdir(SRC, { withFileTypes: true })).filter((d) => d.isDirectory());

for (const dir of dirs) {
  const files = (await readdir(path.join(SRC, dir.name))).filter((f) => /\.jpe?g$/i.test(f)).sort();
  await mkdir(path.join(OUT, dir.name, 'thumb'), { recursive: true });
  await mkdir(path.join(OUT, dir.name, 'full'), { recursive: true });
  manifest[dir.name] = { images: [] };

  for (const file of files) {
    const name = path.parse(file).name;
    const input = path.join(SRC, dir.name, file);
    const meta = await sharp(input).metadata();
    const rotated = meta.orientation >= 5;
    const width = rotated ? meta.height : meta.width;
    const height = rotated ? meta.width : meta.height;

    const thumbOut = path.join(OUT, dir.name, 'thumb', `${name}.webp`);
    const fullOut = path.join(OUT, dir.name, 'full', `${name}.jpg`);
    keep.add(thumbOut);
    keep.add(fullOut);

    if (await isStale(input, thumbOut)) {
      await sharp(input).rotate().resize({ width: THUMB, withoutEnlargement: true }).webp({ quality: 72 }).toFile(thumbOut);
    }
    if (await isStale(input, fullOut)) await copyFile(input, fullOut);

    const tw = Math.min(THUMB, width);
    manifest[dir.name].images.push({ name, tw, th: Math.round((tw * height) / width) });
  }
}

const removed = await prune(OUT, keep);
await mkdir('_data', { recursive: true });
await writeFile('_data/events.json', JSON.stringify(manifest, null, 2));
console.log(`Processed ${dirs.length} event folder(s), removed ${removed} stale files.`);