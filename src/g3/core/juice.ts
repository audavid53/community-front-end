import * as THREE from 'three';
import { engine } from './engine';
import { Kit } from './kit';
import { crowdMat, statue, type PersonLook } from './person';
import type { Pt } from './nav';
import { sfx } from '../../game/sfx';

// The moving parts that make giving feel good: bars over heads, flying cash, pads that drink money, and a crowd.

const barGeo = new THREE.PlaneGeometry(1, 1);
/** A small bar that floats over somebody's head and always faces the camera. */
export class HeadBar {
  o = new THREE.Group(); private fill: THREE.Mesh; private mat: THREE.MeshBasicMaterial; value = 0; goal = 0;
  constructor(private at: () => THREE.Vector3, start: number, private w = 1.15, private tint?: string) {
    const flat = (c: string, z: number) => { const m = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, toneMapped: false })); m.renderOrder = 20 + z; m.position.z = z * 0.001; this.o.add(m); return m; };
    flat('#1f1233', 0).scale.set(w + 0.1, 0.27, 1); flat('#ffffff', 1).scale.set(w + 0.04, 0.21, 1); flat('#4b3a66', 2).scale.set(w, 0.17, 1); this.fill = flat('#fff', 3); this.mat = this.fill.material as THREE.MeshBasicMaterial;
    this.value = this.goal = start; engine.scene.add(this.o); this.tick(0);
  }
  set(v: number) { this.goal = Math.max(0, Math.min(1, v)); }
  tick(dt: number) {
    this.value += (this.goal - this.value) * Math.min(1, dt * 5); const v = Math.max(0.02, this.value); this.fill.scale.set(this.w * v, 0.17, 1); this.fill.position.x = -this.w * (1 - v) / 2;
    this.mat.color.set(this.tint ?? (v < 0.3 ? '#ef4b4b' : v < 0.6 ? '#ffb020' : '#39c46a')); this.o.position.copy(this.at()); this.o.scale.setScalar(Math.min(1.15, engine.camera.position.distanceTo(this.o.position) / 15)); this.o.quaternion.copy(engine.camera.quaternion);
  }
  off() { engine.scene.remove(this.o); }
}

// ---------- things that fly from one person to another ----------
const shape = (f: (k: Kit) => void) => { const k = new Kit(); f(k); const m = k.build({ receive: false }); m.castShadow = false; return m; };
let noteM: THREE.Mesh | null = null, packM: THREE.Mesh | null = null, bundleM: THREE.Mesh | null = null;
export const note = () => (noteM ??= shape(k => { k.box(0, 0, 0, 0.42, 0.035, 0.22, '#3fae6b'); k.box(0, 0.03, 0, 0.15, 0.02, 0.15, '#d8f5df'); })).clone();
export const pack = () => (packM ??= shape(k => { k.box(0, 0, 0, 0.5, 0.2, 0.36, '#fff3dc'); k.box(0, 0.2, 0, 0.54, 0.06, 0.4, '#ef6a3c'); k.box(0, 0.262, 0, 0.12, 0.015, 0.4, '#ffd34d'); })).clone();
export const bundle = () => (bundleM ??= shape(k => { for (let i = 0; i < 5; i++) k.box((i % 2) * 0.03, i * 0.085, (i % 3) * 0.02, 0.5, 0.08, 0.27, i % 2 ? '#3fae6b' : '#4fc07c'); k.box(0, 0, 0, 0.13, 0.435, 0.3, '#ffe9a8'); })).clone();
export const pile = (make: () => THREE.Object3D, n: number, h = 0.27) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const o = make(); o.position.y = i * h; g.add(o); } return g; };

interface Flight { o: THREE.Object3D; a: () => THREE.Vector3; b: () => THREE.Vector3; t: number; d: number; end?: () => void; spin: number }
let flights: Flight[] = []; let wired = false;
export function fly(o: THREE.Object3D, a: () => THREE.Vector3, b: () => THREE.Vector3, d = 0.5, end?: () => void, wait = 0) {
  if (!wired) { wired = true; engine.onFrame.push(dt => { if (!flights.length) return; const done: Flight[] = []; for (const f of flights) { f.t += dt; const k = Math.max(0, Math.min(1, f.t / f.d)); f.o.visible = f.t >= 0; const p = f.a().clone().lerp(f.b(), k); p.y += Math.sin(k * Math.PI) * 1.3; f.o.position.copy(p); f.o.rotation.set(f.spin * k, f.spin * k * 1.4, 0); if (k >= 1) done.push(f); } if (done.length) { flights = flights.filter(f => !done.includes(f)); for (const f of done) { engine.scene.remove(f.o); f.end?.(); } } }); }
  o.visible = false; engine.scene.add(o); flights.push({ o, a, b, t: -wait, d, end, spin: 5 });
}
export const v3 = (p: Pt, y: number) => new THREE.Vector3(p.x, y, p.z);
/** A stream of notes from one place to another. */
export function cash(from: () => THREE.Vector3, to: () => THREE.Vector3, n: number, each?: (i: number) => void, gap = 0.06) { return new Promise<void>(r => { for (let i = 0; i < n; i++) fly(note(), from, to, 0.45, () => { sfx.coin(i); each?.(i); if (i === n - 1) r(); }, i * gap); }); }

