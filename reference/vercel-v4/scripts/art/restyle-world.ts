// Re-textures the baked environment with Gemini while keeping its exact layout:
// the ground in overlapping chunks blended back together, and every prop sprite on its own.
// Output goes to art-work/restyled/ (same file names as art-work/bake/), then run
//   npx tsx scripts/art/slice.ts --source restyled
// Usage: npx tsx scripts/art/restyle-world.ts [arena|training] [--ground-only|--sprites-only]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { callCount, generate, WORK_DIR } from './gemini';
import { keepOriginalArt } from '../../shared/iso';
import { chromaKey, toRgba } from './postprocess';

const BAKE = path.join(WORK_DIR, 'bake');
const OUT = path.join(WORK_DIR, 'restyled');
const CHUNK = 1536;
const OVERLAP = 256;

const LOOK =
  'Premium hand-painted 3D isometric game art for a cosy modern virtual office (in the style of SoWork or The Sims): warm natural light, soft ambient occlusion, rich believable materials — real wood grain and planks, polished concrete, woven carpet, glass with reflections, painted plaster walls, lush grass with variation, stone paving with joints.';
const KEEP =
  'Keep EXACTLY the same camera angle, composition, outlines, positions and sizes. Do not move, add or remove anything. Not flat vector, not cel-shaded, not pixel art, no text changes, no people.';

