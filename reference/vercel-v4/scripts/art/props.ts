// Generates personalisation props that fit the characters exactly.
// The reference sheet is redrawn with the character wearing the prop; the prop is what
// changed. Because the redraw keeps the poses, each prop view gets an exact offset from
// the head anchor, and parts hidden behind the head or body stay hidden.
// Usage: npx tsx scripts/art/props.ts <characterId> [propId,propId]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { DIRS, STYLE } from './characters';
import { callCount, generate, WORK_DIR } from './gemini';
import { bandCentre, chromaKey, crop, splitStrip, toRgba, type Box } from './postprocess';
import { PROPS } from './specs';

const TARGET_H = 250; // must match characters.ts

async function main() {
  const charId = process.argv[2];
  const wanted = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : undefined;
  const ref = fs.readFileSync(path.join(WORK_DIR, 'characters', charId, 'ref.png'));
  const before = callCount();
  const outDir = path.resolve('public/assets/generated/props');
  fs.mkdirSync(outDir, { recursive: true });
  const indexFile = path.join(outDir, 'index.json');
  const index: Record<string, unknown> = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : {};

  for (const prop of PROPS.filter((p) => !wanted || wanted.includes(p.id))) {
    const rawDir = path.join(WORK_DIR, 'raw');
    const reuse = process.argv.includes('--reuse') && fs.existsSync(path.join(rawDir, `prop-${prop.id}-worn.png`));
    const worn = reuse ? fs.readFileSync(path.join(rawDir, `prop-${prop.id}-worn.png`)) : await generate({
      name: `prop-${prop.id}-worn`,
      aspectRatio: '21:9',
      images: [ref],
      prompt: `${STYLE}\n\nRedraw the attached model sheet exactly — same character, same five poses, same positions, sizes and framing, same background — but now the character is wearing ${prop.description}. Change nothing else.`,
    });
    // columns and head anchors come from the worn sheet; the prop pixels are where the worn
    // sheet changed from the (aligned) reference
    const wornImg = chromaKey(await toRgba(worn));
    const onlyImg = await propLayer(ref, worn, prop.slot);
    const people = splitStrip(wornImg, 5);
    if (people.length !== 5) console.warn(`  ${prop.id}: worn sheet has ${people.length} figures instead of 5`);
    const median = [...people.map((b) => b.h)].sort((a, b) => a - b)[Math.floor(people.length / 2)];
    const scale = TARGET_H / median;
    const views: Record<string, { file: string; w: number; h: number; dx: number; dy: number }> = {};

    for (let i = 0; i < Math.min(5, people.length); i++) {
      const p = people[i];
      const left = i === 0 ? 0 : Math.round((people[i - 1].x + people[i - 1].w + p.x) / 2);
      const right = i === people.length - 1 ? onlyImg.w : Math.round((p.x + p.w + people[i + 1].x) / 2);
      const box = boxIn(onlyImg, left, right);
      if (!box || box.w * box.h < 150) continue; // not visible from this side
      const headX = p.x + bandCentre(wornImg, p, 0, 0.3);
      const headY = p.y + p.h * 0.22; // same rule as placeOnFeet
      const w = Math.max(1, Math.round(box.w * scale));
      const h = Math.max(1, Math.round(box.h * scale));
      const file = `${prop.id}-${DIRS[i]}.webp`;
      await sharp(await crop(onlyImg, box)).resize(w, h, { kernel: 'lanczos3' }).webp({ quality: 92, alphaQuality: 100 }).toFile(path.join(outDir, file));
      views[DIRS[i]] = { file, w, h, dx: Math.round((box.x - headX) * scale), dy: Math.round((box.y - headY) * scale) };
    }
    index[prop.id] = { id: prop.id, name: prop.name, slot: prop.slot, fitted: charId, views };
    console.log(`  ${prop.id}: visible in ${Object.keys(views).join(', ') || 'no views'}`);
  }
  fs.writeFileSync(indexFile, JSON.stringify(index, null, 2));
  console.log(`done — Gemini calls this run: ${callCount() - before}`);
}

/**
 * Builds the prop layer: pixels that differ between the aligned reference and the worn
 * sheet, cleaned into solid blobs, with colours from the worn sheet.
 */
