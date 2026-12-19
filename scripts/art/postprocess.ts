// Turns raw Gemini sheets (subject on flat magenta) into clean, aligned sprite frames.
import sharp from 'sharp';

export interface Rgba {
  data: Buffer;
  w: number;
  h: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export async function toRgba(buf: Buffer): Promise<Rgba> {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/**
 * The background colour actually used: the model is asked for #FF00FF but sometimes
 * paints a duller or darker magenta, so take the median of the image border.
 */
function borderColour(img: Rgba): [number, number, number] {
  const samples: [number, number, number][] = [];
  const at = (x: number, y: number) => {
    const i = (y * img.w + x) * 4;
    if (img.data[i + 3] > 200) samples.push([img.data[i], img.data[i + 1], img.data[i + 2]]);
  };
  for (let x = 0; x < img.w; x += 7) {
    at(x, 2);
    at(x, img.h - 3);
  }
  for (let y = 0; y < img.h; y += 7) {
    at(2, y);
    at(img.w - 3, y);
  }
  if (!samples.length) return [255, 0, 255];
  const med = (k: number) => samples.map((s) => s[k]).sort((a, b) => a - b)[samples.length >> 1];
  const c: [number, number, number] = [med(0), med(1), med(2)];
  // only trust it if it is magenta-ish (otherwise the subject touches the border)
  return Math.min(c[0], c[2]) - c[1] > 40 ? c : [255, 0, 255];
}

/** Removes the magenta background with a soft edge and strips magenta spill from the outline. */
export function chromaKey(img: Rgba): Rgba {
  const d = Buffer.from(img.data);
  const [br, bg, bb] = borderColour(img);
  const bgSum = br + bg + bb;
  const n = img.w * img.h;
  // 1. classify: 1 = background colour, 2 = background in shadow (a darker copy of it)
  const cls = new Uint8Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const m = Math.min(r, b) - g;
    const dist = Math.hypot(br - r, bg - g, bb - b);
    const k = (r + g + b) / bgSum;
    if (dist < 70 || m > 150) cls[p] = 1;
    else if (k < 0.9 && k > 0.2 && dist >= 40 && Math.hypot(br * k - r, bg * k - g, bb * k - b) < 22) cls[p] = 2;
  }
  // 2. shadows only count when they touch the open background; dark clothing with a
  //    similar hue inside the figure stays opaque
  const open = new Uint8Array(n);
  const stack: number[] = [];
  for (let x = 0; x < img.w; x++) stack.push(x, (img.h - 1) * img.w + x);
  for (let y = 0; y < img.h; y++) stack.push(y * img.w, y * img.w + img.w - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (open[p] || !cls[p]) continue;
    open[p] = 1;
    const x = p % img.w;
    if (x > 0) stack.push(p - 1);
    if (x < img.w - 1) stack.push(p + 1);
    if (p >= img.w) stack.push(p - img.w);
    if (p < n - img.w) stack.push(p + img.w);
  }
  const touchesOpen = (p: number) => {
    const x = p % img.w;
    return (x > 0 && open[p - 1]) || (x < img.w - 1 && open[p + 1]) || (p >= img.w && open[p - img.w]) || (p < n - img.w && open[p + img.w]);
  };
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    // how strongly the pixel reads as magenta: red and blue high, green low
    const m = Math.min(r, b) - g;
    const dist = Math.hypot(br - r, bg - g, bb - b);
    if (cls[p] === 2 && open[p]) {
      // background in shadow: keep it as a neutral soft shadow
      const k = (r + g + b) / bgSum;
      d[i] = 22;
      d[i + 1] = 19;
      d[i + 2] = 46;
      d[i + 3] = Math.round(255 * Math.min(1, (1 - k) * 1.4) * 0.5);
      continue;
    }
    let a = 255;
    if (cls[p] === 1) a = 0; // background colour, including gaps enclosed by arms
    else if (touchesOpen(p) && dist < 120 && m > 30) a = Math.round(255 * ((dist - 70) / 50));
    else if (touchesOpen(p) && m > 60) a = Math.round(255 * (1 - (m - 60) / 90));
    if (a > 0 && m > 20) {
      // despill: pull red and blue back towards green
      const spill = Math.min(1, (m - 20) / 120);
      d[i] = Math.round(r - (r - Math.max(g, r * 0.6)) * spill);
      d[i + 2] = Math.round(b - (b - Math.max(g, b * 0.6)) * spill);
    }
    d[i + 3] = Math.min(d[i + 3], a);
  }
  return { ...img, data: d };
}

const alphaAt = (img: Rgba, x: number, y: number) => img.data[(y * img.w + x) * 4 + 3];

