import * as THREE from 'three';
import { Kit, boardMesh, signDraw } from '../core/kit';
import { Nav, rect, type Pt, type Rect } from '../core/nav';
import { model, type ModelName } from '../core/models';
import { engine, Mover, type Level } from '../core/engine';
import { passer } from '../game/cast';

export const BOUNDS: Rect = { x0: -61, z0: -47, x1: 61, z1: 56 };
export const PLACES = {
  foodStand: { x: -45.2, z: 38.6 }, yardTruck: { x: -55.5, z: 33.5 }, yardStore: { x: -45.5, z: 33 }, yardGate: { x: -44, z: 42.2 },
  mentor: { x: 14.5, z: -25.8 }, school: { x: -17.5, z: -24.8 }, branch: { x: 50, z: -24.8 }, home: { x: -50, z: 1.8 }, buka: { x: 11.5, z: 1.6 }, hall: { x: 47.5, z: 4 }, stage: { x: 50, z: 10.2 }, board: { x: 41.6, z: 6 },
};
export const REPAIRS: { id: string; name: string; at: Pt; cost: number; energy: number; rep: number; icon: string; thanks: string }[] = [
  { id: 'borehole', name: 'Fix the borehole', at: { x: -18, z: 6 }, cost: 8000, energy: 14, rep: 20, icon: 'water', thanks: 'Clean water again! Now the children can go to school instead of fetching water.' },
  { id: 'lamp', name: 'Repair the street light', at: { x: -4, z: 14 }, cost: 5000, energy: 10, rep: 12, icon: 'bolt', thanks: 'I can keep my stall open in the evening now.' },
  { id: 'pothole', name: 'Fill the pothole', at: { x: 14, z: 17.2 }, cost: 6000, energy: 13, rep: 15, icon: 'tool', thanks: 'My keke will not break its axle here again!' },
  { id: 'bench', name: 'Rebuild the bus stop', at: { x: -26, z: -14 }, cost: 7000, energy: 12, rep: 15, icon: 'tool', thanks: 'Somewhere to sit, and shade. God bless you.' },
  { id: 'drain', name: 'Clear the market drain', at: { x: 27, z: 13.4 }, cost: 4000, energy: 12, rep: 12, icon: 'water', thanks: 'No more flooding when the rain comes.' },
];
export const HUNGRY: Pt[] = [{ x: -9, z: 11 }, { x: 28, z: -13.6 }, { x: -32.6, z: 9 }, { x: 5.6, z: 27 }, { x: 38, z: -13 }, { x: -7, z: -14 }, { x: 28, z: 26.5 }, { x: -38, z: 24 }];

export interface Town extends Level { car: THREE.Group; truck: THREE.Object3D; fixVisual: (id: string, on: boolean) => void; chairs: Pt[]; walkers: Mover[]; traffic: { obj: THREE.Object3D; path: Pt[]; i: number; v: number }[]; crates: THREE.Object3D[]; canopy: THREE.Object3D; seats: THREE.Object3D }

