import * as THREE from 'three';
import { engine, Mover } from '../core/engine';
import { Crowd, HeadBar, v3 } from '../core/juice';
import { Kit } from '../core/kit';
import type { ClipName } from '../core/person';
import { CAST, CREW, passer, PLAYERS } from '../game/cast';
import { getTown } from '../game/life';
import { FILMS } from './text';

// Stages the two story films with the game's own town and people. Only the recorder uses this
// (tools/film/record.mjs); players watch the finished video, which is much lighter for a phone.

type Cam = (t: number, k: number) => [THREE.Vector3, THREE.Vector3];
interface Shot { set: () => void; cam: Cam; tick?: (t: number, dt: number) => void }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z); const mix = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k); const ease = (k: number) => k * k * (3 - 2 * k);

export function direct(n: 1 | 2, look: number) {
  const town = getTown(); const all: Mover[] = []; const bars: HeadBar[] = []; const make = (l: Mover['p']['look']) => { const m = new Mover(l, { x: 0, z: 0 }, town.nav); engine.scene.add(m.p.group); all.push(m); return m; };
  engine.player ??= new Mover(PLAYERS[look].look, { x: 0, z: 0 }, town.nav); engine.setLevel(town, { x: 0, z: 0 }); engine.player.p.group.visible = false; engine.frozen = true; town.people.forEach(p => { p.p.group.visible = false; }); town.people = []; town.traffic.forEach(t => { t.obj.visible = false; }); town.traffic = []; town.update = undefined; town.spots = [];
  const you = make(PLAYERS[look].look), dayo = make(CAST.dayo.look), boss = make(CAST.boss.look), crew = CREW.map(c => make(c.look)); const tall = engine.camera.aspect < 1; const wide = tall ? 1.55 : 1;
  const bar = (m: Mover, v: number) => { const b = new HeadBar(() => v3(m.at, 2.28), v, 0.95); bars.push(b); return b; }; let on: Mover[] = []; const show = (...m: Mover[]) => { on = m; all.forEach(x => { x.p.group.visible = m.includes(x); x.p.hold(null); x.p.slump = 0; x.p.group.position.y = 0; x.stop(); x.locked = false; x.moveClip = null; x.idleClip = 'idle'; }); while (bars.length) bars.pop()!.off(); };
  const put = (m: Mover, x: number, z: number, tx: number, tz: number) => m.put({ x, z }, Math.atan2(tx - x, tz - z)); const pose = (m: Mover, c: ClipName) => { m.locked = true; m.p.play(c, 0); };
  const block = () => { const k = new Kit(); for (let i = 0; i < 2; i++) { k.box(0, i * 0.3, 0, 0.62, 0.28, 0.34, i ? '#a9aab2' : '#999aa3'); for (const s of [-0.14, 0.14]) k.box(s, i * 0.3 + 0.281, 0, 0.17, 0.004, 0.18, '#6f707a'); } return k.build(); };
  const walk = (m: Mover, x: number, z: number, sp: number) => { m.speed = sp; m.locked = false; m.path = [{ x, z }]; };
  const light = (when: 'day' | 'late' | 'dusk') => { const L = { day: ['#fff0d6', 2.7, 1.65, '#bfe3ee', '#fdf6ff'], late: ['#ffd9a0', 2.9, 1.35, '#f6d9b0', '#ffeedd'], dusk: ['#ffa566', 2.7, 1.6, '#e9a184', '#d9c4f0'] }[when] as [string, number, number, string, string]; engine.sun.color.set(L[0]); engine.sun.intensity = L[1]; engine.hemi.intensity = L[2]; engine.hemi.color.set(L[4]); engine.scene.background = new THREE.Color(L[3]); engine.scene.fog = new THREE.Fog(L[3], 60, 140); };
  town.root.children.forEach(o => { if (o.position.z > 57) o.visible = false; }); if (n === 2) town.covers!.forEach(c => { if (c.box.min.z > 24 && c.box.min.x > 39) c.mesh.visible = false; }); // clear of the camera
  const car = town.car; car.visible = false; let crowd: Crowd | null = null;
  const face2 = (a: Mover, b: Mover, dist: number, side: number, y = 1.5): Cam => (_t, k) => { const A = v3(a.at, y), B = v3(b.at, y), d = A.clone().sub(B).normalize(), s = V(-d.z, 0, d.x); return [B.clone().addScaledVector(d, -dist * wide * (1 - k * 0.06)).addScaledVector(s, side).add(V(0, 0.35, 0)), mix(A, B, tall ? 0.12 : 0.3).add(V(0, tall ? -0.25 : -0.12, 0))]; };

  const one: Shot[] = [
    { set: () => { light('late'); show(you, boss, ...crew); put(boss, -51.2, 34.6, -51, 40); pose(boss, 'talk'); [you, ...crew].forEach((m, i) => { put(m, -55.8 + i * 1.9, 36.6 + (i % 2) * 1.2, 0, 36.6); m.p.hold(block()); m.p.slump = 0.8; walk(m, -40, 36.6 + (i % 2) * 1.2, 0.85); bar(m, [0.16, 0.12, 0.2, 0.1, 0.14][i]); }); }, cam: (_t, k) => { const c = V(-51 + k * 2, 0.9, 37.4); return [c.clone().add(V(4 + k * 2, tall ? 9 : 5.4, tall ? 25 : 14)), c]; } },
    { set: () => { show(you, crew[0], crew[1]); put(you, -50, 38, -48, 41); you.p.hold(block()); you.p.slump = 0.7; pose(you, 'carryidle'); bar(you, 0.14); [crew[0], crew[1]].forEach((m, i) => { put(m, -54 - i * 2, 35 - i, 0, 35 - i); m.p.hold(block()); m.p.slump = 0.8; walk(m, -40, 35 - i, 0.75); }); }, cam: (_t, k) => [V(-47.6 + (tall ? 0.8 : 0), 2.5, 42.6 + (tall ? 3 : 0)).add(V(k * -0.5, 0, 0)), V(-50, 1.3, 38)] },
    { set: () => { light('dusk'); show(you, ...crew); [you, ...crew].forEach((m, i) => { put(m, -46 + [3.2, 1.6, 4.6, 0, 2.4][i], [46.2, 47.4, 47.8, 46.4, 48.6][i], 40, 47); m.p.slump = 1; walk(m, 0, [46.2, 47.4, 47.8, 46.4, 48.6][i], 0.95 + (i % 3) * 0.05); bar(m, [0.1, 0.08, 0.12, 0.06, 0.09][i]); }); }, cam: t => { const x = -43.4 + t; return [V(x + 7 * wide, 2.7, 53.5 + (tall ? 3 : 0)), V(x + 0.3, 1.1, 47.2)]; } },
    { set: () => { show(you, dayo, crew[0], crew[1]); car.visible = true; car.position.set(-58, 0, 49.2); car.rotation.y = Math.PI / 2; put(you, -36, 46.2, -39, 49); you.p.slump = 0.5; bar(you, 0.1); [crew[0], crew[1]].forEach((m, i) => { put(m, -33.6 + i * 1.7, 45.6 + i * 0.5, -39, 49); m.p.slump = 1; bar(m, 0.07); }); dayo.p.group.visible = false; put(dayo, -37.9, 47.2, -36, 46.2); }, tick: t => { const k = ease(Math.min(1, t / 2.4)); car.position.x = -58 + 18.6 * k; if (t > 3 && !dayo.p.group.visible) { dayo.p.group.visible = true; pose(dayo, 'wave'); bar(dayo, 1); you.p.slump = 0.15; } }, cam: (_t, k) => [V(-30.5 - k * 1.5 + (tall ? 2.5 : 0), tall ? 4.6 : 3.1, 55 + (tall ? 9 : 0)), V(-37.2, 1.15, 47.4)] },
    { set: () => { show(you, dayo); put(dayo, -37.6, 47, -36, 46); put(you, -36, 46, -37.6, 47); pose(dayo, 'talk'); bar(dayo, 1); bar(you, 0.1); you.p.slump = 0.3; }, cam: (_t, k) => [V(-34.4 + k * 0.6 - (tall ? 0.9 : 0), 2.05, 50.4 + (tall ? 5 : 0)), V(-36.85, tall ? 1.4 : 1.45, 46.5)] },
    { set: () => { show(you, dayo); put(dayo, -37.6, 47, -36, 46); put(you, -36, 46, -37.6, 47); pose(dayo, 'talk'); }, cam: face2(dayo, you, 1.5, tall ? 0.75 : 0.95) },
    { set: () => { show(you, dayo, ...crew); put(dayo, -37.6, 46.4, -35, 50); pose(dayo, 'talk'); put(you, -36.2, 46, -37.6, 46.4); bar(dayo, 1); bar(you, 0.1); crew.forEach((m, i) => { put(m, [-41.4, -34, -32.4, -42.9][i], [44.2, 44.6, 45.6, 45.6][i], -36, 50); m.p.slump = 1; bar(m, 0.07); }); }, cam: (_t, k) => { const c = V(-37.2, 1, 46.2); return [c.clone().add(mix(V(2, 2.6, tall ? 16 : 8), V(4.5, tall ? 8 : 5.2, tall ? 25 : 13), ease(k))), c]; } },
  ];
  const people = () => { if (crowd) return; const spots = Array.from({ length: 30 }, (_, i) => ({ x: 42.6 + (i % 10) * 1.42 + (Math.floor(i / 10) % 2) * 0.6, z: 11.2 + Math.floor(i / 10) * 1.6 })); crowd = new Crowd(Array.from({ length: 6 }, (_, i) => passer(i * 7 + 2)), spots, i => spots[i], { x: 48.7, z: 7 }, 'eat'); crowd.skip(); town.canopy.visible = false; town.seats.visible = false; };
  const two: Shot[] = [
    { set: () => { light('dusk'); people(); show(you, dayo); put(you, 48, 8.9, 49, 14); put(dayo, 49.6, 8.9, 49, 14); pose(dayo, 'talk'); pose(you, 'wave'); }, cam: (_t, k) => { const c = V(48.9, 0.6, 11); return [c.clone().add(mix(V(4, tall ? 9 : 5, tall ? 26 : 15), V(8, tall ? 15 : 9.5, tall ? 31 : 17), ease(k))), c]; } },
    { set: () => { if (crowd) crowd.o.visible = false; show(you, dayo); put(you, 48, 8.9, 49.6, 8.9); put(dayo, 49.6, 8.9, 48, 8.9); pose(you, 'talk'); }, cam: (_t, k) => [V(tall ? 49.7 : 50.4, 2, 11.7 + (tall ? 5 : 0) - k * 0.2), V(tall ? 48.8 : 48.35, 1.35, 8.9)] },
    { set: () => { light('late'); if (crowd) crowd.o.visible = false; show(); }, cam: (_t, k) => { const c = mix(V(-34, 2, 2), V(34, 2, -14), ease(k)); return [c.clone().add(V(17, 27, 34)), c]; } },
    { set: () => { light('dusk'); if (crowd) crowd.o.visible = true; show(you, dayo); put(dayo, 49.6, 8.9, 48, 8.9); put(you, 48, 8.9, 49.6, 8.9); pose(dayo, 'talk'); }, cam: face2(dayo, you, 1.5, tall ? -0.75 : -0.95) },
    { set: () => { show(you, dayo); car.visible = true; car.position.set(43, 0, 19); car.rotation.y = Math.PI / 2; put(dayo, 45.9, 16.8, 45, 22); pose(dayo, 'phone'); put(you, 47.3, 17.2, 43, 19); }, cam: (_t, k) => [mix(V(50, tall ? 3.6 : 2.5, tall ? 37 : 27), V(tall ? 48 : 46, 2.4, tall ? 35 : 26), k), V(tall ? 45.6 : 44.6, 1.05, 18.6)] },
    { set: () => { light('day'); show(you); put(you, -14.5, -13.6, -17.4, -25); walk(you, -17.3, -24.6, 1.6); bar(you, 0.9); }, cam: (_t, k) => { const y = v3(you.at, 1.5); return [V(-10.5 - k * 2, 3 + k * 2.4, -4.5 + (tall ? 5 : 0) - k * 2), mix(y, V(-17.5, 3.6, -26), 0.35 + k * 0.3)]; } },
  ];
  const shots = n === 1 ? one : two; const beats = FILMS[n]; let i = -1, t = 0; const target = new THREE.Vector3(); let last: [THREE.Vector3, THREE.Vector3] = [V(0, 9, 9), V(0, 0, 0)];
  engine.rig = c => { c.position.copy(last[0]); c.lookAt(last[1]); engine.sun.target.position.copy(target.copy(last[1])); engine.sun.position.copy(last[1]).add(n === 2 && i === 5 ? V(-10, 30, 18) : (n === 1 ? i === 4 || i === 5 : i === 1 || i === 3) ? V(13, 17, 15) : V(-16, 20, 16)); };
  /** Moves the film on by dt. Returns false at the end. */
  return (dt: number) => {
    if (i < 0 || t >= beats[i].secs) { i++; t = 0; if (i >= shots.length) return false; shots[i].set(); all.forEach(m => m.p.update(0.4)); }
    t += dt; shots[i].tick?.(t, dt); on.forEach(m => m.update(dt)); crowd?.tick(dt, 1); last = shots[i].cam(t, Math.min(1, t / beats[i].secs)); engine.step(0.0001); bars.forEach(b => b.tick(dt)); return true;
  };
}
