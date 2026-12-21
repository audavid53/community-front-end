/**
 * Isometric projection (2:1). World positions are in tiles; one tile is 64 x 32 px on screen at zoom 1.
 * +x runs down-right on screen, +y runs down-left. Visible building faces are the +x face (right) and +y face (left).
 */
export const TW = 64, TH = 32;
export const sx = (x: number, y: number) => (x - y) * (TW / 2);
export const sy = (x: number, y: number) => (x + y) * (TH / 2);
export const toWorld = (px: number, py: number) => ({ x: py / TH + px / TW, y: py / TH - px / TW });

/** Eight screen directions. se = +x, sw = +y, ne = -y, nw = -x; s/e/n/w are the diagonals between. */
export type IsoDir = 's' | 'se' | 'e' | 'ne' | 'n' | 'nw' | 'w' | 'sw';
const DIR8: IsoDir[] = ['se', 's', 'sw', 'w', 'nw', 'n', 'ne', 'e'];
export function dirFrom(dx: number, dy: number): IsoDir {
  // angle in tile space: 0 = +x (se), 90 = +y (sw)
  const a = Math.atan2(dy, dx);
  const i = Math.round(a / (Math.PI / 4));
  return DIR8[(i + 8) % 8];
}
/** Nearest of the four axis directions (for the procedural fallback art). */
export function dir4(d: IsoDir): 'se' | 'sw' | 'ne' | 'nw' {
  return d === 's' ? 'se' : d === 'e' ? 'ne' : d === 'n' ? 'nw' : d === 'w' ? 'sw' : d;
}

/** Footprint used for depth sorting. Points are zero-size footprints. */
export interface Foot { x: number; y: number; w: number; d: number }
/** Painter's order for non-overlapping axis-aligned footprints: returns <0 if a is drawn first. */
export function depthCompare(a: Foot, b: Foot) {
  const e = 0.001;
  if (a.x >= b.x + b.w - e || a.y >= b.y + b.d - e) return 1;
  if (b.x >= a.x + a.w - e || b.y >= a.y + a.d - e) return -1;
  return (a.x + a.w / 2 + a.y + a.d / 2) - (b.x + b.w / 2 + b.y + b.d / 2);
}

/**
 * Painter's order for a frame. depthCompare is only a partial order (it says nothing useful about
 * things that don't overlap on screen), so Array.sort with it can put a person in front of a
 * building they are standing behind. Instead: only pairs whose screen boxes overlap are ordered
 * with depthCompare, and the result is a topological sort (ties broken by x + y).
 * `h` is how far the thing rises above its footprint on screen, in px; `r` is the half-width
 * added for point footprints (people).
 */
export function depthSort<T extends { f: Foot; h: number; r?: number }>(items: T[]): T[] {
  const n = items.length;
  const box = items.map(({ f, h, r = 0 }) => [sx(f.x, f.y + f.d) - r, sy(f.x, f.y) - h, sx(f.x + f.w, f.y) + r, sy(f.x + f.w, f.y + f.d) + 4]);
  const key = items.map(({ f }) => f.x + f.w / 2 + f.y + f.d / 2);
  const after: number[][] = Array.from({ length: n }, () => []);
  const indeg = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    const a = box[i];
    for (let j = i + 1; j < n; j++) {
      const b = box[j];
      if (a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] || b[1] >= a[3]) continue;
      const c = depthCompare(items[i].f, items[j].f);
      if (c < 0) { after[i].push(j); indeg[j]++; } else if (c > 0) { after[j].push(i); indeg[i]++; }
    }
  }
  const out: T[] = []; const done = new Array<boolean>(n).fill(false);
  for (let k = 0; k < n; k++) {
    let best = -1;
    for (let i = 0; i < n; i++) if (!done[i] && indeg[i] === 0 && (best < 0 || key[i] < key[best])) best = i;
    if (best < 0) for (let i = 0; i < n; i++) if (!done[i] && (best < 0 || key[i] < key[best])) best = i; // cycle: fall back
    done[best] = true; out.push(items[best]);
    for (const j of after[best]) indeg[j]--;
  }
  return out;
}