async function pool<T>(items: T[], size: number, fn: (t: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

async function onMagenta(png: Buffer, w: number, h: number, side: number): Promise<Buffer> {
  // centre on a magenta square so the model sees a 1:1 image
  return sharp({ create: { width: side, height: side, channels: 4, background: '#FF00FF' } })
    .composite([{ input: png, left: Math.floor((side - w) / 2), top: Math.floor((side - h) / 2) }])
    .png()
    .toBuffer();
}

async function restyleGround(map: string) {
  const src = path.join(BAKE, `${map}-ground.png`);
  const { width = 0, height = 0 } = await sharp(src).metadata();
  const stride = CHUNK - OVERLAP;
  const cols = Math.max(1, Math.ceil((width - OVERLAP) / stride));
  const rows = Math.max(1, Math.ceil((height - OVERLAP) / stride));
  const acc = new Float32Array(width * height * 4);
  const wsum = new Float32Array(width * height);
  const chunks: { x: number; y: number; w: number; h: number }[] = [];
  const xs = new Set<number>();
  const ys = new Set<number>();
  // the last chunk in a row/column snaps to the edge; skip it if it would mostly repeat its neighbour
  for (let c = 0; c < cols; c++) xs.add(Math.min(c * stride, Math.max(0, width - CHUNK)));
  for (let r = 0; r < rows; r++) ys.add(Math.min(r * stride, Math.max(0, height - CHUNK)));
  const dedupe = (vals: Set<number>) => [...vals].sort((a, b) => a - b).filter((v, i, arr) => i === arr.length - 1 || arr[i + 1] - v > OVERLAP);
  for (const y of dedupe(ys)) for (const x of dedupe(xs)) chunks.push({ x, y, w: Math.min(CHUNK, width), h: Math.min(CHUNK, height) });
  await pool(chunks, 3, async (ch) => {
    const piece = await sharp(src).extract({ left: ch.x, top: ch.y, width: ch.w, height: ch.h }).png().toBuffer();
    const stats = await sharp(piece).stats();
    if (stats.channels[3].max === 0) return; // empty sky
    const side = Math.max(ch.w, ch.h);
    const input = await onMagenta(piece, ch.w, ch.h, side);
    const out = await generate({
      name: `ground-${map}-${ch.x}-${ch.y}`,
      aspectRatio: '1:1',
      size: '2K',
      images: [input],
      prompt: `Restyle this section of an isometric game map. ${LOOK} This is only the ground layer: floors, paths, grass, walls, glass panels, signs and a fountain. Keep empty floors EMPTY — do not add furniture, desks, chairs, plants, rugs, people or any new objects. Keep every magenta (#FF00FF) area solid flat magenta. ${KEEP}`,
    });
    const fitted = await sharp(out).resize(side, side, { fit: 'fill' }).extract({ left: Math.floor((side - ch.w) / 2), top: Math.floor((side - ch.h) / 2), width: ch.w, height: ch.h }).png().toBuffer();
    const keyed = chromaKey(await toRgba(fitted));
    // feathered blend: weight rises from the chunk edge across the overlap
    for (let y = 0; y < ch.h; y++)
      for (let x = 0; x < ch.w; x++) {
        const edge = Math.min(x, y, ch.w - 1 - x, ch.h - 1 - y);
        const wgt = Math.max(0.001, Math.min(1, edge / OVERLAP));
        const i = (y * ch.w + x) * 4;
        const gi = (ch.y + y) * width + ch.x + x;
        acc[gi * 4] += keyed.data[i] * wgt;
        acc[gi * 4 + 1] += keyed.data[i + 1] * wgt;
        acc[gi * 4 + 2] += keyed.data[i + 2] * wgt;
        acc[gi * 4 + 3] += keyed.data[i + 3] * wgt;
        wsum[gi] += wgt;
      }
    console.log(`  ground chunk ${ch.x},${ch.y} done`);
  });
  // pixels never covered by a chunk keep the original bake
  const original = await sharp(src).ensureAlpha().raw().toBuffer();
  const outBuf = Buffer.alloc(width * height * 4);
  for (let p = 0; p < width * height; p++) {
    for (let k = 0; k < 4; k++) outBuf[p * 4 + k] = wsum[p] > 0 ? Math.round(acc[p * 4 + k] / wsum[p]) : original[p * 4 + k];
    // magenta from the background sometimes glows onto the floor: pull it back to neutral
    const [r, g, b] = [outBuf[p * 4], outBuf[p * 4 + 1], outBuf[p * 4 + 2]];
    const m = Math.min(r, b) - g;
    if (m > 12) {
      const f = Math.min(1, (m - 12) / 50) * 0.85;
      outBuf[p * 4] = Math.round(r - (r - Math.max(g, r * 0.85)) * f);
      outBuf[p * 4 + 2] = Math.round(b - (b - Math.max(g, b * 0.85)) * f);
    }
    // the island's outline stays exactly as baked (no fringe into the sky)
    if (original[p * 4 + 3] === 0) outBuf[p * 4 + 3] = 0;
  }
  fs.mkdirSync(OUT, { recursive: true });
  await sharp(outBuf, { raw: { width, height, channels: 4 } }).png().toFile(path.join(OUT, `${map}-ground.png`));
  console.log(`${map} ground restyled`);
}

async function restyleSprites(map: string) {
  const meta = JSON.parse(fs.readFileSync(path.join(BAKE, `${map}-meta.json`), 'utf8'));
  const keys = Object.keys(meta.sprites).filter((k) => !keepOriginalArt(k) && !fs.existsSync(path.join(OUT, `sprite-${k}.png`)));
  fs.mkdirSync(OUT, { recursive: true });
  await pool(keys, 3, async (key) => {
    const src = path.join(BAKE, `sprite-${key}.png`);
    const { width = 0, height = 0 } = await sharp(src).metadata();
    const side = Math.max(width, height);
    const input = await onMagenta(await sharp(src).png().toBuffer(), width, height, side);
    const out = await generate({
      name: `sprite-${key}`,
      aspectRatio: '1:1',
      size: '1K',
      images: [input],
      prompt: `Restyle this single isometric game object. ${LOOK} It stands on a flat pure magenta (#FF00FF) background: keep that background solid magenta everywhere and never use magenta on the object. ${KEEP}`,
    });
    const fitted = await sharp(out).resize(side, side, { fit: 'fill' }).extract({ left: Math.floor((side - width) / 2), top: Math.floor((side - height) / 2), width, height }).png().toBuffer();
    const keyed = chromaKey(await toRgba(fitted));
    await sharp(keyed.data, { raw: { width, height, channels: 4 } }).png().toFile(path.join(OUT, `sprite-${key}.png`));
    console.log(`  sprite ${key} done`);
  });
  console.log(`${map}: ${keys.length} sprites restyled`);
}

const args = process.argv.slice(2);
const maps = args.filter((a) => !a.startsWith('--'));
const before = callCount();
for (const m of maps.length ? maps : ['arena', 'training']) {
  if (!args.includes('--sprites-only')) await restyleGround(m);
  if (!args.includes('--ground-only')) await restyleSprites(m);
}
console.log(`done — Gemini calls this run: ${callCount() - before}`);
