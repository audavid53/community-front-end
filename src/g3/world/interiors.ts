import * as THREE from 'three';
import { Kit, boardMesh } from '../core/kit';
import { Nav, rect, type Pt, type Rect } from '../core/nav';
import type { Level } from '../core/engine';

// Rooms are open on the two sides facing the camera. Style: terrazzo, wood slats, raw concrete,
// black window frames and a lot of plants.
function shell(W: number, D: number, H = 3.2) {
  const k = new Kit(), glass = new Kit(), floor = new Kit(); const solids: Rect[] = [];
  floor.box(W / 2, -0.35, D / 2, W + 0.5, 0.34, D + 0.5, '#77737c'); floor.box(W / 2, -0.02, D / 2, W, 0.03, D, '#efe8dc');
  for (let i = 0; i < W * D * 2.2; i++) { const x = (i * 7.913) % (W - 0.2) + 0.1, z = (i * 3.371) % (D - 0.2) + 0.1, s = 0.04 + (i % 4) * 0.02; floor.box(x, 0.0105, z, s, 0.002, s * 0.8, ['#cdbfae', '#b9ab99', '#d9b48f', '#a8a29a'][i % 4], { ry: i }); }
  k.box(W / 2, 0, -0.15, W + 0.5, H, 0.3, '#cfc9c0'); k.box(-0.15, 0, D / 2, 0.3, H, D + 0.5, '#c6c0b7'); k.box(W / 2, H, -0.15, W + 0.55, 0.1, 0.36, '#f3efe8'); k.box(-0.15, H, D / 2, 0.36, 0.1, D + 0.55, '#f3efe8');
  solids.push(rect(W / 2, -0.4, W + 2, 1), rect(-0.4, D / 2, 1, D + 2));
  const wood = (x: number, z: number, w: number, d: number) => { floor.box(x, 0.0, z, w, 0.02, d, '#d9ab74'); for (let i = 0; i < d / 0.5; i++) { floor.box(x, 0.02, z - d / 2 + i * 0.5, w, 0.002, 0.015, '#bd8a52'); for (let j = 0; j < w / 3; j++) floor.box(x - w / 2 + ((j * 3 + (i % 3)) % w), 0.0205, z - d / 2 + i * 0.5 + 0.25, 0.015, 0.002, 0.5, '#bd8a52'); } };
  const windowX = (x: number, w = 2.2) => { k.box(x, 0.7, 0.02, w, 2, 0.08, '#26232b'); k.box(x, 0.8, 0.05, w - 0.2, 1.8, 0.06, '#d5f0f2'); for (let i = 0; i < 5; i++) k.ball(x - w / 2 + 0.35 + i * ((w - 0.7) / 4), 1.15 + (i % 2) * 0.25, 0.06, 0.36, i % 2 ? '#8fcf86' : '#a9dc9b', [1, 1, 0.12], 8); k.box(x, 0.7, 0.1, 0.07, 2, 0.05, '#26232b'); };
  const windowZ = (z: number, w = 2.2) => { k.box(0.02, 0.7, z, 0.08, 2, w, '#26232b'); k.box(0.05, 0.8, z, 0.06, 1.8, w - 0.2, '#d5f0f2'); for (let i = 0; i < 5; i++) k.ball(0.06, 1.15 + (i % 2) * 0.25, z - w / 2 + 0.35 + i * ((w - 0.7) / 4), 0.36, i % 2 ? '#8fcf86' : '#a9dc9b', [0.12, 1, 1], 8); k.box(0.1, 0.7, z, 0.05, 2, 0.07, '#26232b'); };
  const partition = (x: number, z0: number, z1: number) => { const n = Math.round((z1 - z0) / 1.3); glass.box(x, 0.05, (z0 + z1) / 2, 0.04, 2.3, z1 - z0, '#d9efe6'); for (let i = 0; i <= n; i++) k.box(x, 0, z0 + ((z1 - z0) * i) / n, 0.08, 2.4, 0.08, '#26232b'); k.box(x, 2.36, (z0 + z1) / 2, 0.1, 0.08, z1 - z0, '#26232b'); k.box(x, 0, (z0 + z1) / 2, 0.1, 0.08, z1 - z0, '#26232b'); solids.push(rect(x, (z0 + z1) / 2, 0.14, z1 - z0)); };
  const mat = (x: number, z: number) => { floor.box(x, 0.01, z, 2.2, 0.02, 1.1, '#6225e6'); floor.box(x, 0.02, z, 2, 0.02, 0.9, '#7a45e8'); };
  return { k, glass, floor, solids, wood, windowX, windowZ, partition, mat };
}
const finish = (root: THREE.Group, s: ReturnType<typeof shell>) => { root.add(s.floor.build({ shadow: false }), s.k.build(), s.glass.build({ shadow: false, opacity: 0.28 })); };

