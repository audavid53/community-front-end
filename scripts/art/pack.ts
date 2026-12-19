import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { chromaKey, crop, packGrid, placeOnFeet, splitStrip, toRgba } from './postprocess';

const root = 'public/assets/arena';
const directions = ['S', 'SE', 'E', 'NE', 'N'];
const pickupIds = ['paper', 'box', 'book', 'plate', 'cash', 'coin'];

async function output(path: string, data: Buffer | string) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
}

async function keyed(path: string) {
  return chromaKey(await toRgba(await readFile(path)));
}

async function packCharacter(id: string) {
  const rows: Buffer[][] = [];
  for (const direction of directions) {
    const img = await keyed(join('art-src/characters', id, direction + '.png'));
    const boxes = splitStrip(img, 6);
    if (boxes.length !== 6) throw new Error(direction + ' must have six separate poses');
    const scale = 250 / Math.max(...boxes.map(box => box.h));
    const cells = await Promise.all(boxes.map(box => placeOnFeet(img, box, scale, 200, 300)));
    rows.push(cells.map(cell => cell.png));
  }
  await output(join(root, 'characters', id + '.webp'), await packGrid(rows, 200, 300));
  await output(join(root, 'characters', id + '.json'), JSON.stringify({
    id, cell: { w: 200, h: 300 }, feet: { x: 100, y: 292 }, dirs: directions,
    mirrored: { SW: 'SE', W: 'E', NW: 'NE' }, anims: { idle: [0, 1], walk: [2, 3, 4, 5] },
  }, null, 2) + '\n');
}

async function packObject(group: string, id: string) {
  const img = await keyed(join('art-src', group, id + '.png'));
  const boxes = group === 'items' ? splitStrip(img, 6) : [subjectBounds(img)];
  if (!boxes.length || (group === 'items' && boxes.length !== 6)) {
    throw new Error('Unexpected number of subjects in ' + id);
  }
  for (const [index, box] of boxes.entries()) {
    const name = group === 'items' ? pickupIds[index] : id;
    const data = await sharp(await crop(img, box))
      .resize({ width: group === 'items' ? 128 : 1536, withoutEnlargement: true })
      .webp({ quality: 92 }).toBuffer();
    await output(join(root, group, name + '.webp'), data);
  }
}

function subjectBounds(img: Awaited<ReturnType<typeof keyed>>) {
  let left = img.w, top = img.h, right = -1, bottom = -1;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      if (img.data[(y * img.w + x) * 4 + 3] <= 150) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) throw new Error('No opaque subject found');
  return { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

const [mode, id] = process.argv.slice(2);
const safeId = /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)?$/;
if (mode && !id && safeId.test(mode)) await packCharacter(mode);
else if (id && safeId.test(id) && ['buildings', 'interiors', 'props', 'items'].includes(mode)) await packObject(mode, id);
else throw new Error('Usage: npm run art:pack -- <character-id> or <buildings|interiors|props|items> <id>');
