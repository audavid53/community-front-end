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
