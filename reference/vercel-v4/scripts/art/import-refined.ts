// Import approved transparent ImageGen sheets without calling a paid API.
// Usage: npx tsx scripts/art/import-refined.ts
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { packGrid, placeOnFeet, toRgba, type Box } from './postprocess';

const root = path.resolve('.');
const work = path.join(root, 'art-work/refined-v2');
const out = path.join(root, 'public/assets/generated');
const dirs = ['S', 'SE', 'E', 'NE', 'N'];
const keys = ['f_desk-0-1-1-1--0', 'f_chairDesk-2-1-1-1--0', 'f_pottedPlant-0-1-1-1--0', 'f_loungeSofa-0-1-1-1--0'];

async function bounds(input: Buffer): Promise<Box> {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = -1, y1 = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] < 150) continue;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  if (x1 < 0) throw new Error('Empty sprite cell');
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

async function cells(file: string, rows: number, cols: number, cuts?: { x: number[]; y: number[] }) {
  const input = await fs.readFile(file);
  const meta = await sharp(input).metadata();
  if (!meta.hasAlpha) throw new Error(`${file}: genuine transparency is required`);
  const result: Buffer[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: Buffer[] = [];
    for (let c = 0; c < cols; c++) {
      const left = cuts?.x[c] ?? Math.round(c * meta.width! / cols), top = cuts?.y[r] ?? Math.round(r * meta.height! / rows);
      row.push(await sharp(input).extract({ left, top, width: (cuts?.x[c + 1] ?? Math.round((c + 1) * meta.width! / cols)) - left, height: (cuts?.y[r + 1] ?? Math.round((r + 1) * meta.height! / rows)) - top }).png().toBuffer());
    }
    result.push(row);
  }
  return result;
}

async function main() {
  await fs.mkdir(path.join(out, 'characters'), { recursive: true });
  await fs.mkdir(path.join(out, 'maps/sprites/refined-v2'), { recursive: true });
  // Reviewed gutter positions: generated sheets do not guarantee a uniform grid.
  const source = await cells(path.join(work, 'amara-source.png'), 5, 6, { x: [0, 218, 394, 565, 737, 911, 1122], y: [0, 284, 546, 808, 1080, 1402] });
  const boxes = await Promise.all(source.flat().map(bounds));
  // A single scale for the entire atlas preserves body size across directions.
  const heights = boxes.map(b => b.h).sort((a, b) => a - b);
  const scale = 250 / heights[Math.floor(heights.length / 2)];
  const packed = [];
  for (let r = 0; r < 5; r++) {
    const row = [];
    for (let c = 0; c < 6; c++) {
      const box = boxes[r * 6 + c];
      const cell = await placeOnFeet(await toRgba(source[r][c]), box, scale, 200, 300);
      // Face centre for the revised, slightly larger head proportions.
      cell.head.y = Math.round(292 - box.h * scale + box.h * scale * 0.14);
      row.push(cell);
    }
    packed.push(row);
  }
  await fs.writeFile(path.join(out, 'characters/amara-v2.webp'), await packGrid(packed.map(row => row.map(c => c.png)), 200, 300));
  await fs.writeFile(path.join(out, 'characters/amara-v2.json'), JSON.stringify({ id: 'amara', name: 'Amara', cell: { w: 200, h: 300 }, feet: { x: 100, y: 292 }, dirs, mirrored: { SW: 'SE', W: 'E', NW: 'NE' }, anims: { idle: [0, 1], walk: [2, 3, 4, 5] }, head: Object.fromEntries(dirs.map((d, i) => [d, packed[i].map(c => c.head)])) }, null, 2));

  // Per-object gutters avoid a tall chair or plant leaking into a neighbouring cell.
  const furniture = await fs.readFile(path.join(work, 'furniture-source.png'));
  const regions = [
    { left: 120, top: 0, width: 620, height: 490 },
    { left: 800, top: 0, width: 680, height: 520 },
    { left: 200, top: 490, width: 520, height: 520 },
    { left: 800, top: 530, width: 680, height: 494 },
  ];
  const props = await Promise.all(regions.map(region => sharp(furniture).extract(region).png().toBuffer()));
  // The furniture sheet turned the chair around; use the separately corrected rear view.
  props[1] = await fs.readFile(path.join(work, 'chair-source.png'));
  for (let i = 0; i < keys.length; i++) {
    const old = await fs.readFile(path.join(out, `maps/sprites/${keys[i]}.webp`));
    const meta = await sharp(old).metadata();
    const target = await bounds(old), crop = await bounds(props[i]);
    const fitted = await sharp(props[i]).extract({ left: crop.x, top: crop.y, width: crop.w, height: crop.h }).resize(target.w, target.h, { fit: 'inside' }).png().toBuffer();
    const size = await sharp(fitted).metadata();
    await sharp({ create: { width: meta.width!, height: meta.height!, channels: 4, background: '#00000000' } }).composite([{ input: fitted, left: target.x + Math.round((target.w - size.width!) / 2), top: target.y + target.h - size.height! }]).webp({ quality: 95, alphaQuality: 100 }).toFile(path.join(out, `maps/sprites/refined-v2/${keys[i]}.webp`));
  }
  await sharp(await packGrid(packed.map(row => row.map(c => c.png)), 200, 300)).resize(720).flatten({ background: '#eef0f6' }).png().toFile(path.join(work, 'amara-preview.png'));
  console.log('Imported 30 Amara frames and four furniture sprites; originals preserved.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
