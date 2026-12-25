import * as THREE from 'three';

export type Hair = 'lowcut' | 'afro' | 'puff' | 'braids' | 'gele' | 'long' | 'hijab' | 'cap';
export interface PersonLook { body: 'a' | 'b'; skin: string; hair: Hair; hairColor: string; top: string; top2?: string; legs: string; shoes?: string }
export type ClipName = 'walk' | 'wave' | 'run' | 'idle' | 'talk' | 'phone' | 'sit' | 'sittalk' | 'drive' | 'carry' | 'carryidle' | 'work' | 'interact' | 'fix' | 'eat' | 'dance' | 'fold' | 'no' | 'yes';

interface Baked {
  slots: string[]; k: number; lift: number;
  bones: { n: string; parent: number; p: number[]; q: number[]; s: number[] }[];
  inv: (number[] | null)[]; pos: number[]; nor: number[]; slot: number[]; sk: number[]; wt: number[]; idx: number[];
  clips: Record<string, { d: number; n: number; tr: Record<string, { q?: number[]; p?: number[] }> }>;
}
const HEIGHT = 0.9; // the baked body is 2 units tall; people in the game are 1.8 m
let data: Record<'a' | 'b', Baked>; let base: THREE.BufferGeometry; let slotOf: Uint8Array;
const clips: Record<'a' | 'b', Record<string, THREE.AnimationClip>> = { a: {}, b: {} };

export async function loadPeople3D() {
  const [a, b] = await Promise.all(['a', 'b'].map(x => fetch(`/assets/g3/person_${x}.json`).then(r => r.json()))) as [Baked, Partial<Baked>];
  data = { a, b: { ...a, ...b } as Baked };
  const hair = a.slots.indexOf('hair'), facial = a.slots.indexOf('face');
  slotOf = Uint8Array.from(a.slot);
  base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
  base.setAttribute('normal', new THREE.Float32BufferAttribute(a.nor, 3));
  base.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(a.sk, 4));
  base.setAttribute('skinWeight', new THREE.Float32BufferAttribute(a.wt, 4));
  const idx: number[] = []; for (let i = 0; i < a.idx.length; i += 3) if (slotOf[a.idx[i]] !== hair && slotOf[a.idx[i]] !== facial) idx.push(a.idx[i], a.idx[i + 1], a.idx[i + 2]);
  base.setIndex(idx);
  for (const body of ['a', 'b'] as const) for (const [name, c] of Object.entries(data[body].clips)) {
    const times = Array.from({ length: c.n + 1 }, (_, i) => (i / c.n) * c.d); const tracks: THREE.KeyframeTrack[] = [];
    for (const [bone, t] of Object.entries(c.tr)) {
      if (t.q) tracks.push(new THREE.QuaternionKeyframeTrack(bone + '.quaternion', times, t.q));
      if (t.p) tracks.push(new THREE.VectorKeyframeTrack(bone + '.position', times, t.p));
    }
    clips[body][name] = new THREE.AnimationClip(name, c.d, tracks);
  }
}

const HS = 1.15;
function hairMesh(kind: Hair, color: string): THREE.Mesh | THREE.Group {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 }); const dark = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.75), roughness: 0.95 });
  const blob = (x: number, y: number, z: number, m = mat, seg = 16) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, seg, 12), m); o.scale.set(x * HS, y * HS, z * HS); return o; };
  const put = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x * HS, y * HS, z * HS); return o; };
  const g = new THREE.Group();
  switch (kind) {
    case 'lowcut': g.add(blob(0.148, 0.125, 0.168)); break;
    case 'cap': { g.add(put(blob(0.168, 0.11, 0.182), 0, 0.02, -0.02)); const b = new THREE.Mesh(new THREE.BoxGeometry(0.22 * HS, 0.02 * HS, 0.15 * HS), dark); b.position.set(0, 0.02, 0.2 * HS); g.add(b); break; }
    case 'afro': g.add(blob(0.205, 0.175, 0.2)); break;
    case 'puff': g.add(blob(0.158, 0.115, 0.172), put(blob(0.11, 0.11, 0.11), 0, 0.17, -0.08)); break;
    case 'braids': g.add(blob(0.16, 0.12, 0.174)); for (let i = 0; i < 9; i++) { const a = Math.PI * 0.15 + (i / 8) * Math.PI * 0.7; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * HS, 0.015 * HS, 0.36 * HS, 6), dark); g.add(put(c, Math.cos(a) * 0.15, -0.12, -Math.sin(a) * 0.13)); } break;
    case 'gele': { const a = blob(0.22, 0.13, 0.2); a.rotation.z = -0.2; const b = put(blob(0.16, 0.09, 0.13, dark), 0.08, 0.1, -0.04); b.rotation.z = 0.5; g.add(a, b); break; }
    case 'long': g.add(blob(0.162, 0.12, 0.176), put(blob(0.17, 0.24, 0.1), 0, -0.16, -0.1)); break;
    case 'hijab': { g.add(put(blob(0.2, 0.22, 0.205), 0, -0.05, 0)); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * HS, 0.25 * HS, 0.22 * HS, 16), mat); g.add(put(c, 0, -0.27, 0)); break; }
  }
  g.traverse(o => { o.castShadow = true; });
  return g;
}
const HAIR_Y: Record<Hair, number> = { lowcut: 0.165, cap: 0.22, afro: 0.245, puff: 0.195, braids: 0.2, gele: 0.3, long: 0.2, hijab: 0.17 };
const HAIR_Z: Record<Hair, number> = { lowcut: -0.03, cap: -0.02, afro: -0.075, puff: -0.045, braids: -0.045, gele: -0.03, long: -0.045, hijab: -0.08 };

