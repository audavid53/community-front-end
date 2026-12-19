// Generates a character: reference model sheet, then a 6-frame strip per direction.
// Usage: npx tsx scripts/art/characters.ts <id> [--only S,SE] [--reuse-ref]
import fs from 'node:fs';
import path from 'node:path';
import { callCount, generate, WORK_DIR } from './gemini';
import sharp from 'sharp';
import { chromaKey, crop, packGrid, placeOnFeet, splitStrip, toRgba, type Cell } from './postprocess';
import { CHARACTERS } from './specs';

export const DIRS = ['S', 'SE', 'E', 'NE', 'N'] as const;
const DIR_TEXT: Record<(typeof DIRS)[number], string> = {
  S: 'facing straight towards the viewer (front view), walking straight towards the camera, both shoulders square to the viewer, face looking at the camera',
  SE: 'facing towards the bottom-right of the image (three-quarter front view, body turned to their left)',
  E: 'facing right (side profile, looking right)',
  NE: 'facing towards the top-right of the image (three-quarter back view, we mostly see their back and right side)',
  N: 'facing away from the viewer (back view)',
};

export const STYLE = [
  'High-quality 3D-rendered character for a cosy isometric virtual-office game, in the style of a modern isometric office sim (like The Sims or SoWork): stylised but grounded, NOT chibi, NOT big-headed, NOT a doll.',
  'Soft global illumination, gentle rim light, rich physical materials: visible fabric weave, denim texture, stitched seams, leather sneakers, detailed hair, subtle skin shading.',
  'NOT flat vector, NOT cel-shaded, NOT pixel art, NOT a photo.',
  'Camera: elevated isometric view looking DOWN at the character from above at about 35 degrees (we see the top of the head and shoulders, and the feet on the ground), orthographic, full body visible. Not eye level.',
  'Proportions: realistic adult proportions, head about one seventh of the body height, slim natural build, normal-sized hands and feet, friendly face.',
  'Background: one solid flat pure magenta colour (#FF00FF) everywhere, no gradient, no floor, no ground shadow, no text, no labels, no borders, no frames.',
  'Never use magenta or pink anywhere on the character.',
].join(' ');

const CELL_W = 200;
const CELL_H = 300;
const TARGET_H = 250;

async function strip(raw: Buffer, count: number) {
  const img = chromaKey(await toRgba(raw));
  const boxes = splitStrip(img, count);
  return { img, boxes };
}

async function main() {
  const id = process.argv[2];
  const spec = CHARACTERS.find((c) => c.id === id);
  if (!spec) throw new Error(`Unknown character "${id}". Known: ${CHARACTERS.map((c) => c.id).join(', ')}`);
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
  const before = callCount();
  const dir = path.join(WORK_DIR, 'characters', id);
  fs.mkdirSync(dir, { recursive: true });

  // 1. reference model sheet (five idle views in one row)
  const refFile = path.join(dir, 'ref.png');
  let ref: Buffer;
  if (process.argv.includes('--reuse-ref') && fs.existsSync(refFile)) ref = fs.readFileSync(refFile);
  else {
    ref = await generate({
      name: `${id}-ref`,
      aspectRatio: '21:9',
      prompt: `${STYLE}\n\nCharacter model sheet: the SAME character shown five times in one horizontal row, evenly spaced with clear gaps, all standing relaxed and the same size. From left to right: ${DIRS.map((d) => DIR_TEXT[d]).join('; ')}.\n\nCharacter: ${spec.description}`,
    });
    fs.writeFileSync(refFile, ref);
  }
  console.log('reference sheet ready');
  if (process.argv.includes('--ref-only')) return;

  // 2. one walk strip per direction, using the reference to lock the look, plus the
  //    matching single view cut from the sheet to lock the direction (the model drifts
  //    towards three-quarter poses otherwise)
  const refImg = chromaKey(await toRgba(ref));
  const refViews = splitStrip(refImg, 5);
  const rows: Cell[][] = [];
  for (const [di, d] of DIRS.entries()) {
    const pose = refViews[di] ? await sharp(await crop(refImg, refViews[di])).flatten({ background: '#FF00FF' }).png().toBuffer() : null;
    const file = path.join(dir, `walk-${d}.png`);
    const gen = () =>
      generate({
        name: `${id}-walk-${d}`,
        aspectRatio: '21:9',
        images: pose ? [ref, pose] : [ref],
        prompt: `${STYLE}\n\nUse the first attached image (model sheet) as the exact character reference: same face, hair, skin tone, outfit, colours and proportions.${pose ? ' The second attached image shows the EXACT body orientation to use: every frame must face precisely the same direction as that pose — do not rotate the body towards a three-quarter view.' : ''}\n\nDraw a sprite animation strip: the same character six times in one horizontal row, evenly spaced with clear gaps, identical size, all ${DIR_TEXT[d]}. Frames 1-2: standing idle with a slight breathing difference. Frames 3-6: a natural walk cycle (contact, passing, opposite contact, passing) with arms swinging and a clear stride. Feet always at the same height line.`,
      });
    let raw = only && !only.includes(d) && fs.existsSync(file) ? fs.readFileSync(file) : await gen();
    let { img, boxes } = await strip(raw, 6);
    // the model sometimes draws five or seven figures: try again a couple of times
    for (let attempt = 0; boxes.length !== 6 && attempt < 2 && !(only && !only.includes(d)); attempt++) {
      console.warn(`  ${d}: found ${boxes.length} frames, retrying`);
      raw = await gen();
      ({ img, boxes } = await strip(raw, 6));
    }
    fs.writeFileSync(file, raw);
    if (boxes.length !== 6) console.warn(`  ${d}: still ${boxes.length} frames — regenerate with --only ${d}`);
    const median = [...boxes.map((b) => b.h)].sort((a, b) => a - b)[Math.floor(boxes.length / 2)];
    const scale = TARGET_H / median;
    const cells: Cell[] = [];
    for (const b of boxes.slice(0, 6)) cells.push(await placeOnFeet(img, b, scale, CELL_W, CELL_H));
    rows.push(cells);
    console.log(`  ${d}: ${boxes.length} frames`);
  }

  // 3. atlas + metadata
  const outDir = path.resolve('public/assets/generated/characters');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `${id}.webp`), await packGrid(rows.map((r) => r.map((c) => c.png)), CELL_W, CELL_H));
  const meta = {
    id,
    name: spec.name,
    cell: { w: CELL_W, h: CELL_H },
    feet: { x: CELL_W / 2, y: CELL_H - 8 },
    dirs: DIRS,
    mirrored: { SW: 'SE', W: 'E', NW: 'NE' },
    anims: { idle: [0, 1], walk: [2, 3, 4, 5] },
    head: Object.fromEntries(DIRS.map((d, i) => [d, rows[i].map((c) => c.head)])),
  };
  fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify(meta, null, 2));
  console.log(`done: ${id} — Gemini calls this run: ${callCount() - before}`);
}

if (process.argv[1]?.endsWith('characters.ts')) main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