// ---------- a place on the ground you stand on to pay ----------
export class Pad {
  o: THREE.Mesh; paid = 0; private cv = document.createElement('canvas'); private tex: THREE.CanvasTexture; private img: HTMLImageElement; private drawn = -1; private pulse = Math.random() * 6; hot = false;
  constructor(public at: Pt, public label: string, svg: string, public cost: number, private size = 2.5) {
    this.cv.width = this.cv.height = 256; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.o = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false })); this.o.position.set(at.x, 0.13, at.z); this.o.renderOrder = 2; engine.scene.add(this.o);
    this.img = new Image(); this.img.onload = () => { this.drawn = -1; }; this.img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); this.draw();
  }
  inside(p: Pt) { return Math.hypot(p.x - this.at.x, p.z - this.at.z) < this.size * 0.56; }
  tick(dt: number) { this.pulse += dt * 3; const s = 1 + (this.hot ? 0.07 : Math.sin(this.pulse) * 0.025); this.o.scale.set(s, 1, s); this.draw(); }
  private draw() {
    const k = Math.round((this.paid / this.cost) * 60) + (this.hot ? 1000 : 0) + (this.img.complete ? 100 : 0); if (k === this.drawn) return; this.drawn = k; const c = this.cv.getContext('2d')!; const f = Math.min(1, this.paid / this.cost);
    c.clearRect(0, 0, 256, 256); c.fillStyle = this.hot ? '#ffffff' : '#fffffff0'; c.beginPath(); c.roundRect(10, 10, 236, 236, 58); c.fill(); c.save(); c.beginPath(); c.roundRect(22, 22, 212, 212, 48); c.clip(); c.fillStyle = '#ece4ff'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#8f5bff'; c.fillRect(0, 234 - 212 * f, 256, 256); c.restore(); c.lineWidth = 9; c.strokeStyle = '#6225e6'; c.setLineDash([26, 15]); c.beginPath(); c.roundRect(22, 22, 212, 212, 48); c.stroke(); c.setLineDash([]);
    if (this.img.complete && this.img.naturalWidth) c.drawImage(this.img, 80, 40, 96, 96); c.textAlign = 'center'; c.font = '800 34px Figtree, sans-serif'; c.lineWidth = 9; c.strokeStyle = '#fff'; c.fillStyle = '#2a1650'; for (const [t, y] of [[this.label, 170], [f >= 1 ? 'Paid' : '₦' + Math.max(0, Math.round((this.cost - this.paid) / 1000)) + 'k', 212]] as const) { c.strokeText(t, 128, y); c.fillText(t, 128, y); }
    this.tex.needsUpdate = true;
  }
  off() { engine.scene.remove(this.o); this.tex.dispose(); }
}

// ---------- a crowd that costs almost nothing to draw ----------
export class Crowd {
  o = new THREE.Group(); private sets: THREE.InstancedMesh[] = []; private t = 0; arrived = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private up = new THREE.Vector3(0, 1, 0); private one = new THREE.Vector3(1, 1, 1);
  constructor(looks: PersonLook[], private spots: Pt[], private from: (i: number) => Pt, private face: Pt, pose: 'idle' | 'wave' | 'eat' = 'idle') {
    const per = Math.ceil(spots.length / looks.length); looks.forEach((l, i) => { const mesh = new THREE.InstancedMesh(statue(l, i % 3 === 1 ? 'wave' : pose, 0.4 + i * 0.13), crowdMat, per); mesh.count = Math.min(per, spots.length - i * per); mesh.frustumCulled = false; mesh.userData.first = i * per; this.sets.push(mesh); this.o.add(mesh); }); engine.scene.add(this.o); this.tick(0);
  }
  /** They run in one after another, then bounce where they stand. */
  tick(dt: number, joy = 1) {
    this.t += dt; this.arrived = 0; for (const s of this.sets) { for (let k = 0; k < s.count; k++) { const i = s.userData.first + k, a = this.from(i), b = this.spots[i]; const go = Math.max(0, Math.min(1, (this.t - i * 0.045) / 1.7)); if (go >= 1) this.arrived++; const e = 1 - (1 - go) * (1 - go); const x = a.x + (b.x - a.x) * e, z = a.z + (b.z - a.z) * e; const hop = go < 1 ? Math.abs(Math.sin(go * 22 + i)) * 0.22 : Math.max(0, Math.sin(this.t * 5 + i * 1.7)) * 0.13 * joy; const h = go < 1 ? Math.atan2(b.x - a.x, b.z - a.z) : Math.atan2(this.face.x - x, this.face.z - z); this.q.setFromAxisAngle(this.up, h); this.m.compose(new THREE.Vector3(x, hop, z), this.q, this.one); s.setMatrixAt(k, this.m); } s.instanceMatrix.needsUpdate = true; }
  }
  skip() { this.t = 60; this.tick(0); }
  off() { engine.scene.remove(this.o); this.sets.forEach(s => { s.geometry.dispose(); s.dispose(); }); }
}
