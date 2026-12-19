// npx tsx scripts/art/validate-character-asset.ts metadata.json atlas.webp
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const [metaFile, imageFile] = process.argv.slice(2);
if (!metaFile || !imageFile) throw new Error('Supply metadata.json and atlas.webp');
const meta = JSON.parse(await fs.readFile(metaFile, 'utf8'));
const image = await sharp(imageFile).metadata();
const columns = meta.framesPerDirection ?? image.width! / meta.cell.w;
assert(Number.isInteger(columns) && columns > 0, 'Invalid column count');
assert(image.width === columns * meta.cell.w && image.height === meta.dirs.length * meta.cell.h, 'Atlas dimensions do not match the metadata');
assert(image.hasAlpha, 'Atlas needs an alpha channel');
assert(new Set(meta.dirs).size === meta.dirs.length, 'Duplicate directions');
for (const required of ['S','SE','E','NE','N']) assert(meta.dirs.includes(required), `Missing ${required}`);
for (const anim of ['idle', 'walk']) {
  assert(meta.anims[anim]?.length, `Empty ${anim} sequence`);
  for (const index of meta.anims[anim]) assert(Number.isInteger(index) && index >= 0 && index < columns, `${anim} index outside atlas`);
  if (meta.fps) assert(Number.isFinite(meta.fps[anim]) && meta.fps[anim] > 0, `${anim} fps must be positive`);
}
assert(meta.feet.x >= 0 && meta.feet.x < meta.cell.w && meta.feet.y >= 0 && meta.feet.y < meta.cell.h, 'Feet anchor outside cell');
const pixels = await sharp(imageFile).ensureAlpha().raw().toBuffer();
for (let row = 0; row < meta.dirs.length; row++) for (let col = 0; col < columns; col++) {
  let opaque = 0;
  for (let y = row * meta.cell.h; y < (row + 1) * meta.cell.h; y++) for (let x = col * meta.cell.w; x < (col + 1) * meta.cell.w; x++) if (pixels[(y * image.width! + x) * 4 + 3] > 128) opaque++;
  assert(opaque > 0, `Empty cell ${meta.dirs[row]}:${col}`);
  const head = meta.head[meta.dirs[row]]?.[col];
  assert(head && head.x >= 0 && head.x < meta.cell.w && head.y >= 0 && head.y < meta.cell.h, `Missing/invalid head anchor ${meta.dirs[row]}:${col}`);
}
console.log(`Valid structural atlas: ${meta.id}, ${meta.dirs.length} directions × ${columns} columns. Visual identity, gait and anchor fitting still require review.`);