export function createTown(): Town {
  const root = new THREE.Group(); const solids: Rect[] = []; const covers: NonNullable<Level['covers']> = [];
  const solid = (x: number, z: number, w: number, d: number) => { solids.push(rect(x, z, w, d)); };

  // ---------- ground, roads and pavements ----------
  const g = new Kit();
  g.box(0, -0.5, 4, 190, 0.5, 170, '#8fc46f');
  const RX = [-35, 0, 35], RZ = [-20, 20, 48];
  for (const z of RZ) g.box(0, -0.02, z, 150, 0.05, 8, '#5b5a66');
  for (const x of RX) g.box(x, -0.018, 4, 8, 0.05, 130, '#5b5a66');
  const cols: [number, number][] = [[-61, -39], [-31, -4], [4, 31], [39, 61]], rows: [number, number][] = [[-47, -24], [-16, 16], [24, 44]];
  for (const [x0, x1] of cols) for (const [z0, z1] of rows) { g.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.07, z1 - z0, '#e3d6bd'); g.box((x0 + x1) / 2, 0.01, (z0 + z1) / 2, x1 - x0 - 4, 0.075, z1 - z0 - 4, '#9ccb79'); }
  for (const z of RZ) for (let x = -72; x < 72; x += 4) if (!RX.some(r => Math.abs(r - x - 1) < 6)) g.box(x + 1, 0.03, z, 1.8, 0.01, 0.16, '#f3ecd8');
  for (const x of RX) for (let z = -58; z < 66; z += 4) if (!RZ.some(r => Math.abs(r - z - 1) < 6)) g.box(x, 0.032, z + 1, 0.16, 0.01, 1.8, '#f3ecd8');
  for (const x of RX) for (const z of [-20, 20]) for (let i = -3; i <= 3; i++) { g.box(x + i * 1.05, 0.034, z - 5, 0.6, 0.01, 1.7, '#f3ecd8'); g.box(x + i * 1.05, 0.034, z + 5, 0.6, 0.01, 1.7, '#f3ecd8'); g.box(x - 5, 0.034, z + i * 1.05, 1.7, 0.01, 0.6, '#f3ecd8'); g.box(x + 5, 0.034, z + i * 1.05, 1.7, 0.01, 0.6, '#f3ecd8'); }
  // paths up to front doors
  for (const [x, z, w, d] of [[-17.5, -25, 5, 5], [14.5, -26, 4, 5], [50, -25, 5, 5], [-50, 8, 3, 13], [50, 10, 17, 10], [12, 4, 13, 7]] as const) g.box(x, 0.02, z, w, 0.078, d, '#d9c7a5');
  const ground = g.build({ shadow: false }); root.add(ground);

  // ---------- buildings ----------
  interface B { x: number; z: number; w: number; d: number; h: number; wall: string; trim: string; sign?: string; sub?: string; signBg?: string; slat?: boolean; roof?: string; door?: string; floors?: number }
  const building = (b: B) => {
    const k = new Kit(); const { x, z, w, d, h } = b; const f = z + d / 2, r = x + w / 2; const floors = b.floors ?? Math.max(1, Math.round(h / 3.4));
    k.box(x, 0, z, w, 0.35, d, '#8d8478'); k.box(x, 0.3, z, w - 0.1, h, d - 0.1, b.wall);
    k.box(x, h + 0.3, z, w + 0.5, 0.35, d + 0.5, b.trim); k.box(x, h + 0.62, z, w - 0.5, 0.06, d - 0.5, b.roof ?? '#c9bfae');
    if (b.slat) { k.slats(x - w * 0.29, 0.35, f, w * 0.36, h, 'x'); k.slats(x + w * 0.29, 0.35, f, w * 0.36, h, 'x'); k.trailing(x - w * 0.29, h - 0.2, f + 0.2, w * 0.34, 'x'); k.trailing(x + w * 0.29, h - 0.2, f + 0.2, w * 0.34, 'x'); }
    // door with a canopy
    k.box(x, 0.3, f + 0.02, 2.3, 2.7, 0.12, '#2d2a33'); k.box(x - 0.54, 0.35, f + 0.07, 0.98, 2.5, 0.08, b.door ?? '#9fd3e6'); k.box(x + 0.54, 0.35, f + 0.07, 0.98, 2.5, 0.08, b.door ?? '#9fd3e6'); k.box(x, 3.05, f + 0.7, 3.2, 0.14, 1.5, b.trim); k.box(x, 0, f + 0.6, 3, 0.12, 1.2, '#cfc6b6');
    for (let l = 0; l < floors; l++) {
      const y = 1.25 + l * (h / floors); if (y + 1.4 > h + 0.2) break;
      const win = (wx: number, wz: number, side: boolean) => { if (side) { k.box(wx + 0.02, y, wz, 0.1, 1.5, 1.7, '#2d2a33'); k.box(wx + 0.06, y + 0.1, wz, 0.08, 1.3, 1.5, '#aadcec'); } else { k.box(wx, y, wz + 0.02, 1.7, 1.5, 0.1, '#2d2a33'); k.box(wx, y + 0.1, wz + 0.06, 1.5, 1.3, 0.08, '#aadcec'); } };
      const nx = Math.floor(w / 3.2); for (let i = 0; i < nx; i++) { const wx = x - w / 2 + (i + 0.5) * (w / nx); if ((l === 0 && Math.abs(wx - x) < 2.4) || (b.slat && Math.abs(wx - x) > w * 0.1)) continue; win(wx, f, false); }
      const nz = Math.floor(d / 3.2); for (let i = 0; i < nz; i++) win(r, z - d / 2 + (i + 0.5) * (d / nz), true);
    }
    const mesh = k.build(); const grp = new THREE.Group(); grp.add(mesh);
    if (b.sign) { const sw = Math.min(w * 0.75, 9), s = boardMesh(sw, 1.35, signDraw(b.sign, b.signBg ?? '#3d1499', '#fff', b.sub), 90); s.position.set(x, h - 0.1 > 4.2 ? h - 0.25 : h + 1.25, f + 0.25); grp.add(s); }
    grp.name = b.sign ?? 'building'; root.add(grp); solid(x, z, w, d); covers.push({ mesh: grp, box: new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h + 0.8, z + d / 2)) });
  };
  building({ x: -17.5, z: -35.5, w: 22, d: 17, h: 7, wall: '#efe4d2', trim: '#6b3f9e', sign: 'Compass University', sub: 'The Well · The Market · The Workshop · The Bridge', slat: true });
  building({ x: 14.5, z: -34, w: 13, d: 12, h: 5.4, wall: '#d9d3c8', trim: '#8b2f6b', sign: 'People First Foundation', sub: 'Events that serve', signBg: '#8b2f6b', slat: true });
  building({ x: 26, z: -36, w: 6.5, d: 10, h: 9.5, wall: '#f0c98f', trim: '#a8562c' });
  building({ x: 50, z: -35.5, w: 18, d: 17, h: 6.4, wall: '#dcd6cb', trim: '#1f6f8b', sign: 'BrightPath Learning', sub: 'Education and edtech', signBg: '#1f6f8b', slat: true });
  building({ x: -50, z: -36, w: 15, d: 13, h: 6.5, wall: '#f4f6f4', trim: '#c64b4b', sign: 'City Health Centre', sub: 'Healthcare · opening later', signBg: '#c64b4b' });
  building({ x: -50, z: -3.5, w: 8, d: 8, h: 3.6, wall: '#f3d9a8', trim: '#b5552e', sign: 'Your room', signBg: '#b5552e', door: '#7a4a2a' });
  building({ x: -46, z: -12, w: 9, d: 5, h: 3.8, wall: '#cfe0c8', trim: '#6d7f63', door: '#7a4a2a' });
  building({ x: 47.5, z: -4.5, w: 15, d: 12, h: 5, wall: '#f1e3cf', trim: '#2f7d5b', sign: 'Community Hall', sub: 'Host events here', signBg: '#2f7d5b' });
  building({ x: 11.5, z: -4.5, w: 10, d: 7, h: 3.7, wall: '#ffd9a0', trim: '#d9543f', sign: "Iya Basira's Buka", signBg: '#d9543f', door: '#5b3a22' });
  building({ x: -45, z: 28.5, w: 11, d: 5.5, h: 4.4, wall: '#b8bcc4', trim: '#5b6472', sign: 'Loading Yard', signBg: '#5b6472', door: '#4b5563' });
  building({ x: 50, z: 33, w: 14, d: 11, h: 7.5, wall: '#dfe7ef', trim: '#2f5fb5', sign: 'Tech Hub', sub: 'Software · opening later', signBg: '#2f5fb5' });
  // ready-made city blocks behind and around
  const mb = (n: ModelName, x: number, z: number, s: number, ry = 0) => { const m = model(n, s, 'x'); m.position.set(x, 0, z); m.rotation.y = ry; root.add(m); const size = m.userData.size as THREE.Vector3; solid(x, z, size.x, size.z); covers.push({ mesh: m, box: new THREE.Box3(new THREE.Vector3(x - size.x / 2, 0, z - size.z / 2), new THREE.Vector3(x + size.x / 2, size.y, z + size.z / 2)) }); };
  mb('building_a', -24.5, 32, 8); mb('building_c', -14.5, 32, 8); mb('building_e', 11.5, 32.5, 8.5); mb('building_g', 23, 32.5, 8.5);
  for (const [n, x, z, s] of [['skyscraper_a', -36, -62, 13], ['skyscraper_c', -12, -64, 14], ['skyscraper_a', 12, -62, 12], ['skyscraper_c', 38, -63, 14], ['skyscraper_a', -76, -30, 13], ['skyscraper_c', -77, 0, 13], ['skyscraper_a', -76, 32, 12]] as const) { const m = model(n, s, 'x'); m.position.set(x, 0, z); root.add(m); }

  // ---------- park, market, hall yard, loading yard ----------
  const p = new Kit();
  p.cyl(-18, 0.05, 6, 3.1, 3.1, 0.06, '#d9c7a5', 26); solid(-18, 6, 1.4, 1.4);
  for (const [x, z, ry] of [[-24, 1, 0], [-12, 1, 0], [-24, 12, Math.PI], [-12, 12, Math.PI]] as const) { p.box(x, 0.4, z, 2, 0.1, 0.6, '#b9793f'); p.box(x, 0.5, z + (ry ? 0.28 : -0.28), 2, 0.5, 0.08, '#b9793f'); p.box(x - 0.8, 0, z, 0.1, 0.42, 0.5, '#3a353f'); p.box(x + 0.8, 0, z, 0.1, 0.42, 0.5, '#3a353f'); solid(x, z, 2, 0.6); }
  // buka seating
  for (const [x, z] of [[7.5, 4.6], [11.5, 5.8], [15.5, 4.6]] as const) { p.cyl(x, 0.68, z, 0.62, 0.62, 0.06, '#f6efe0', 18); p.cyl(x, 0, z, 0.07, 0.2, 0.7, '#5b5a66', 8); p.chair(x - 1, z, Math.PI / 2, '#d9543f'); p.chair(x + 1, z, -Math.PI / 2, '#d9543f'); solid(x, z, 1.1, 1.1); }
  // market stalls
  const stall = (x: number, z: number, c: string, goods: string[]) => { for (const sx of [-1.3, 1.3]) for (const sz of [-0.8, 0.8]) p.box(x + sx, 0, z + sz, 0.09, 2.3, 0.09, '#7a5a3a'); for (let i = 0; i < 6; i++) p.box(x - 1.45 + i * 0.58, 2.3, z, 0.58, 0.1, 2.3, i % 2 ? '#fff6e6' : c); p.box(x, 0, z, 2.6, 0.85, 1.2, '#c98a4e'); for (let i = 0; i < 12; i++) p.ball(x - 1.05 + (i % 6) * 0.42, 0.98, z - 0.28 + Math.floor(i / 6) * 0.55, 0.17, goods[i % goods.length], [1, 1, 1], 7); solid(x, z, 2.7, 1.7); };
  stall(21, -9, '#d9543f', ['#e5484d', '#e5484d', '#f2b431']); stall(25.5, -9, '#2f7d5b', ['#4f9d5b', '#7fbf5a']); stall(21, -2, '#2f5fb5', ['#f2b431', '#ef8a3c']); stall(25.5, -2, '#8b2f6b', ['#7b4fc9', '#e5484d', '#f2d7a0']); stall(21, 5, '#ef8a2c', ['#8a5533', '#d9a441']);
  // the food stand by the loading yard
  stall(-42.6, 38.4, '#6225e6', ['#ef6a3c', '#fff3dc', '#ffd34d']);
  // event ground: canopy, board and chairs
  const seatK = new Kit(); const chairs: Pt[] = []; for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const x = 45.8 + c * 1.7, z = 11.2 + r * 1.5; seatK.chair(x, z, Math.PI, '#f6f3ea'); chairs.push({ x, z }); }
  for (const [x, z] of [[43.8, 7.2], [53.6, 7.2], [43.8, 14.2], [53.6, 14.2]] as const) p.box(x, 0, z, 0.12, 3, 0.12, '#e9e1d3');
  p.box(48.7, 0, 7.3, 3.4, 0.6, 0.12, '#7a5a3a'); p.box(48.7, 0.6, 7.3, 3.4, 1.8, 0.1, '#1f6f5b'); solid(48.7, 7.3, 3.4, 0.3);
  p.box(41.6, 0, 4.6, 0.12, 2.6, 0.12, '#7a5a3a'); p.box(41.6, 1, 4.6, 2.2, 1.5, 0.12, '#c98a4e'); p.box(41.6, 1.1, 4.67, 2, 1.3, 0.04, '#fff6e6'); for (let i = 0; i < 4; i++) p.box(40.95 + i * 0.43, 1.3 + (i % 2) * 0.4, 4.7, 0.34, 0.42, 0.02, ['#ffd34d', '#cfe8ff', '#ffc9c9', '#d8f5e6'][i]); solid(41.6, 4.6, 2.2, 0.4);
  // loading yard fence
  for (let i = 0; i < 7; i++) { p.box(-60.6, 0, 26 + i * 2.6, 0.14, 1.7, 0.14, '#5b6472'); } p.box(-60.6, 0.5, 34, 0.07, 0.12, 16, '#8d97a5'); p.box(-60.6, 1.3, 34, 0.07, 0.12, 16, '#8d97a5');
  p.box(-45.5, 0.06, 32.3, 3.6, 0.05, 1.8, '#f2c94c');
  // plants by doors
  for (const [x, z] of [[-20.6, -26], [-14.4, -26], [11.4, -27], [17.6, -27], [46.8, -26], [53.2, -26], [-52.4, 1.3], [44.2, 2.4], [8.6, -0.2]] as const) { p.plant(x, z, 1.25, 0.07); solid(x, z, 0.6, 0.6); }
  root.add(p.build()); const seats = seatK.build(); root.add(seats);
  const can = new Kit(); can.add(new THREE.ConeGeometry(7.6, 1.8, 4), [48.7, 3.9, 10.7], '#fff6e6', { ry: Math.PI / 4 }, [1, 1, 0.75]); const canopy = can.build(); root.add(canopy); covers.push({ mesh: canopy, box: new THREE.Box3(new THREE.Vector3(43.5, 2.9, 6.8), new THREE.Vector3(54, 5, 14.6)) });

  // trees
  const tr: [ModelName, number, number, number][] = [['tree_oak', -28, -12, 5], ['tree_fat', -7.5, 5, 4.6], ['tree_oak', -29, 13, 5.2], ['tree_fat', -28.5, 4, 4.4], ['tree_palm', -30, -26.5, 6.5], ['tree_palm', -5, -26.5, 6.5], ['tree_palm', 5.6, -26.5, 6.2], ['tree_palm', 30, -26, 6.2], ['tree_palm', 40.5, -26, 6.5], ['tree_palm', 59.5, -26, 6.5], ['tree_oak', -58, 5, 5], ['tree_fat', -42, 6, 4.4], ['tree_oak', 58.5, 3, 5], ['tree_fat', 29, 9, 4.2], ['tree_oak', -7, 41, 4.8], ['tree_fat', -28.5, 41, 4.6], ['tree_oak', 28.5, 41, 4.8], ['tree_fat', 6, 41.5, 4.5], ['tree_palm', 41, 41, 6], ['tree_palm', 59, 41, 6], ['tree_oak', -58, -26, 5]];
  for (const [n, x, z, h] of tr) { const m = model(n, h); m.position.set(x, 0.05, z); m.rotation.y = x * 3; root.add(m); solid(x, z, 0.8, 0.8); covers.push({ mesh: m, box: new THREE.Box3(new THREE.Vector3(x - 1.3, 1.2, z - 1.3), new THREE.Vector3(x + 1.3, h, z + 1.3)) }); }
  for (let i = 0; i < 34; i++) { const m = model(i % 3 ? 'tree_oak' : 'tree_fat', 4 + (i % 4)); m.position.set(-70 + i * 4.4, 0, 59 + (i % 3) * 4); root.add(m); }
  for (const [x, z] of [[-26, 8], [-10, 3], [-22, 13.2], [-56, 6], [-44, 2], [31, 0], [18, 13], [55, 0.5], [-20, 26], [18, 26]] as const) { const m = model('bush_large', 0.9); m.position.set(x, 0.05, z); root.add(m); }
  for (let i = 0; i < 26; i++) { const m = model('flower_red', 0.45); m.position.set(-29 + ((i * 7.3) % 24), 0.07, -10 + ((i * 5.1) % 9)); root.add(m); }

  // ---------- things to repair: before and after ----------
  const vis: Record<string, { off: THREE.Object3D; on: THREE.Object3D }> = {};
  const pair = (id: string, off: (k: Kit) => void, on: (k: Kit) => void, extra?: THREE.Object3D) => { const a = new Kit(), b = new Kit(); off(a); on(b); const A = new THREE.Group(), B = new THREE.Group(); A.add(a.build()); B.add(b.build()); if (extra) B.add(extra); root.add(A, B); B.visible = false; vis[id] = { off: A, on: B }; };
  const pump = (k: Kit, c: string, tilt: number) => { k.cyl(-18, 0.1, 6, 0.75, 0.8, 0.3, '#b9b2a6', 18); k.cyl(-18, 0.4, 6, 0.14, 0.16, 1.1, c, 10); k.box(-17.6, 1.2, 6, 0.9, 0.09, 0.09, c, { rz: tilt }); k.box(-18.3, 1.1, 6, 0.4, 0.09, 0.09, c); };
  pair('borehole', k => { pump(k, '#8a5a3c', -0.5); k.box(-19.2, 0.1, 6.6, 0.8, 0.05, 0.3, '#7a5a3a', { ry: 0.6 }); }, k => { pump(k, '#2f9bd8', 0.25); k.cyl(-18.48, 0.1, 6, 0.05, 0.05, 1, '#8fd8f5', 8); k.cyl(-18.48, 0.12, 6, 0.4, 0.4, 0.06, '#5fbfe8', 14); });
  const post = (k: Kit) => { k.cyl(-4.7, 0, 14, 0.08, 0.12, 5, '#4b4856', 10); k.box(-4.2, 4.9, 14, 1.2, 0.1, 0.12, '#4b4856'); };
  const glow = new THREE.PointLight('#ffd98a', 26, 13); glow.position.set(-3.7, 4.5, 14);
  pair('lamp', k => { post(k); k.box(-3.7, 4.6, 14, 0.5, 0.16, 0.26, '#6b6178', { rz: -0.5 }); }, k => { post(k); k.box(-3.7, 4.76, 14, 0.5, 0.14, 0.26, '#fff0b8'); }, glow);
  pair('pothole', k => { k.cyl(14, 0.025, 19, 1.5, 1.5, 0.02, '#3b3a44', 9); k.cyl(14.2, 0.03, 19, 1, 1, 0.025, '#7a6a52', 8); k.box(12.8, 0, 18.2, 0.4, 0.6, 0.1, '#ef8a2c'); }, k => { k.cyl(14, 0.025, 19, 1.6, 1.6, 0.025, '#6b6a77', 14); });
  pair('bench', k => { k.box(-26, 0.05, -14.9, 1.8, 0.1, 0.5, '#8a5a35', { rz: 0.16 }); k.box(-25, 0, -15.2, 0.1, 1.8, 0.1, '#5b5a66', { rz: 0.4 }); }, k => { for (const x of [-27.3, -24.7]) k.box(x, 0, -15.4, 0.12, 2.6, 0.12, '#2f5fb5'); k.box(-26, 2.6, -15, 3.2, 0.12, 1.7, '#2f5fb5'); k.box(-26, 0.45, -15.1, 2.3, 0.1, 0.5, '#c98a4e'); k.box(-26, 0.05, -15.1, 0.1, 0.4, 0.4, '#3a353f'); k.box(-26, 1.2, -15.45, 2.3, 0.9, 0.05, '#ffd34d'); }); solid(-26, -15.2, 2.6, 0.6);
  pair('drain', k => { k.box(27, 0.075, 14.7, 4, 0.03, 0.7, '#5b6b4a'); for (let i = 0; i < 9; i++) k.box(25.4 + i * 0.4, 0.1, 14.7 + ((i * 3) % 5 - 2) * 0.1, 0.26, 0.16, 0.2, ['#d9543f', '#cfe8ff', '#f2b431'][i % 3], { ry: i }); }, k => { k.box(27, 0.075, 14.7, 4, 0.03, 0.7, '#6fb9d8'); for (let i = 0; i < 9; i++) k.box(25.2 + i * 0.45, 0.1, 14.7, 0.12, 0.05, 0.8, '#5b5a66'); });

  // ---------- vehicles ----------
  const car = model('suv', 4.3, 'z'); car.position.set(18.5, 0, -22.3); root.add(car); car.visible = false;
  const truck = model('truck', 5.6, 'z'); truck.position.set(-57, 0, 30); truck.rotation.y = Math.PI; root.add(truck); solid(-57, 30, 2.8, 5.8);
  const crates = [0, 1, 2, 3].map(i => { const c = model('crate', 0.55); c.position.set(-56.6 + (i % 2) * 0.75, i > 1 ? 0.6 : 0.05, 33.4); root.add(c); return c; });
  const traffic: Town['traffic'] = []; const loops: Pt[][] = [
    [{ x: -33, z: -18 }, { x: -33, z: 18 }, { x: 33, z: 18 }, { x: 33, z: -18 }], [{ x: -37, z: 22 }, { x: -37, z: -22 }, { x: 37, z: -22 }, { x: 37, z: 22 }], [{ x: -2, z: 22 }, { x: -2, z: 46 }, { x: -37, z: 46 }, { x: -37, z: 22 }],
  ];
  (['taxi', 'sedan', 'van'] as const).forEach((n, i) => { const o = model(n, n === 'van' ? 4.8 : 4, 'z'); const l = loops[i]; o.position.set(l[0].x, 0, l[0].z); root.add(o); traffic.push({ obj: o, path: l, i: 1, v: 0 }); });

  const nav = new Nav(BOUNDS, solids, 0.5, 0.35); const people: Mover[] = []; const walkers: Mover[] = [];
  const pave = (): Pt => { const c = cols[(Math.random() * 4) | 0], r = rows[(Math.random() * 3) | 0]; const side = (Math.random() * 4) | 0; const x = c[0] + 1 + Math.random() * (c[1] - c[0] - 2), z = r[0] + 1 + Math.random() * (r[1] - r[0] - 2); return side === 0 ? { x, z: r[1] - 1 } : side === 1 ? { x, z: r[0] + 1 } : side === 2 ? { x: c[0] + 1, z } : { x: c[1] - 1, z }; };
  for (let i = 0; i < 8; i++) { const m = new Mover(passer(i), pave(), nav); m.speed = 1.1 + (i % 4) * 0.13; m.id = 'walk' + i; people.push(m); walkers.push(m); root.add(m.p.group); }
  const rest = new Map<Mover, number>();

  const level: Town = {
    name: 'town', root, nav, spawn: { x: -50, z: 36 }, spots: [], people, dist: 27, sky: '#bfe3ee', covers, car, truck, chairs, walkers, traffic, crates, canopy, seats,
    fixVisual: (id, on) => { vis[id].off.visible = !on; vis[id].on.visible = on; },
    update: dt => {
      for (const w of walkers) if (!w.path.length && !w.locked) { const t = (rest.get(w) ?? Math.random() * 6) - dt; rest.set(w, t); if (t <= 0) { rest.set(w, 2 + Math.random() * 7); w.go(pave()); } }
      const pl = engine.playerAt();
      for (const t of traffic) {
        const o = t.obj.position, a = t.path[t.i], dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz); if (d < 1.5) { t.i = (t.i + 1) % t.path.length; continue; }
        const h = Math.atan2(dx, dz); let dh = h - t.obj.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); t.obj.rotation.y += dh * Math.min(1, dt * 4);
        const ahead = (q: Pt, r: number) => { const vx = q.x - o.x, vz = q.z - o.z, f = (vx * dx + vz * dz) / d; return f > 0 && f < 8 && Math.abs((vx * dz - vz * dx) / d) < r; };
        const block = ahead(pl, 1.9) || (car.visible && !engine.vehicle && ahead({ x: car.position.x, z: car.position.z }, 1.9)) || traffic.some(q => q !== t && ahead({ x: q.obj.position.x, z: q.obj.position.z }, 1.7)) || walkers.some(w => Math.abs(w.p.pos.x - o.x) < 9 && Math.abs(w.p.pos.z - o.z) < 9 && ahead(w.at, 1.4));
        const goal = block ? 0 : d < 7 ? 3.5 : 7; t.v += (goal - t.v) * Math.min(1, dt * (block ? 6 : 1.5)); o.x += (dx / d) * t.v * dt; o.z += (dz / d) * t.v * dt;
      }
    },
  };
  return level;
}