/** Friendly eyes, brows and a smile, placed where the model's own eyes were. */
const faceAt: Partial<Record<'a' | 'b', { x: number; y: number; z: number }>> = {};
function faceMesh(skin: string) {
  const g = new THREE.Group(); const ink = new THREE.MeshBasicMaterial({ color: '#1d1412' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), lip = new THREE.MeshBasicMaterial({ color: new THREE.Color(skin).multiplyScalar(0.42) });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), ink); e.scale.set(0.02, 0.03, 0.012); e.position.set(s * 0.058, 0, 0); g.add(e);
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), white); w.position.set(s * 0.058 + 0.007, 0.011, 0.012); g.add(w);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.011, 0.012), ink); b.position.set(s * 0.06, 0.055, 0); b.rotation.z = -s * 0.14; g.add(b);
  }
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0075, 6, 14, Math.PI * 0.8), lip); m.rotation.z = Math.PI * 1.1; m.position.set(0, -0.075, 0.004); g.add(m);
  return g;
}

export class Person {
  group = new THREE.Group();
  readonly look: PersonLook;
  private inner = new THREE.Group();
  private mixer: THREE.AnimationMixer; private action: THREE.AnimationAction | null = null;
  private bones: Record<string, THREE.Bone> = {}; private prop: THREE.Object3D | null = null; private wl = new THREE.Vector3(); private wr = new THREE.Vector3();
  clip: ClipName = 'idle'; heading = 0;

  constructor(look: PersonLook) {
    this.look = look; const d = data[look.body];
    const list = d.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.p); o.quaternion.fromArray(b.q); o.scale.fromArray(b.s); return o; });
    d.bones.forEach((b, i) => { if (b.parent >= 0) list[b.parent].add(list[i]); else this.inner.add(list[i]); this.bones[b.n] = list[i]; });
    const geo = base.clone(); const cols: Record<string, string> = { skin: look.skin, face: '#1d1412', hair: look.hairColor, top: look.top, top2: look.top2 ?? look.top, legs: look.legs, belt: '#3a2c22', shoes: look.shoes ?? '#f1ece3', sole: '#2b2730' };
    const palette = d.slots.map(s => new THREE.Color(cols[s])); const col = new Float32Array(slotOf.length * 3);
    for (let i = 0; i < slotOf.length; i++) { const c = palette[slotOf[i]]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    mesh.castShadow = true; mesh.frustumCulled = false;
    this.inner.add(mesh);
    // hair sits on the head in body units, then follows the head bone
    this.inner.scale.setScalar(d.k); this.inner.position.y = d.lift; this.inner.updateMatrixWorld(true);
    const hp = this.bones.Head.getWorldPosition(new THREE.Vector3()); const hair = hairMesh(look.hair, look.hairColor);
    hair.position.set(hp.x, hp.y + HAIR_Y[look.hair] * HS, hp.z + HAIR_Z[look.hair] * HS); hair.updateMatrixWorld(true); this.bones.Head.attach(hair);
    mesh.bind(new THREE.Skeleton(list, d.inv.map(m => (m ? new THREE.Matrix4().fromArray(m) : new THREE.Matrix4()))), new THREE.Matrix4());
    if (!faceAt[look.body]) { // measure once where the model's eyes sit
      const f = d.slots.indexOf('face'), v = new THREE.Vector3(), b = new THREE.Box3(); mesh.skeleton.update(); mesh.updateMatrixWorld(true);
      for (let i = 0; i < slotOf.length; i++) if (slotOf[i] === f) { mesh.getVertexPosition(i, v); b.expandByPoint(v.applyMatrix4(mesh.matrixWorld)); }
      faceAt[look.body] = { x: (b.min.x + b.max.x) / 2, y: b.min.y + (b.max.y - b.min.y) * 0.4, z: b.max.z };
    }
    const fa = faceAt[look.body]!, face = faceMesh(look.skin); face.position.set(fa.x, fa.y, fa.z + 0.004); face.updateMatrixWorld(true); this.bones.Head.attach(face);
    this.inner.scale.setScalar(d.k * HEIGHT); this.inner.position.y = d.lift * HEIGHT;
    this.group.add(this.inner);
    this.mixer = new THREE.AnimationMixer(this.inner);
    this.play('idle', 0); this.mixer.update(Math.random() * 2);
  }
  get pos() { return this.group.position; }
  play(name: ClipName, fade = 0.18, speed = 1) {
    if (this.action && this.clip === name) { this.action.timeScale = speed; return; }
    const next = this.mixer.clipAction(clips[this.look.body][name]); next.reset(); next.timeScale = speed;
    next.play();
    if (this.action) { if (fade) next.crossFadeFrom(this.action, fade, false); else this.action.stop(); }
    this.action = next; this.clip = name;
  }
  face(x: number, z: number) { this.heading = Math.atan2(x - this.pos.x, z - this.pos.z); }
  /** Hold something between both hands (or nothing). */
  hold(o: THREE.Object3D | null) { if (this.prop) this.group.remove(this.prop); this.prop = o; if (o) this.group.add(o); }
  get holding() { return !!this.prop; }
  update(dt: number) {
    let d = this.heading - this.group.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.group.rotation.y += d * Math.min(1, dt * 12);
    if (!this.group.visible) return;
    this.mixer.update(dt);
    if (this.prop) {
      this.group.updateMatrixWorld(true);
      this.bones.WristL.getWorldPosition(this.wl); this.bones.WristR.getWorldPosition(this.wr);
      this.wl.add(this.wr).multiplyScalar(0.5); this.wl.y += 0.12; this.prop.position.copy(this.group.worldToLocal(this.wl)); this.prop.position.z += 0.1;
    }
  }
}