// ---------- BrightPath Learning: the first workplace ----------
export type StationId = 'front' | 'shelf' | 'studio' | 'printer' | 'marking' | 'bench' | 'coffee' | 'board';
export const STATIONS: Record<StationId, { name: string; at: Pt; face: Pt; tag: Pt; tagY: number }> = {
  front: { name: 'Front desk', at: { x: 2.6, z: 5.6 }, face: { x: 1.4, z: 5.6 }, tag: { x: 1.5, z: 5.6 }, tagY: 1.75 },
  shelf: { name: 'Bookshelf', at: { x: 5.2, z: 1.5 }, face: { x: 5.2, z: 0 }, tag: { x: 5.2, z: 0.3 }, tagY: 2.6 },
  studio: { name: 'Writing desk', at: { x: 8.4, z: 1.95 }, face: { x: 8.4, z: 0.8 }, tag: { x: 8.4, z: 0.9 }, tagY: 1.8 },
  printer: { name: 'Printer', at: { x: 11.2, z: 1.75 }, face: { x: 11.2, z: 0.6 }, tag: { x: 11.2, z: 0.7 }, tagY: 1.8 },
  marking: { name: 'Marking desk', at: { x: 14, z: 1.95 }, face: { x: 14, z: 0.8 }, tag: { x: 14, z: 0.9 }, tagY: 1.8 },
  bench: { name: 'Repair bench', at: { x: 17, z: 1.95 }, face: { x: 17, z: 0.8 }, tag: { x: 17, z: 0.9 }, tagY: 1.8 },
  coffee: { name: 'Coffee', at: { x: 1.7, z: 9.3 }, face: { x: 0.5, z: 9.3 }, tag: { x: 0.6, z: 9.3 }, tagY: 1.9 },
  board: { name: 'Class board', at: { x: 19.6, z: 6.6 }, face: { x: 17, z: 7 }, tag: { x: 20.9, z: 6.6 }, tagY: 2.9 },
};
export interface Branch extends Level { seats: { at: Pt; stand: Pt; face: number; extra?: boolean }[]; door: Pt; extra: THREE.Object3D; colleague: Pt[]; boss: Pt }
export function createBranch(): Branch {
  const W = 22, D = 14; const root = new THREE.Group(); const s = shell(W, D); const { k, solids } = s;
  s.wood(12, 5, 15.2, 9.6);
  k.slats(8.6, 0.05, 0.04, 8.6, 3, 'x'); k.trailing(8.6, 2.75, 0.3, 8.2, 'x'); k.slats(0.04, 0.05, 5.6, 4.6, 3, 'z'); k.trailing(0.3, 2.75, 5.6, 4.2, 'z'); s.windowX(15.4); s.windowX(19.2, 2.6); s.windowZ(1.9); s.windowZ(11.8, 2.6);
  // front desk
  k.box(1.35, 0, 5.6, 0.75, 0.95, 2.9, '#a86f38'); for (let i = 0; i < 12; i++) k.box(1.76, 0.05, 4.3 + i * 0.236, 0.05, 0.85, 0.13, '#c98a4e'); k.box(1.35, 0.95, 5.6, 0.9, 0.06, 3.05, '#e0b27c'); k.screen(1.25, 1.01, 5.2, Math.PI / 2, 0.55); k.box(1.4, 1.01, 6.3, 0.3, 0.06, 0.4, '#fff'); solids.push(rect(1.35, 5.6, 0.95, 3.1));
  // shelf, studio, printer, marking, bench along the back wall
  k.shelf(5.2, 0.35, 2.2, 2.2); solids.push(rect(5.2, 0.35, 2.3, 0.6));
  k.desk(8.4, 0.85, 1.9, 0.9); k.screen(8.4, 0.76, 0.75, 0, 0.75); k.box(7.75, 0.76, 0.95, 0.3, 0.03, 0.4, '#fff'); k.cyl(9.1, 0.76, 0.8, 0.06, 0.05, 0.14, '#ef8a2c', 10); solids.push(rect(8.4, 0.85, 1.9, 0.9));
  k.box(11.2, 0, 0.65, 1.3, 0.72, 0.8, '#f3f0ea'); k.box(11.2, 0.72, 0.65, 1.4, 0.32, 0.85, '#4b5563'); k.box(11.2, 0.84, 1.1, 0.8, 0.03, 0.3, '#fff'); k.box(10.8, 1.04, 0.85, 0.35, 0.03, 0.2, '#6fc3e8'); solids.push(rect(11.2, 0.65, 1.4, 0.9));
  k.desk(14, 0.85, 1.9, 0.9); k.box(13.6, 0.76, 0.85, 0.32, 0.16, 0.42, '#fff'); k.box(14.3, 0.76, 0.9, 0.32, 0.02, 0.42, '#fff'); k.cyl(14.75, 0.76, 0.7, 0.05, 0.05, 0.16, '#d64545', 8); solids.push(rect(14, 0.85, 1.9, 0.9));
  k.desk(17, 0.85, 1.9, 0.9, '#9aa3ad'); k.box(16.5, 0.76, 0.75, 0.5, 0.25, 0.3, '#d64545'); k.box(17.3, 0.76, 0.85, 0.3, 0.02, 0.22, '#23202a'); k.box(17.55, 0.76, 1.05, 0.3, 0.03, 0.05, '#f2b431', { ry: 0.5 }); solids.push(rect(17, 0.85, 1.9, 0.9));
  // coffee corner
  k.box(0.55, 0, 9.3, 0.8, 0.9, 1.7, '#8fa98b'); k.box(0.55, 0.9, 9.3, 0.86, 0.05, 1.76, '#f3efe8'); k.box(0.45, 0.95, 9.1, 0.42, 0.55, 0.42, '#2d2a33'); k.cyl(0.6, 0.95, 9.75, 0.06, 0.05, 0.12, '#fff', 10); k.cyl(0.6, 0.95, 9.95, 0.06, 0.05, 0.12, '#ef8a2c', 10); solids.push(rect(0.55, 9.3, 0.9, 1.8));
  // class board on the far side, facing the learners
  k.box(21.3, 0, 5.4, 0.1, 2.5, 0.1, '#7a5a3a'); k.box(21.3, 0, 7.8, 0.1, 2.5, 0.1, '#7a5a3a'); k.box(21.3, 0.95, 6.6, 0.1, 1.5, 2.9, '#a86f38'); k.box(21.23, 1.03, 6.6, 0.06, 1.34, 2.74, '#1f6f5b'); for (let i = 0; i < 3; i++) k.box(21.19, 2 - i * 0.3, 6.2 + i * 0.15, 0.01, 0.05, 1.5 - i * 0.3, '#eaf6ee'); solids.push(rect(21.3, 6.6, 0.3, 2.9));
  // lobby lounge by the door, plants
  k.sofa(5.6, 11.9, 2, Math.PI / 2 * 0, '#efe6d8'); k.cyl(5.6, 0, 13.2, 0.5, 0.5, 0.36, '#b9793f', 18); solids.push(rect(5.6, 11.9, 2, 0.9), rect(5.6, 13.2, 0.9, 0.9));
  for (const [x, z, q] of [[0.6, 3.4, 1.5], [0.6, 13.3, 1.5], [3.4, 0.6, 1.3], [12.8, 0.5, 1.1], [18.7, 0.6, 1.5], [21.3, 0.7, 1.7], [21.3, 13.3, 1.6], [7.6, 13.4, 1.2]] as const) { k.plant(x, z, q); solids.push(rect(x, z, 0.55 * q, 0.55 * q)); }
  s.partition(4.35, 3, 4.3); s.partition(4.35, 6.9, 10.4);
  // learner desks: two rows of three, all facing the board on the right
  const seats: Branch['seats'] = []; const extraKit = new Kit();
  const put = (kit: Kit, x: number, z: number, extra?: boolean) => { kit.desk(x + 0.75, z, 0.7, 1.35, '#e0b27c'); kit.chair(x, z, Math.PI / 2, ['#8fa98b', '#ef8a2c', '#6f8fd0'][seats.length % 3]); kit.box(x + 0.8, 0.76, z + 0.3, 0.22, 0.03, 0.3, '#fff'); seats.push({ at: { x, z }, stand: { x: x - 0.1, z: z + 1.15 }, face: Math.PI / 2, extra }); solids.push(rect(x + 0.45, z, 1.3, 1.35)); };
  for (const z of [5, 8.6]) for (const x of [6.7, 10.7, 14.7]) put(k, x, z);
  for (const x of [9.6, 13.4, 17.2]) put(extraKit, x, 12, true);
  const extra = extraKit.build(); extra.visible = false; root.add(extra);
  s.mat(3, 13.2); finish(root, s);
  const wall = boardMesh(3, 1.1, (c, w, h) => { c.fillStyle = '#1f6f8b'; c.beginPath(); c.roundRect(0, 0, w, h, 16); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `800 ${h * 0.34}px Figtree, sans-serif`; c.fillText('BrightPath', w / 2, h * 0.48); c.font = `600 ${h * 0.16}px Figtree, sans-serif`; c.fillText('Learning that reaches everyone', w / 2, h * 0.76); }); wall.position.set(0.16, 2.1, 5.6); wall.rotation.y = Math.PI / 2; root.add(wall);
  const nav = new Nav({ x0: 0, z0: 0, x1: W, z1: D }, solids, 0.25, 0.28);
  return { name: 'branch', root, nav, spawn: { x: 3, z: 12 }, spots: [], people: [], dist: 25, sky: '#f4ede2', indoor: true, seats, door: { x: 3, z: 13.4 }, extra, colleague: [{ x: 19.2, z: 2.6 }, { x: 17.9, z: 3.2 }], boss: { x: 0.65, z: 5.6 } };
}

