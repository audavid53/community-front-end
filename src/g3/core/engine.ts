import * as THREE from 'three';
import { blobs, Person, type ClipName, type PersonLook } from './person';
import { Nav, type Pt } from './nav';
import { sfx } from '../../game/sfx';

export interface Spot {
  id: string; pos: () => Pt; r: number; label: string | (() => string); on?: () => boolean; act: () => void;
  /** Height of the floating tag, or 0 for none. */ tag?: number; icon?: string; auto?: boolean;
}
export interface Level {
  name: string; root: THREE.Group; nav: Nav; spawn: Pt; spots: Spot[]; people: Mover[];
  dist: number; /** Pull-back on a phone held upright. */ tall?: number; sky: string; indoor?: boolean;
  /** Meshes that turn see-through when they stand between the camera and the player. */
  covers?: { mesh: THREE.Object3D; box: THREE.Box3 }[];
  update?: (dt: number) => void; tap?: (p: Pt, ray: THREE.Raycaster) => boolean; leave?: () => void;
}

/** A person who can be sent places. */
export class Mover {
  p: Person; path: Pt[] = []; speed = 1.5; onArrive: (() => void) | null = null; idleClip: ClipName = 'idle'; moveClip: ClipName | null = null; id = ''; name = ''; locked = false; seat = 0;
  constructor(look: PersonLook, at: Pt, public nav: Nav) { this.p = new Person(look); this.p.pos.set(at.x, 0, at.z); }
  get at(): Pt { return { x: this.p.pos.x, z: this.p.pos.z }; }
  put(at: Pt, heading?: number) { this.p.pos.set(at.x, 0, at.z); this.path = []; if (heading !== undefined) { this.p.heading = heading; this.p.group.rotation.y = heading; } }
  go(to: Pt, then?: () => void) { this.path = this.nav.path(this.at, to); this.onArrive = then ?? null; if (!this.path.length) { const f = this.onArrive; this.onArrive = null; f?.(); } }
  goAsync(to: Pt) { return new Promise<void>(r => this.go(to, r)); }
  stop() { this.path = []; this.onArrive = null; }
  update(dt: number) {
    let moving = false;
    if (this.path.length && !this.locked) {
      let left = this.speed * dt; moving = true;
      while (left > 0 && this.path.length) {
        const t = this.path[0], dx = t.x - this.p.pos.x, dz = t.z - this.p.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.02) this.p.heading = Math.atan2(dx, dz);
        if (d <= left) { this.p.pos.x = t.x; this.p.pos.z = t.z; left -= d; this.path.shift(); } else { this.p.pos.x += (dx / d) * left; this.p.pos.z += (dz / d) * left; left = 0; }
      }
      if (!this.path.length) { const f = this.onArrive; this.onArrive = null; f?.(); }
    }
    this.anim(moving, this.speed);
    this.p.update(dt);
  }
  anim(moving: boolean, speed: number) {
    if (this.locked) return;
    const hold = this.p.holding;
    if (moving) this.p.play(this.moveClip ?? (hold ? 'carry' : speed > 3.4 ? 'run' : 'walk'), 0.15, hold ? speed / 1.5 : speed > 3.4 ? speed / 4.2 : speed / 1.45);
    else this.p.play(hold ? 'carryidle' : this.idleClip, 0.2);
  }
}

type LabelRec = { el: HTMLElement; pos: () => THREE.Vector3 | null; far: number; /** Keep it at the edge of the screen when its place is out of view. */ edge: boolean };