async function propLayer(refBuf: Buffer, wornBuf: Buffer, slot: string) {
  const worn = await toRgba(wornBuf);
  const size = { width: worn.w, height: worn.h, fit: 'fill' as const };
  const ref = await alignRef(await toRgba(await sharp(refBuf).resize(size).png().toBuffer()), worn);
  const { w, h } = worn;
  const n = w * h;
  const magenta = (d: Buffer, i: number) => Math.min(d[i], d[i + 2]) - d[i + 1] > 90;

  // the redraw also re-renders the face slightly, so for head/face items skin is never prop
  const skin = slot === 'head' || slot === 'face' ? sampleSkin(worn) : null;
  const isSkin = (i: number) => {
    if (!skin) return false;
    const r = worn.data[i], g = worn.data[i + 1], b = worn.data[i + 2];
    const s = r + g + b || 1;
    return Math.hypot(r / s - skin[0], g / s - skin[1], b / s - skin[2]) < 0.045;
  };

  // 1. raw change mask
  const raw = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const diff = Math.abs(worn.data[i] - ref.data[i]) + Math.abs(worn.data[i + 1] - ref.data[i + 1]) + Math.abs(worn.data[i + 2] - ref.data[i + 2]);
    raw[p] = !magenta(worn.data, i) && diff > 60 && !isSkin(i) ? 1 : 0;
  }
  // 2. density via a box blur (integral image): sparse texture noise drops out
  const R = Math.max(4, Math.round(w / 400));
  const integ = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += raw[y * w + x];
      integ[(y + 1) * (w + 1) + x + 1] = integ[y * (w + 1) + x + 1] + row;
    }
  }
  let mask = new Uint8Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
      const s = integ[y1 * (w + 1) + x1] - integ[y0 * (w + 1) + x1] - integ[y1 * (w + 1) + x0] + integ[y0 * (w + 1) + x0];
      mask[y * w + x] = s / ((x1 - x0) * (y1 - y0)) > 0.45 ? 1 : 0;
    }
  // 3. fill holes: anything not reachable from the border through empty pixels is inside
  const outside = new Uint8Array(n);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (outside[p] || mask[p]) continue;
    outside[p] = 1;
    const x = p % w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w);
    if (p < n - w) stack.push(p + w);
  }
  for (let p = 0; p < n; p++) if (!outside[p]) mask[p] = 1;
  // 4. keep blobs big enough to be the prop (removes the shoulders/hair leftovers that are small)
  const label = new Int32Array(n).fill(-1);
  const blobs: { size: number; cy: number }[] = [];
  for (let p = 0; p < n; p++) {
    if (!mask[p] || label[p] >= 0) continue;
    const id = blobs.length;
    let size = 0;
    let sy = 0;
    stack.push(p);
    label[p] = id;
    while (stack.length) {
      const q = stack.pop()!;
      size++;
      sy += Math.floor(q / w);
      const x = q % w;
      for (const nb of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) {
        if (nb < 0 || nb >= n || !mask[nb] || label[nb] >= 0) continue;
        label[nb] = id;
        stack.push(nb);
      }
    }
    blobs.push({ size, cy: sy / size });
  }
  const biggest = Math.max(1, ...blobs.map((b) => b.size));
  // head props sit in the upper half of the sheet, back props lower down
  const keep = blobs.map((b) => b.size > biggest * 0.08 && (slot !== 'head' || b.cy < h * 0.5));
  mask = Uint8Array.from(mask, (m, p) => (m && keep[label[p]] ? 1 : 0));
  // 5. cut the pixels from the worn sheet with a soft edge (skin stays out even inside filled holes)
  const out = Buffer.alloc(n * 4);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    if (!mask[p] || isSkin(i)) continue;
    out[i] = worn.data[i];
    out[i + 1] = worn.data[i + 1];
    out[i + 2] = worn.data[i + 2];
    out[i + 3] = 255;
  }
  const soft = await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  return toRgba(soft);
}

/** Skin chromaticity (r,g,b / sum) sampled from the hands of the front-facing figure. */
function sampleSkin(img: Awaited<ReturnType<typeof toRgba>>): [number, number, number] {
  const fig = splitStrip(chromaKey(img), 5)[0];
  // hands hang at about 55-62% of the height, at the left and right edges of the figure
  const sum = [0, 0, 0];
  let count = 0;
  for (const fx of [0.06, 0.94]) {
    const cx = Math.round(fig.x + fig.w * fx);
    const cy = Math.round(fig.y + fig.h * 0.58);
    for (let y = cy - 6; y <= cy + 6; y++)
      for (let x = cx - 4; x <= cx + 4; x++) {
        const i = (y * img.w + x) * 4;
        const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
        if (Math.min(r, b) - g > 60) continue; // background
        const s = r + g + b || 1;
        sum[0] += r / s;
        sum[1] += g / s;
        sum[2] += b / s;
        count++;
      }
  }
  return count ? [sum[0] / count, sum[1] / count, sum[2] / count] : [0.45, 0.32, 0.23];
}

/**
 * The model may space the five figures differently on the worn sheet, so move each
 * reference figure onto its worn counterpart, matching the feet (bottom centre).
 */
async function alignRef(refRaw: Awaited<ReturnType<typeof toRgba>>, wornRaw: Awaited<ReturnType<typeof toRgba>>) {
  const refK = chromaKey(refRaw);
  const wornK = chromaKey(wornRaw);
  const rb = splitStrip(refK, 5);
  const wb = splitStrip(wornK, 5);
  const layers = [];
  for (let i = 0; i < Math.min(rb.length, wb.length); i++) {
    const r = rb[i];
    const w = wb[i];
    const left = Math.round(w.x + bandCentre(wornK, w, 0.9, 1) - bandCentre(refK, r, 0.9, 1));
    const top = w.y + w.h - r.h;
    if (left < 0 || top < 0 || left + r.w > refRaw.w || top + r.h > refRaw.h) continue;
    layers.push({ input: await crop(refRaw, r), left, top });
  }
  const png = await sharp({ create: { width: refRaw.w, height: refRaw.h, channels: 4, background: '#FF00FF' } })
    .composite(layers)
    .png()
    .toBuffer();
  return toRgba(png);
}

function boxIn(img: { data: Buffer; w: number; h: number }, x0: number, x1: number): Box | null {
  let top = img.h;
  let bottom = -1;
  let l = x1;
  let r = x0 - 1;
  for (let y = 0; y < img.h; y++)
    for (let x = x0; x < x1; x++)
      if (img.data[(y * img.w + x) * 4 + 3] > 150) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        if (x < l) l = x;
        if (x > r) r = x;
      }
  return bottom < 0 ? null : { x: l, y: top, w: r - l + 1, h: bottom - top + 1 };
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