function bboxOf(img: Rgba, x0: number, x1: number, minAlpha = 150): Box | null {
  let top = img.h;
  let bottom = -1;
  let left = x1;
  let right = x0 - 1;
  for (let y = 0; y < img.h; y++)
    for (let x = x0; x < x1; x++)
      if (alphaAt(img, x, y) > minAlpha) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        if (x < left) left = x;
        if (x > right) right = x;
      }
  if (bottom < 0) return null;
  return { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

/**
 * Splits a horizontal strip into `count` subjects using empty-column gaps.
 * Small fragments (stray hair strands, sparkles) are merged into their neighbour.
 */
export function splitStrip(img: Rgba, count: number): Box[] {
  const filled: boolean[] = [];
  const colCount: number[] = [];
  for (let x = 0; x < img.w; x++) {
    let n = 0;
    for (let y = 0; y < img.h; y++) if (alphaAt(img, x, y) > 150) n++; // above the soft-shadow alpha
    colCount.push(n);
    filled.push(n > 2);
  }
  let runs: [number, number][] = [];
  let start = -1;
  for (let x = 0; x <= img.w; x++) {
    const f = x < img.w && filled[x];
    if (f && start < 0) start = x;
    if (!f && start >= 0) {
      runs.push([start, x]);
      start = -1;
    }
  }
  // merge runs separated by tiny gaps, then drop slivers
  const merged: [number, number][] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && r[0] - last[1] < 6) last[1] = r[1];
    else merged.push([...r]);
  }
  runs = merged;
  const width = (r: [number, number]) => r[1] - r[0];
  const median = () => [...runs].map(width).sort((a, b) => a - b)[Math.floor(runs.length / 2)];
  // slivers (stray strands, sparkles) join their closest neighbour
  for (let i = 0; i < runs.length; i++) {
    if (runs.length < 2 || width(runs[i]) > median() * 0.35) continue;
    const leftGap = i > 0 ? runs[i][0] - runs[i - 1][1] : Infinity;
    const rightGap = i < runs.length - 1 ? runs[i + 1][0] - runs[i][1] : Infinity;
    if (leftGap <= rightGap) runs[i - 1][1] = runs[i][1];
    else runs[i + 1][0] = runs[i][0];
    runs.splice(i--, 1);
  }
  // two figures touching each other: split blobs much wider than the rest
  const m = median();
  runs = runs.flatMap((r): [number, number][] => {
    if (width(r) <= m * 1.6) return [r];
    // cut at the thinnest column near the middle, where the two figures barely touch
    let mid = r[0] + Math.round(width(r) / 2);
    let best = Infinity;
    for (let x = r[0] + Math.round(width(r) * 0.35); x < r[0] + Math.round(width(r) * 0.65); x++)
      if (colCount[x] < best) {
        best = colCount[x];
        mid = x;
      }
    return [[r[0], mid], [mid, r[1]]];
  });
  // the model sometimes draws extra figures: keep the first `count`
  runs = runs.slice(0, count);
  return runs.map(([a, b]) => bboxOf(img, a, b)).filter((b): b is Box => !!b);
}

export async function crop(img: Rgba, b: Box): Promise<Buffer> {
  return sharp(img.data, { raw: { width: img.w, height: img.h, channels: 4 } })
    .extract({ left: b.x, top: b.y, width: b.w, height: b.h })
    .png()
    .toBuffer();
}

/** Horizontal centre of opaque pixels in a band of rows, relative to the crop. */
export function bandCentre(img: Rgba, b: Box, fromFrac: number, toFrac: number): number {
  let sum = 0;
  let n = 0;
  const y0 = b.y + Math.floor(b.h * fromFrac);
  const y1 = b.y + Math.ceil(b.h * toFrac);
  for (let y = y0; y < y1; y++)
    for (let x = b.x; x < b.x + b.w; x++)
      if (alphaAt(img, x, y) > 100) {
        sum += x;
        n++;
      }
  return n ? sum / n - b.x : b.w / 2;
}

export interface Cell {
  png: Buffer; // cell-sized, subject placed on its anchor
  head: { x: number; y: number }; // head anchor inside the cell
}

/**
 * Scales a subject by `scale` and places it in a cell so its feet
 * (bottom centre of the lowest band) land on (cellW/2, cellH - pad).
 */
export async function placeOnFeet(img: Rgba, b: Box, scale: number, cellW: number, cellH: number, pad = 8): Promise<Cell> {
  const feetX = bandCentre(img, b, 0.9, 1) * scale;
  const headX = bandCentre(img, b, 0, 0.3) * scale;
  const w = Math.max(1, Math.round(b.w * scale));
  const h = Math.max(1, Math.round(b.h * scale));
  const sub = await sharp(await crop(img, b)).resize(w, h, { kernel: 'lanczos3' }).png().toBuffer();
  const left = Math.round(cellW / 2 - feetX);
  const top = cellH - pad - h;
  // composite may extend beyond the cell; clip by extracting from a larger canvas
  const big = await sharp({ create: { width: cellW + 2 * w, height: cellH + 2 * h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: sub, left: left + w, top: top + h }])
    .png()
    .toBuffer();
  const png = await sharp(big).extract({ left: w, top: h, width: cellW, height: cellH }).png().toBuffer();
  return { png, head: { x: Math.round(left + headX), y: Math.round(top + h * 0.22) } };
}

/** Packs cells into a grid atlas (rows × cols) and returns WebP bytes. */
export async function packGrid(cells: Buffer[][], cellW: number, cellH: number): Promise<Buffer> {
  const rows = cells.length;
  const cols = Math.max(...cells.map((r) => r.length));
  const composite = cells.flatMap((row, ri) => row.map((png, ci) => ({ input: png, left: ci * cellW, top: ri * cellH })));
  return sharp({ create: { width: cols * cellW, height: rows * cellH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(composite)
    .webp({ quality: 92, alphaQuality: 100 })
    .toBuffer();
}
