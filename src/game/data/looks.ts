import type { Look } from '../types';
export const SKIN_TONES = ['#f1c9a5', '#d9a47a', '#b97a4f', '#965c38', '#6f4126', '#4a2a18'];
export const HAIR_COLORS = ['#1b1210', '#3b2418', '#6b3f22', '#b9822f', '#5b2a86', '#d3d3d3'];

export interface HairStyle { id: string; name: string }
export const HAIR_STYLES: HairStyle[] = [
  { id: 'lowcut', name: 'Low cut' },
  { id: 'afro', name: 'Afro' },
  { id: 'braids', name: 'Box braids' },
  { id: 'cornrows', name: 'Cornrows' },
  { id: 'locs', name: 'Locs' },
  { id: 'bun', name: 'Puff bun' },
  { id: 'gele', name: 'Head wrap' },
  { id: 'hijab', name: 'Hijab' },
];

export interface Outfit { id: string; name: string; top: string; bottom: string; accent: string; style: 'tee' | 'hoodie' | 'kaftan' | 'ankara' | 'blazer' | 'agbada' | 'uniform' | 'designer'; starter?: boolean }
export const OUTFITS: Outfit[] = [
  { id: 'tee_purple', name: 'Purple tee and jeans', top: '#6d3cf0', bottom: '#2c3e66', accent: '#ffffff', style: 'tee', starter: true },
  { id: 'tee_green', name: 'Green tee and jeans', top: '#1f9d63', bottom: '#2c3e66', accent: '#ffffff', style: 'tee', starter: true },
  { id: 'hoodie', name: 'Grey hoodie', top: '#8a8f99', bottom: '#2b2b33', accent: '#f29200', style: 'hoodie', starter: true },
  { id: 'kaftan', name: 'Simple kaftan', top: '#f2b544', bottom: '#f2b544', accent: '#a65f00', style: 'kaftan', starter: true },
  { id: 'ankara', name: 'Ankara shirt', top: '#e0542f', bottom: '#2b2b33', accent: '#ffd34d', style: 'ankara' },
  { id: 'blazer', name: 'Work blazer', top: '#24324f', bottom: '#24324f', accent: '#ffffff', style: 'blazer' },
  { id: 'agbada', name: 'Agbada', top: '#e9e1f7', bottom: '#e9e1f7', accent: '#6225e6', style: 'agbada' },
  { id: 'designer', name: 'Designer drip', top: '#111111', bottom: '#e9e1f7', accent: '#f2c94c', style: 'designer' },
  { id: 'security', name: 'Security uniform', top: '#1e3a5f', bottom: '#1b2a40', accent: '#f2c94c', style: 'uniform' },
  { id: 'teacher', name: 'Teacher\'s smart wear', top: '#f6f1e6', bottom: '#5a4a3a', accent: '#6225e6', style: 'blazer' },
];
export const outfitById = (id: string) => OUTFITS.find(o => o.id === id) ?? OUTFITS[0];

/** MVP: fixed, hand-painted characters (imported sheets in public/assets/arena/people). */
export const PLAYER_PRESETS: { sprite: string; name: string; body: 'a' | 'b'; skin: number }[] = [
  { sprite: 'kene', name: 'Green shirt', body: 'a', skin: 4 },
  { sprite: 'tobi', name: 'Orange jacket', body: 'a', skin: 3 },
  { sprite: 'amara', name: 'Braids', body: 'b', skin: 3 },
  { sprite: 'zainab', name: 'Hijab', body: 'b', skin: 2 },
];

/** MVP: everyone in the world is one of the four painted characters (matched to body build). */
export function withPreset(look: Look, seed: string | number): Look {
  if (look.sprite) return look;
  let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = PLAYER_PRESETS.filter(p => p.body === look.body);
  const p = (pool.length ? pool : PLAYER_PRESETS)[h % (pool.length || PLAYER_PRESETS.length)];
  return { ...look, sprite: p.sprite };
}
