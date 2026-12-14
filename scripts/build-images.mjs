// Reads images-src/<folder>/*, writes WebP sizes to assets/img/<folder>/
// and a manifest (names + dimensions) to _data/images.json.
// A file called hero.* in a folder is that folder's hero image.
// Regenerates changed photos and deletes outputs that no longer have a source.
import sharp from 'sharp';
import { readdir, mkdir, writeFile, stat, rm } from 'node:fs/promises';
import path from 'node:path';

const SRC = 'images-src';
const OUT = 'assets/img';
const WIDTHS = [480, 960, 1600, 2400];
const QUALITY = 78;
const IMAGE = /\.(jpe?g|png|tiff?)$/i;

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

const manifest = {};
const keep = new Set();
const folders = (await readdir(SRC, { withFileTypes: true })).filter((d) => d.isDirectory());

for (const dir of folders) {
  const files = (await readdir(path.join(SRC, dir.name))).filter((f) => IMAGE.test(f)).sort();
  await mkdir(path.join(OUT, dir.name), { recursive: true });
  manifest[dir.name] = { hero: null, images: [] };

  for (const file of files) {
    const name = path.parse(file).name;
    const input = path.join(SRC, dir.name, file);
    const meta = await sharp(input).metadata();
    const rotated = meta.orientation >= 5; // EXIF-rotated photos swap width/height
    const width = rotated ? meta.height : meta.width;
    const height = rotated ? meta.width : meta.height;

    const sizes = WIDTHS.filter((w) => w <= width);
    if (!sizes.length) sizes.push(width);

    for (const w of sizes) {
      const output = path.join(OUT, dir.name, `${name}-${w}.webp`);
      keep.add(output);
      if (await isStale(input, output)) {
        await sharp(input).rotate().resize({ width: w }).webp({ quality: QUALITY }).toFile(output);
      }
    }

    const entry = { name, width, height, sizes };
    if (name === 'hero') manifest[dir.name].hero = entry;
    else manifest[dir.name].images.push(entry);
  }
}

const removed = await prune(OUT, keep);
await mkdir('_data', { recursive: true });
await writeFile('_data/images.json', JSON.stringify(manifest, null, 2));
console.log(`Processed ${folders.length} folders, removed ${removed} stale files.`);