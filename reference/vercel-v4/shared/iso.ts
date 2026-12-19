// The isometric projection shared by the bake (three.js) and the 2D sprite engine.
// Camera looks along (-1,-1,-1): true isometric. World units: x east, y south (tile
// coords), h up. PX is how many pixels one world unit spans in baked art.
import type { Prop } from './map.js';

export const PX = 64;
const S2 = Math.SQRT2;
const S6 = Math.sqrt(6);

/** Screen offset (pixels, y down) of a world point relative to the world origin. */
export function project(x: number, y: number, h = 0): { sx: number; sy: number } {
  return { sx: ((x - y) / S2) * PX, sy: ((x + y - 2 * h) / S6) * PX };
}

/** Ground point (h = 0) under a screen offset. */
export function unproject(sx: number, sy: number): { x: number; y: number } {
  const a = (sx / PX) * S2; // x - y
  const b = (sy / PX) * S6; // x + y
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Pixel height of one world unit of height on screen. */
export const PX_PER_HEIGHT = (2 / S6) * PX;

/** Identifies a unique rendered look of a prop (model, turn, scale, footprint, tint). */
export function propKey(p: Prop): string {
  // dot-free so it is safe as a file name
  return [p.m.replace(':', '_'), p.r ?? 0, p.s ?? 1, p.w ?? 1, p.h ?? 1, (p.color ?? '').replace('#', ''), p.e ?? 0].join('-').replace(/\./g, 'p');
}

/** Props baked into the ground image instead of standing as sprites (flat things only). */
export function isGroundProp(p: Prop): boolean {
  return p.m === 'p:water' || p.m.startsWith('f:rug') || p.m === 'n:lily_large';
}

/** Signs, boards, booths and the fountain carry meaning, so the AI restyle leaves them alone. */
export function keepOriginalArt(key: string): boolean {
  return key.startsWith('p_');
}

/** Painter's order: things further back (smaller x + y) draw first. */
export function depthOf(x: number, y: number): number {
  return x + y;
}

export interface MapArtMeta {
  map: string;
  px: number;
  width: number;
  height: number;
  origin: { x: number; y: number }; // pixel of world (0,0,0) in the full ground image
  tile: number;
  tiles: { file: string; col: number; row: number; w: number; h: number }[];
  sprites: Record<string, { file: string; w: number; h: number; ax: number; ay: number }>;
}

/** The brand palette changed after baking; resolve that known legacy board variant explicitly. */
export function spriteForProp(art: MapArtMeta, prop: Prop) {
  const key = propKey(prop);
  return art.sprites[key] ?? (prop.m === 'p:board' && prop.color === '#5C6AD6'
    ? art.sprites[propKey({ ...prop, color: '#5B3BF0' })]
    : undefined);
}

