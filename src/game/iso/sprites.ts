/**
 * Layered people sprites rendered from the 3D blockout (tools/blockout).
 * One shared base body; each look is a stack of layers (skin, face, hair, hat, top, legs, shoes, prop)
 * drawn on the same frames. Layers are neutral grey and tinted here, so skin tone, hair colour and
 * uniform colour are just tints. Each layer was rendered with the others as invisible occluders,
 * so stacking them in any order gives correct overlap.
 *
 * Composited frames are cached per look, so each frame is tinted once.
 */
import type { Look } from '../types';
import { SKIN_TONES, HAIR_COLORS, HAIR_STYLES, outfitById, PLAYER_PRESETS } from '../data/looks';

export type Dir8 = 's' | 'se' | 'e' | 'ne' | 'n' | 'nw' | 'w' | 'sw';
export type Anim = 'idle' | 'walk' | 'work' | 'talk' | 'wave' | 'carry' | 'carryidle' | 'sit' | 'sitwork' | 'tired' | 'phone' | 'cheer';
type Rect = [number, number, number, number, number, number]; // atlas x, y, w, h, offset x, offset y in cell
interface Combo { spec: { body?: string; hair?: string; hat?: string; imported?: boolean }; layers: string[]; frames: Record<string, Record<string, Record<string, Rect>[]>>; untinted?: boolean }
interface Manifest { cell: { w: number; h: number; footX: number; footY: number }; fps: Record<string, number>; combos: Record<string, Combo> }

const BASE = '/assets/arena/people/';
const ORDER = ['back', 'char', 'shoes', 'legs', 'top', 'skin', 'face', 'hair', 'hat', 'prop'];
const UNTINTED = new Set(['face', 'prop']);
const MIRROR: Partial<Record<Dir8, Dir8>> = { sw: 'se', w: 'e', nw: 'ne' };

let manifest: Manifest | null = null;
const atlases = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<void>>();

export async function loadPeople() {
  if (manifest) return;
  try {
    const res = await fetch(BASE + 'people.json', { cache: 'no-cache' });
    if (res.ok) manifest = await res.json();
  } catch { /* fall back to procedural people */ }
}
export const peopleReady = () => !!manifest;

function ensureCombo(id: string) {
  if (!manifest || pending.has(id)) return;
  const c = manifest.combos[id]; if (!c) return;
  pending.set(id, Promise.all(c.layers.map(l => new Promise<void>(resolve => {
    const img = new Image();
    img.onload = () => { atlases.set(id + '/' + l, img); resolve(); };
    img.onerror = () => resolve();
    img.src = BASE + id + '/' + l + '.webp';
  }))).then(() => { window.dispatchEvent(new Event('arena:people')); }));
}
const comboLoaded = (id: string) => manifest?.combos[id]?.layers.every(l => atlases.has(id + '/' + l)) ?? false;

/** Which rendered body + hair combination, and the tints, for a look. */
export function lookToCombo(look: Look): { id: string; tints: Record<string, string> } {
  if (look.sprite && manifest?.combos[look.sprite]) return { id: look.sprite, tints: {} };
  if (look.sprite && manifest) {
    // a painted character that isn't delivered yet: stand in with one of the four players' sheets
    let h = 0; for (const c of look.sprite) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const pool = PLAYER_PRESETS.filter(p => p.body === look.body && manifest!.combos[p.sprite]);
    if (pool.length) return { id: pool[h % pool.length].sprite, tints: {} };
  }
  const o = outfitById(look.outfit);
  const hair = HAIR_STYLES[look.hair]?.id ?? 'lowcut';
  const b = look.body === 'b';
  let id: string;
  const uniformCap = o.id === 'security';
  if (uniformCap) id = b ? 'b_puff' : 'a_cap';
  else if (b) id = ({ lowcut: 'b_puff', afro: 'b_afro', braids: 'b_braids', cornrows: 'b_braids', locs: 'b_long', bun: 'b_puff', gele: 'b_gele', hijab: 'b_hijab' } as Record<string, string>)[hair] ?? 'b_long';
  else id = ({ lowcut: 'a_lowcut', afro: 'a_afro', braids: 'a_native', cornrows: 'a_lowcut', locs: 'a_native', bun: 'a_lowcut', gele: 'a_lowcut', hijab: 'a_lowcut' } as Record<string, string>)[hair] ?? 'a_lowcut';
  const hairTint = hair === 'gele' && b ? '#7b3fe4' : hair === 'hijab' && b ? '#1f8a70' : HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0];
  const robe = o.style === 'kaftan' || o.style === 'agbada';
  return {
    id,
    tints: {
      skin: SKIN_TONES[look.skin] ?? SKIN_TONES[3],
      hair: hairTint,
      top: o.top,
      legs: robe ? o.top : o.bottom,
      shoes: robe ? '#6b4a2e' : '#2b2433',
      hat: o.top,
    },
  };
}