class Engine {
  renderer!: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(28, 1, 1, 260);
  sun = new THREE.DirectionalLight('#fff0d6', 2.7); hemi = new THREE.HemisphereLight('#fdf6ff', '#a08f78', 1.65);
  level: Level | null = null; player!: Mover; keys = new Set<string>(); stick = { x: 0, y: 0 }; zoom = 1;
  focus: (() => THREE.Vector3) | null = null; focusDist: number | null = null; focusHigh = 0;
  /** When set, the player drives this instead of walking. */
  vehicle: { obj: THREE.Object3D; heading: number; v: number } | null = null;
  frozen = false; time = 0; near: Spot | null = null; onNear: (s: Spot | null) => void = () => {}; onFrame: ((dt: number) => void)[] = [];
  playerSpeed = () => 5; private pending: Spot | null = null; private labels: LabelRec[] = []; private host!: HTMLElement; private layer!: HTMLElement;
  private cam = new THREE.Vector3(); private camDist = 24; private raf = 0; private last = 0; private ray = new THREE.Raycaster(); private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); private ro: ResizeObserver | null = null; private ring!: THREE.Mesh; private ringT = 0;
  /** Takes over the camera while a film is staged. */ rig: ((c: THREE.PerspectiveCamera) => void) | null = null;
  auto = true;
  /** True while a scene started by the player is still playing, so nothing can be started twice. */
  acting = false;
  run(f: () => Promise<unknown>) { if (this.acting) return; this.acting = true; void f().finally(() => { this.acting = false; }); }

  mount(host: HTMLElement, layer: HTMLElement) {
    this.host = host; this.layer = layer;
    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.toneMapping = THREE.NoToneMapping;
      this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 3;
      const c = this.sun.shadow.camera; c.left = -30; c.right = 30; c.top = 30; c.bottom = -30; c.near = 5; c.far = 110;
      this.scene.add(this.sun, this.sun.target, this.hemi);
      this.ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6225e6', transparent: true, depthWrite: false })); this.ring.visible = false; this.scene.add(this.ring);
      window.addEventListener('keydown', e => { if ((e.target as HTMLElement).tagName === 'INPUT') return; this.keys.add(e.key.toLowerCase()); if ((e.key === 'e' || e.key === 'E' || e.key === ' ') && this.near && !this.frozen) { e.preventDefault(); this.near.act(); } });
      window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase())); window.addEventListener('blur', () => this.keys.clear());
    }
    { let q = matchMedia('(pointer: coarse)').matches ? 1 : 2; try { const s = localStorage.getItem('arena3d:q'); if (s !== null) q = Math.min(q, +s); } catch { /* private mode */ } this.quality = q; this.setQuality(q); }
    host.appendChild(this.renderer.domElement); const el = this.renderer.domElement;
    let down: { x: number; y: number; t: number } | null = null; const touches = new Map<number, { x: number; y: number }>(); let pinch = 0;
    el.onpointerdown = e => { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); down = touches.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; pinch = 0; };
    el.onpointermove = e => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { const [a, b] = [...touches.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) this.setZoom(this.zoom * (pinch / d)); pinch = d; } };
    el.onpointerup = el.onpointercancel = e => { touches.delete(e.pointerId); if (e.type === 'pointerup' && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 14 && performance.now() - down.t < 600) this.tap(e.clientX, e.clientY); down = null; };
    el.onwheel = e => { e.preventDefault(); this.setZoom(this.zoom * (1 + Math.sign(e.deltaY) * 0.1)); };
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.resize();
    if (this.auto) this.start();
  }
  unmount() { cancelAnimationFrame(this.raf); this.raf = 0; this.ro?.disconnect(); this.renderer.domElement.remove(); }
  start() { if (this.raf) return; this.last = performance.now(); const loop = (t: number) => { this.raf = requestAnimationFrame(loop); const gone = (t - this.last) / 1000; this.last = t; const dt = Math.min(0.25, gone);
    // a slow phone draws fewer pictures, but the game keeps real time
    const n = Math.max(1, Math.ceil(dt / 0.05)); for (let i = 0; i < n; i++) this.step(dt / n); this.render(); this.watch(gone); }; this.raf = requestAnimationFrame(loop); }
  /** 2 = full quality, 1 = lighter, 0 = lightest. Drops by itself when the phone can't keep up. */
  quality = 2; private slow = 0; private seen = 0;
  setQuality(q: number) {
    this.quality = q; const s = this.sun.shadow; const size = q > 1 ? 2048 : 1024; if (s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null; }
    this.sun.castShadow = q > 0; blobs.on = q === 0; this.renderer.shadowMap.autoUpdate = q > 1; this.resize();
  }
  private watch(gone: number) {
    if (gone > 0.5) return; this.seen++; if (this.seen < 30) return; // loading hiccups don't count
    this.slow += gone > 1 / 32 ? 1 : -1.5; if (this.slow < 0) this.slow = 0; if (this.slow > 25 && (this.quality > 0 || this.scale > 0.65)) { this.slow = 0; this.seen = 0; if (this.quality > 0) this.setQuality(this.quality - 1); else { this.scale *= 0.85; this.resize(); } try { localStorage.setItem('arena3d:q', String(this.quality)); } catch { /* private mode */ } }
  }
  private scale = 1; private tick = 0;
  pause() { cancelAnimationFrame(this.raf); this.raf = 0; }
  resize() { const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1; this.renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.3, 1.75][this.quality]) * this.scale); this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  setZoom(z: number) { this.zoom = Math.max(0.55, Math.min(1.9, z)); }

  setLevel(l: Level, at?: Pt, heading = Math.PI / 4) {
    if (this.level && this.level !== l) { this.level.leave?.(); this.scene.remove(this.level.root); }
    this.clearLabels(); this.level = l; if (!l.root.parent) this.scene.add(l.root);
    this.scene.background = new THREE.Color(l.sky); this.scene.fog = l.indoor ? null : new THREE.Fog(l.sky, 75, 150);
    this.player.nav = l.nav; this.player.put(at ?? l.spawn, heading); this.player.locked = false; this.player.p.group.visible = true; this.scene.add(this.player.p.group);
    this.vehicle = null; this.focus = null; this.focusDist = null; this.focusHigh = 0; this.pending = null; this.near = null; this.onNear(null); this.camDist = this.dist(); this.cam.copy(this.target());
  }
  private dist() { const portrait = this.camera.aspect < 0.8 ? 1.3 : 1; return (this.focusDist ?? (this.level!.dist * (this.vehicle ? 1.35 : 1)) * this.zoom) * (portrait > 1 ? this.level!.tall ?? portrait : 1); }
  private target() { if (this.focus) return this.focus(); const p = this.vehicle ? this.vehicle.obj.position : this.player.p.pos; return new THREE.Vector3(p.x, 1 + this.focusHigh, p.z); }

  private tap(cx: number, cy: number) {
    if (this.frozen || this.acting || !this.level) return; const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const g = this.ray.ray.intersectPlane(this.ground, new THREE.Vector3()); if (!g) return; const at = { x: g.x, z: g.z };
    if (this.level.tap?.(at, this.ray)) return;
    // tapping near something you can use walks there and uses it
    const mid = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9), new THREE.Vector3());
    let best: Spot | null = null, bd = 1.5; for (const s of this.level.spots) { if (s.on && !s.on()) continue; const p = s.pos(); const d = Math.min(Math.hypot(p.x - at.x, p.z - at.z), mid ? Math.hypot(p.x - mid.x, p.z - mid.z) : 9); if (d < bd) { bd = d; best = s; } }
    this.moveTo(best ? best.pos() : at, best);
  }
  moveTo(at: Pt, spot: Spot | null = null) {
    this.pending = spot;
    if (spot && !this.acting) { const p = this.playerAt(); if (Math.hypot(p.x - at.x, p.z - at.z) < spot.r) { this.pending = null; spot.act(); return; } }
    this.ring.position.set(at.x, 0.06, at.z); this.ring.visible = true; this.ringT = 1; sfx.tap();
    if (this.vehicle) this.driveTo = at; else this.player.go(at);
  }
  driveTo: Pt | null = null;
  playerAt(): Pt { const p = this.vehicle ? this.vehicle.obj.position : this.player.p.pos; return { x: p.x, z: p.z }; }

  private input() {
    let x = this.stick.x, y = this.stick.y; const k = this.keys;
    if (k.has('a') || k.has('arrowleft')) x -= 1; if (k.has('d') || k.has('arrowright')) x += 1; if (k.has('w') || k.has('arrowup')) y -= 1; if (k.has('s') || k.has('arrowdown')) y += 1;
    const l = Math.hypot(x, y); if (l < 0.15) return null; const m = Math.min(1, l) / l; x *= m; y *= m;
    return { x: (x + y) * Math.SQRT1_2, z: (y - x) * Math.SQRT1_2 }; // the camera looks along (-1, -1)
  }

  step(dt: number) {
    const L = this.level; this.time += dt; if (!L) { for (const f of this.onFrame.slice()) f(dt); return; } // scripts keep their timing while the first place is still loading
    const inp = this.frozen ? null : this.input();
    if (this.vehicle) this.stepVehicle(dt, inp);
    else if (inp && !this.player.locked) {
      this.player.stop(); this.pending = null; const sp = this.playerSpeed(); const n = L.nav.slide(this.player.at, inp.x * sp * dt, inp.z * sp * dt);
      this.player.p.pos.set(n.x, 0, n.z); this.player.p.heading = Math.atan2(inp.x, inp.z); this.player.anim(true, sp * Math.hypot(inp.x, inp.z)); this.player.p.update(dt); sfx.step(L.indoor ? 'tile' : 'stone');
    } else { this.player.speed = this.playerSpeed(); this.player.update(dt); if (this.player.path.length) sfx.step(L.indoor ? 'tile' : 'stone'); }
    const c = this.playerAt();
    for (const m of L.people) { const far = Math.hypot(m.p.pos.x - this.cam.x, m.p.pos.z - this.cam.z) > this.camDist * 1.25; m.p.group.visible = !far && !m.p.group.userData.hidden; m.update(dt); }
    L.update?.(dt); for (const f of this.onFrame) f(dt);
    // closest thing the player can use
    let near: Spot | null = null, nd = 1e9; if (!this.frozen && !this.acting) for (const s of L.spots) { if (s.on && !s.on()) continue; const p = s.pos(), d = Math.hypot(p.x - c.x, p.z - c.z); if (d < s.r + (this.vehicle ? 2.2 : 0) && d < nd) { nd = d; near = s; } }
    if (near !== this.near) { this.near = near; this.onNear(near); }
    if (this.pending && near === this.pending) { const s = this.pending; this.pending = null; this.player.stop(); this.driveTo = null; if (this.vehicle) this.vehicle.v = 0; s.act(); }
    if (this.ring.visible) { this.ringT -= dt * 1.6; const s = 1 + (1 - this.ringT) * 0.8; this.ring.scale.set(s, 1, s); (this.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, this.ringT); if (this.ringT <= 0) this.ring.visible = false; }
    this.stepCamera(dt);
  }
  private stepVehicle(dt: number, inp: Pt | null) {
    const V = this.vehicle!, p = V.obj.position; let want = inp;
    if (inp) this.driveTo = null; else if (this.driveTo && !this.frozen) { const dx = this.driveTo.x - p.x, dz = this.driveTo.z - p.z, d = Math.hypot(dx, dz); if (d < 1.6) this.driveTo = null; else { const s = Math.min(1, d / 7); want = { x: (dx / d) * s, z: (dz / d) * s }; } }
    const amt = want ? Math.hypot(want.x, want.z) : 0; const max = 13;
    if (want && amt > 0.1) { let d = Math.atan2(want.x, want.z) - V.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); V.heading += Math.max(-1, Math.min(1, d * 2.2)) * dt * 3.1; const turn = Math.max(0.25, Math.cos(Math.min(Math.abs(d), Math.PI / 2))); V.v += (max * amt * turn - V.v) * Math.min(1, dt * 1.9); }
    else V.v *= Math.exp(-dt * 3.2);
    const n = this.level!.nav.slide({ x: p.x, z: p.z }, Math.sin(V.heading) * V.v * dt, Math.cos(V.heading) * V.v * dt, 1.25);
    const moved = Math.hypot(n.x - p.x, n.z - p.z); if (dt && moved < Math.abs(V.v) * dt * 0.5) V.v *= 0.86;
    p.x = n.x; p.z = n.z; V.obj.rotation.y = V.heading; this.player.p.pos.set(p.x, 0, p.z);
  }
  private stepCamera(dt: number) {
    const t = this.target(), k = 1 - Math.exp(-dt * 6); this.cam.lerp(t, k); this.camDist += (this.dist() - this.camDist) * (1 - Math.exp(-dt * 4)); const d = this.camDist;
    this.camera.position.set(this.cam.x + d * 0.56, this.cam.y + d * 0.61, this.cam.z + d * 0.56); this.camera.lookAt(this.cam);
    this.sun.target.position.copy(this.cam); this.sun.position.set(this.cam.x - 14, 34, this.cam.z + 20);
    if (this.rig) { this.rig(this.camera); return; }
    const L = this.level!; if (L.covers) {
      const head = new THREE.Vector3(t.x, 1.2, t.z); const dir = head.clone().sub(this.camera.position); const len = dir.length(); this.ray.set(this.camera.position, dir.normalize()); const hit = new THREE.Vector3();
      for (const c of L.covers) { const h = this.ray.ray.intersectBox(c.box, hit); const on = !!h && hit.distanceTo(this.camera.position) < len - 0.5; const goal = on ? 0.13 : 1; const cur = c.mesh.userData.op ?? 1; const o = cur + (goal - cur) * Math.min(1, dt * 8); if (Math.abs(o - cur) > 0.002) { c.mesh.userData.op = o; c.mesh.traverse(x => { const m = (x as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined; if (m) { if (!x.userData.own) { (x as THREE.Mesh).material = m.clone(); x.userData.own = true; } const mm = (x as THREE.Mesh).material as THREE.Material; mm.transparent = o < 0.98; mm.opacity = o; mm.depthWrite = o > 0.6; } }); } }
    }
  }
  render() { if (this.quality === 1 && this.tick++ % 2 === 0) this.renderer.shadowMap.needsUpdate = true; this.renderer.render(this.scene, this.camera); this.placeLabels(); }

  // ---------- floating labels (HTML) ----------
  label(el: HTMLElement, pos: () => THREE.Vector3 | null, far = 60, edge = false) { el.classList.add('g3-label'); el.style.visibility = 'hidden'; this.layer.appendChild(el); const rec = { el, pos, far, edge }; this.labels.push(rec); return () => { el.remove(); this.labels = this.labels.filter(l => l !== rec); }; }
  clearLabels() { this.labels.forEach(l => l.el.remove()); this.labels = []; }
  private placeLabels() {
    const w = this.host.clientWidth, h = this.host.clientHeight, v = new THREE.Vector3();
    for (const l of this.labels) { const p = l.pos(); if (!p || p.distanceTo(this.cam) > l.far) { l.el.style.visibility = 'hidden'; continue; } v.copy(p).project(this.camera); if (l.edge) { const m = 1 - 88 / w; v.x = Math.max(-m, Math.min(m, v.x)); v.y = Math.max(-1 + 60 / h, Math.min(1 - 330 / h, v.y)); } if (Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.2) { l.el.style.visibility = 'hidden'; continue; } l.el.style.visibility = 'visible'; l.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`; l.el.style.zIndex = String(1000 - Math.round(v.z * 900)); }
  }
  /** A little "+20" that rises from a point. */
  pop(text: string, at: THREE.Vector3, tone: 'good' | 'bad' | 'gold' | 'energy' = 'good') { const el = document.createElement('div'); el.innerHTML = `<span class="g3-pop ${tone}">${text}</span>`; const off = this.label(el, () => at); setTimeout(off, 1300); }
  popPlayer(text: string, tone: 'good' | 'bad' | 'gold' | 'energy' = 'good') { const p = this.playerAt(); this.pop(text, new THREE.Vector3(p.x, 2.3, p.z), tone); }

  // ---------- portraits ----------
  private shots = new Map<string, string>();
  portrait(look: PersonLook) {
    const key = JSON.stringify(look); const old = this.shots.get(key); if (old) return old;
    const S = 192, s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 0.1, 20); s.add(new THREE.HemisphereLight('#fff', '#b9a7c9', 2.2)); const l = new THREE.DirectionalLight('#fff3e0', 2.4); l.position.set(-2, 3, 4); s.add(l);
    const p = new Person(look); s.add(p.group); c.position.set(0.32, 1.6, 1.9); c.lookAt(0, 1.46, 0);
    const rt = new THREE.WebGLRenderTarget(S, S, { samples: 4, colorSpace: THREE.SRGBColorSpace }); const r = this.renderer; const sh = r.shadowMap.enabled; r.shadowMap.enabled = false; const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.setClearColor(0, 0);
    r.setRenderTarget(rt); r.clear(); r.render(s, c); const buf = new Uint8Array(S * S * 4); r.readRenderTargetPixels(rt, 0, 0, S, S, buf); r.setRenderTarget(null); r.setClearColor(cc, ca); r.shadowMap.enabled = sh; rt.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d')!, im = x.createImageData(S, S);
    for (let j = 0; j < S; j++) im.data.set(buf.subarray((S - 1 - j) * S * 4, (S - j) * S * 4), j * S * 4); x.putImageData(im, 0, 0);
    const url = cv.toDataURL(); this.shots.set(key, url); return url;
  }
}
export const engine = new Engine();