// ---------- Compass University: lecture hall and the Well ----------
export interface School extends Level { screen: ReturnType<typeof boardMesh>; ada: Pt; adaWell: Pt; seat: Pt; wellSeat: Pt; hallView: THREE.Vector3; wellView: THREE.Vector3; class: Pt[] }
export function createSchool(): School {
  const W = 24, D = 14; const root = new THREE.Group(); const s = shell(W, D, 3.8); const { k, solids } = s;
  s.wood(6.2, 4.6, 11.6, 8.8); k.slats(6.2, 0.05, 0.04, 11.4, 3.7, 'x'); s.windowZ(3); s.windowZ(7);
  // lecture hall: big screen, desk, rows of chairs
  k.box(6.2, 0.9, 0.14, 6.1, 2.75, 0.1, '#23202a'); const screen = boardMesh(5.8, 2.5, () => {}, 170); screen.position.set(6.2, 2.28, 0.22); root.add(screen);
  k.box(10.6, 0, 1.6, 1, 1.05, 0.6, '#a86f38'); k.box(10.6, 1.05, 1.6, 1.15, 0.06, 0.75, '#e0b27c'); solids.push(rect(10.6, 1.6, 1.1, 0.7));
  const chairs: Pt[] = []; for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) { const x = 2.6 + c * 1.75, z = 5.2 + r * 1.7; k.chair(x, z, Math.PI, r ? '#ef8a2c' : '#7a45e8'); chairs.push({ x, z }); solids.push(rect(x, z, 0.5, 0.5)); }
  s.partition(12.2, 0, 3.4); s.partition(12.2, 6.8, 9);
  // the Well: a quiet courtyard around an old stone well
  s.floor.cyl(18, 0.0, 6, 4.9, 4.9, 0.03, '#b9d79a', 40); s.floor.cyl(18, 0.01, 6, 2.6, 2.6, 0.035, '#d9c7a5', 32);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; for (let l = 0; l < 3; l++) k.box(18 + Math.cos(a + l * 0.2) * 1.02, l * 0.3, 6 + Math.sin(a + l * 0.2) * 1.02, 0.46, 0.28, 0.32, ['#a8a29a', '#bdb6ab', '#969089'][(i + l) % 3], { ry: -(a + l * 0.2) + Math.PI / 2 }); }
  k.cyl(18, 0.05, 6, 0.86, 0.86, 0.5, '#4fb3df', 24); k.box(17, 0.9, 6, 0.13, 1.7, 0.13, '#7a4a2a'); k.box(19, 0.9, 6, 0.13, 1.7, 0.13, '#7a4a2a'); k.cyl(18, 2.2, 6, 0.07, 0.07, 0.1, '#7a4a2a'); k.box(18, 2.28, 6, 2.2, 0.1, 0.12, '#7a4a2a'); k.box(18, 2.62, 5.62, 2.6, 0.08, 1, '#b5552e', { rx: -0.6 }); k.box(18, 2.62, 6.38, 2.6, 0.08, 1, '#c9683c', { rx: 0.6 }); k.cyl(18, 1.35, 6, 0.17, 0.13, 0.28, '#8d97a5', 12); k.box(18, 1.6, 6, 0.02, 0.7, 0.02, '#e9e1d3'); solids.push(rect(18, 6, 2.4, 2.4));
  for (const [x, z, ry] of [[14.6, 8.8, 2.3], [21.4, 8.8, -2.3]] as const) { k.box(x, 0.38, z, 1.8, 0.1, 0.55, '#b9793f', { ry }); k.box(x, 0, z, 1.3, 0.38, 0.4, '#a8a29a', { ry }); solids.push(rect(x, z, 1.5, 1.2)); }
  for (const [x, z, q] of [[13, 0.8, 1.7], [16, 0.6, 1.4], [20.4, 0.6, 1.5], [23.2, 1, 1.8], [23.3, 11.8, 1.7], [13, 12.8, 1.4], [0.7, 12.8, 1.7], [0.7, 0.8, 1.2], [23.3, 6, 1.3]] as const) { k.plant(x, z, q); solids.push(rect(x, z, 0.5 * q, 0.5 * q)); }
  k.slats(18, 0.05, 0.04, 11, 3.7, 'x', '#c08548'); k.trailing(18, 3.3, 0.3, 10.5, 'x');
  const sign = boardMesh(3.6, 0.9, (c, w, h) => { c.fillStyle = '#3d1499'; c.beginPath(); c.roundRect(0, 0, w, h, 20); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `800 ${h * 0.4}px Figtree, sans-serif`; c.fillText('The Well', w / 2, h * 0.5); c.font = `600 ${h * 0.2}px Figtree, sans-serif`; c.fillText('Know yourself', w / 2, h * 0.8); }); sign.position.set(18, 2.3, 0.24); root.add(sign);
  s.mat(6, 13.2); finish(root, s);
  const nav = new Nav({ x0: 0, z0: 0, x1: W, z1: D }, solids, 0.25, 0.28);
  return { name: 'school', root, nav, spawn: { x: 6, z: 12.2 }, spots: [], people: [], dist: 23, sky: '#f0e9f7', indoor: true, screen, ada: { x: 9.6, z: 2.6 }, adaWell: { x: 15.6, z: 6 }, seat: chairs[7], wellSeat: { x: 18, z: 8.3 }, hallView: new THREE.Vector3(6.6, 1.5, 3), wellView: new THREE.Vector3(17.6, 1, 6.6), class: chairs };
}
/** Slides on the lecture screen: a title, an optional line and a row of labelled steps. */
export function slide(title: string, sub = '', steps: string[] = [], hot = -1) {
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#4a1fb8'); g.addColorStop(1, '#6225e6'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const f = (z: number, w = 800) => `${w} ${z}px Figtree, "Trebuchet MS", sans-serif`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const wrap = (t: string, y: number, z: number, w: number, lh: number) => { c.font = f(z, w); const out: string[] = []; let l = ''; for (const x of t.split(' ')) { if (c.measureText(l + ' ' + x).width > W * 0.88 && l) { out.push(l); l = x; } else l = l ? l + ' ' + x : x; } out.push(l); out.forEach((o, i) => c.fillText(o, W / 2, y + (i - (out.length - 1) / 2) * lh)); };
    wrap(title, steps.length ? H * 0.24 : sub ? H * 0.36 : H * 0.5, H * 0.13, 800, H * 0.15); c.fillStyle = '#e6dbff'; if (sub) wrap(sub, steps.length ? H * 0.86 : H * 0.7, H * 0.08, 600, H * 0.1);
    if (steps.length) { const n = steps.length, bw = (W * 0.94) / n; steps.forEach((t, i) => { const x = W * 0.03 + i * bw; c.fillStyle = hot === i ? '#ffd34d' : '#ffffff'; c.beginPath(); const y = H * 0.42, h = H * 0.27, a = bw * 0.12; c.moveTo(x, y); c.lineTo(x + bw - a - 6, y); c.lineTo(x + bw - 6, y + h / 2); c.lineTo(x + bw - a - 6, y + h); c.lineTo(x, y + h); if (i) c.lineTo(x + a, y + h / 2); c.fill(); c.fillStyle = '#3d1499'; let z = H * 0.075; c.font = f(z); while (c.measureText(t).width > bw * 0.72 && z > 9) { z -= 1; c.font = f(z); } c.fillText(t, x + bw * 0.5, y + h / 2); }); }
  };
}
