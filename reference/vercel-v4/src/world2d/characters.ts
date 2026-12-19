// Generated character sprite sheets: 5 drawn directions (SW/W/NW are mirrors) × 6 frames.
import { Rectangle, Texture, Assets } from 'pixi.js';
import { characterAsset } from './refinedAssets';

export const DIRS5 = ['S', 'SE', 'E', 'NE', 'N'] as const;
export type Dir5 = (typeof DIRS5)[number];
export type Dir8 = Dir5 | 'SW' | 'W' | 'NW';

export interface CharMeta {
  id: string;
  name: string;
  cell: { w: number; h: number };
  feet: { x: number; y: number };
  dirs: Dir8[];
  framesPerDirection?: number;
  figureHeight?: number;
  fps?: { idle: number; walk: number };
  anims: { idle: number[]; walk: number[] };
  head: Record<Dir5, { x: number; y: number }[]> & Partial<Record<'SW' | 'W' | 'NW', { x: number; y: number }[]>>;
}

export interface CharSheet {
  meta: CharMeta;
  frames: Record<Dir5, Texture[]> & Partial<Record<'SW' | 'W' | 'NW', Texture[]>>;
}

const BASE = '/assets/generated/characters/';
const sheets = new Map<string, Promise<CharSheet>>();

export function loadCharacter(base: string): Promise<CharSheet> {
  let p = sheets.get(base);
  if (!p) {
    p = (async () => {
      const asset = characterAsset(base);
      const meta = (await (await fetch(`${BASE}${asset}.json`)).json()) as CharMeta;
      const tex = (await Assets.load(`${BASE}${asset}.webp`)) as Texture;
      const frames = {} as CharSheet['frames'];
      const columns = meta.framesPerDirection ?? tex.width / meta.cell.w;
      if (!Number.isInteger(columns) || columns < 1 || tex.width !== columns * meta.cell.w || tex.height !== meta.dirs.length * meta.cell.h) throw new Error(`Invalid character atlas dimensions: ${asset}`);
      if ([...meta.anims.idle, ...meta.anims.walk].some(index => !Number.isInteger(index) || index < 0 || index >= columns)) throw new Error(`Character animation index outside atlas: ${asset}`);
      meta.dirs.forEach((d, row) => {
        frames[d] = Array.from({ length: columns }, (_, col) => new Texture({ source: tex.source, frame: new Rectangle(col * meta.cell.w, row * meta.cell.h, meta.cell.w, meta.cell.h) }));
      });
      return { meta, frames };
    })();
    sheets.set(base, p);
    p.catch(() => sheets.delete(base));
  }
  return p;
}

/**
 * Picks the drawn row and mirroring for a movement direction given in tile space
 * (radians, x east / y south), using the isometric screen direction.
 */
export function facing(dir: number): { row: Dir5; flip: boolean } {
  const sx = Math.cos(dir) - Math.sin(dir);
  const sy = (Math.cos(dir) + Math.sin(dir)) * 0.577;
  const a = (Math.atan2(sy, sx) * 180) / Math.PI; // 0 = right, 90 = down
  const sector = Math.round(a / 45); // -4..4
  switch (sector) {
    case 2:
      return { row: 'S', flip: false };
    case 1:
      return { row: 'SE', flip: false };
    case 0:
      return { row: 'E', flip: false };
    case -1:
      return { row: 'NE', flip: false };
    case -2:
      return { row: 'N', flip: false };
    case -3:
      return { row: 'NE', flip: true }; // NW
    case 3:
      return { row: 'SE', flip: true }; // SW
    default:
      return { row: 'E', flip: true }; // W
  }
}

const portraits = new Map<string, Promise<string>>();

/** A square head-and-shoulders portrait cut from the front-facing idle frame. */
export function characterPortrait(base: string, size = 128): Promise<string> {
  const key = `${base}|${size}`;
  let p = portraits.get(key);
  if (!p) {
    p = (async () => {
      const asset = characterAsset(base);
      const meta = (await (await fetch(`${BASE}${asset}.json`)).json()) as CharMeta;
      const img = new Image();
      img.src = `${BASE}${asset}.webp`;
      await img.decode();
      const head = meta.head.S[0];
      const side = Math.round(meta.cell.h * 0.32);
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, head.x - side / 2, head.y - side * 0.42, side, side, 0, 0, size, size);
      return c.toDataURL('image/png');
    })();
    portraits.set(key, p);
    p.catch(() => portraits.delete(key));
  }
  return p;
}

/** Full-body image of the front-facing idle frame. */
export function characterFull(base: string): Promise<string> {
  const key = `${base}|full`;
  let p = portraits.get(key);
  if (!p) {
    p = (async () => {
      const asset = characterAsset(base);
      const meta = (await (await fetch(`${BASE}${asset}.json`)).json()) as CharMeta;
      const img = new Image();
      img.src = `${BASE}${asset}.webp`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = meta.cell.w;
      c.height = meta.cell.h;
      c.getContext('2d')!.drawImage(img, 0, 0, meta.cell.w, meta.cell.h, 0, 0, meta.cell.w, meta.cell.h);
      return c.toDataURL('image/png');
    })();
    portraits.set(key, p);
  }
  return p;
}
