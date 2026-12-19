/**
 * Isometric projection (2:1). World positions are in tiles; one tile is 64 x 32 px on screen at zoom 1.
 * +x runs down-right on screen, +y runs down-left. Visible building faces are the +x face (right) and +y face (left).
 */
export const TW = 64, TH = 32;
export const sx = (x: number, y: number) => (x - y) * (TW / 2);
export const sy = (x: number, y: number) => (x + y) * (TH / 2);
export const toWorld = (px: number, py: number) => ({ x: py / TH + px / TW, y: py / TH - px / TW });

export type IsoDir = 'se' | 'sw' | 'ne' | 'nw';
export function dirFrom(dx: number, dy: number): IsoDir {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'se' : 'nw';
  return dy >= 0 ? 'sw' : 'ne';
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