// ---------- cache of composited frames ----------
const MAX_CACHE = 1400;
const cache = new Map<string, HTMLCanvasElement>();
const tmp = document.createElement('canvas');
const tctx = tmp.getContext('2d')!;

function composite(comboId: string, tints: Record<string, string>, anim: string, dir: string, f: number): HTMLCanvasElement | null {
  const c = manifest!.combos[comboId];
  const fr = c.frames[anim]?.[dir]?.[f]; if (!fr) return null;
  const { w, h } = manifest!.cell;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const o = out.getContext('2d')!;
  for (const layer of ORDER) {
    const r = fr[layer]; if (!r) continue;
    const img = atlases.get(comboId + '/' + layer); if (!img) continue;
    const [ax, ay, rw, rh, ox, oy] = r;
    if (c.untinted || UNTINTED.has(layer) || !tints[layer]) { o.drawImage(img, ax, ay, rw, rh, ox, oy, rw, rh); continue; }
    // tint: multiply the grey layer by the colour, keep the layer's alpha
    tmp.width = rw; tmp.height = rh;
    tctx.globalCompositeOperation = 'source-over';
    tctx.drawImage(img, ax, ay, rw, rh, 0, 0, rw, rh);
    tctx.globalCompositeOperation = 'multiply';
    tctx.fillStyle = tints[layer]; tctx.fillRect(0, 0, rw, rh);
    tctx.globalCompositeOperation = 'destination-in';
    tctx.drawImage(img, ax, ay, rw, rh, 0, 0, rw, rh);
    o.drawImage(tmp, ox, oy);
  }
  return out;
}

/** For sheets with only a walk cycle: the walk frame that looks most like standing still
 *  (feet closest together = the narrowest frame), per direction. */
const standCache = new Map<string, number>();
function standFrame(id: string, dir: string): number {
  const k = id + '|' + dir; const hit = standCache.get(k); if (hit !== undefined) return hit;
  const frames = manifest!.combos[id].frames.walk?.[dir] ?? [];
  let best = 0, bw = Infinity;
  frames.forEach((fr, i) => {
    let x0 = Infinity, x1 = -Infinity;
    for (const r of Object.values(fr)) { if (!r) continue; x0 = Math.min(x0, r[4]); x1 = Math.max(x1, r[4] + r[2]); }
    if (x1 - x0 < bw) { bw = x1 - x0; best = i; }
  });
  standCache.set(k, best); return best;
}

export function animFrames(anim: Anim) {
  if (!manifest) return 1;
  const c = Object.values(manifest.combos)[0];
  return c?.frames[anim]?.s?.length ?? 1;
}

/**
 * Draws a person from the layered sprites. Returns false if the sprites are not ready yet
 * (the caller then draws the procedural fallback).
 * frame: a float; the integer part picks the frame (wrapped).
 */
export function drawSpritePerson(ctx: CanvasRenderingContext2D, look: Look, px: number, py: number, dir: Dir8, anim: Anim, frame: number, scale = 1): boolean {
  if (!manifest) return false;
  const { id, tints } = lookToCombo(look);
  ensureCombo(id);
  if (!comboLoaded(id)) return false;
  const src = MIRROR[dir] ?? dir;
  const flip = !!MIRROR[dir];
  const all = manifest.combos[id].frames;
  let use: string = anim;
  if (!all[use]?.[src]?.length) { use = anim === 'carry' ? 'walk' : 'idle'; if (!all[use]?.[src]?.length) { use = 'walk'; frame = standFrame(id, src); } }
  anim = use as Anim;
  const frames = all[anim]?.[src];
  if (!frames?.length) return false;
  const f = ((Math.floor(frame) % frames.length) + frames.length) % frames.length;
  const key = id + '|' + Object.values(tints).join('') + '|' + anim + '|' + src + '|' + f;
  let can = cache.get(key);
  if (!can) {
    can = composite(id, tints, anim, src, f) ?? undefined;
    if (!can) return false;
    cache.set(key, can);
    if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value as string);
  } else { cache.delete(key); cache.set(key, can); }
  const { w, h, footX, footY } = manifest.cell;
  const s = 0.4 * scale;
  // contact shadow
  if (scale < 3) ctx.fillStyle = 'rgba(28,22,44,0.28)';
  if (scale < 3) { ctx.beginPath(); ctx.ellipse(px, py, 14 * scale, 6.5 * scale, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.save();
  ctx.translate(px, py);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(can, -footX * s, -footY * s, w * s, h * s);
  ctx.restore();
  return true;
}

export const fpsOf = (anim: Anim) => manifest?.fps?.[anim] ?? 8;
