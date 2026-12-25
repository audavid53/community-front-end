// Bakes the shared base body into one light skinned mesh plus a small clip set for the real-time
// 3D game (src/g3). Library clips are retargeted here once, so the game never loads the big
// animation library files. Driven by bake3d.mjs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildBody } from './scene.js';
import { applyUAL, ualDuration } from './ual.js';

const FPS = 15;
// name: native clip, or library clip (`ual`), optional upper body from a second library clip
const CLIPS = {
  walk: { native: 'Walk' }, wave: { native: 'Wave' }, run: { native: 'Run' },
  idle: { ual: 'Idle_Loop' }, talk: { ual: 'Idle_Talking_Loop' }, phone: { ual: 'Idle_TalkingPhone_Loop' },
  sit: { ual: 'Sitting_Idle_Loop' }, sittalk: { ual: 'Sitting_Talking_Loop' }, drive: { ual: 'Driving_Loop' },
  carry: { ual: 'Walk_Carry_Loop' }, carryidle: { ual: 'Idle_Loop', upper: 'Walk_Carry_Loop' },
  work: { ual: 'PickUp_Table' }, interact: { ual: 'Interact' }, fix: { ual: 'Fixing_Kneeling' },
  eat: { ual: 'Consume' }, dance: { ual: 'Dance_Loop' }, fold: { ual: 'Idle_FoldArms_Loop' }, no: { ual: 'Idle_No_Loop' }, yes: { ual: 'Yes' },
};
// colour slots the game fills in per person
const SLOTS = ['skin', 'face', 'hair', 'top', 'top2', 'legs', 'belt', 'shoes', 'sole'];
const SLOT_OF = (mesh, mat) => {
  if (/Feet/.test(mesh)) return mat === 'Black' ? 'sole' : 'shoes';
  if (/Legs/.test(mesh)) return mat === 'Brown2' ? 'legs' : 'belt';
  if (mat === 'Skin') return 'skin';
  if (/Head/.test(mesh)) return mat === 'Hair' ? 'hair' : 'face';
  return mat === 'Green' ? 'top' : 'top2';
};
const r = (v, p = 4) => +v.toFixed(p);

export async function bakePerson(body) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync('/tools/blockout/models/chars/q_adventurer.glb');
  const native = Object.fromEntries(gltf.animations.map((a) => [a.name.split('|').pop(), a]));
  const root = await buildBody(body);
  // the original (untouched) materials name the colour slots
  const slotByMesh = {};
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh) slotByMesh[o.name] = SLOT_OF(o.name, o.material.name); });
  const meshes = []; root.traverse((o) => { if (o.isSkinnedMesh && o.visible && !/Backpack/.test(o.name) && !/Backpack/.test(o.parent.name)) meshes.push(o); });
  const bones = root.userData.bones;
  const names = [...new Set(meshes.flatMap((m) => m.skeleton.bones.map((b) => b.name)))];
  // every ancestor of a skin joint up to the root, parents first
  const chain = []; const seen = new Set();
  const add = (o) => { if (!o || o === root || seen.has(o)) return; add(o.parent); seen.add(o); chain.push(o); };
  names.forEach((n) => add(bones[n]));
  Object.values(bones).filter((b) => b.name === 'Body' || b.name === 'Head').forEach(add);

  const ref = meshes[0]; const inv = {};
  ref.skeleton.bones.forEach((b, i) => { inv[b.name] = ref.skeleton.boneInverses[i].clone().multiply(ref.bindMatrix); });
  const pos = [], nor = [], slot = [], sk = [], wt = [], idx = [];
  for (const m of meshes) {
    const g = m.geometry; const base = pos.length / 3;
    const bi = m.skeleton.bones.findIndex((b) => inv[b.name]);
    const D = inv[m.skeleton.bones[bi].name].clone().invert().multiply(m.skeleton.boneInverses[bi]).multiply(m.bindMatrix);
    m.skeleton.bones.forEach((b, i) => { if (!inv[b.name]) inv[b.name] = m.skeleton.boneInverses[i].clone().multiply(m.bindMatrix).multiply(D.clone().invert()); });
    const N = new THREE.Matrix3().getNormalMatrix(D); const v = new THREE.Vector3();
    const P = g.attributes.position, Nn = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight;
    const s = SLOTS.indexOf(slotByMesh[m.name]);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(D); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(Nn, i).applyMatrix3(N).normalize(); nor.push(r(v.x, 3), r(v.y, 3), r(v.z, 3));
      slot.push(s);
      const w = [W.getX(i), W.getY(i), W.getZ(i), W.getW(i)]; const t = w.reduce((a, b) => a + b, 0) || 1;
      sk.push(...[J.getX(i), J.getY(i), J.getZ(i), J.getW(i)].map((j) => chain.indexOf(m.skeleton.bones[j])));
      wt.push(...w.map((x) => r(x / t, 3)));
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i);
  }
  // clips
  const mixer = new THREE.AnimationMixer(root);
  const setNative = (clip, t) => { mixer.stopAllAction(); const a = mixer.clipAction(clip); a.play(); mixer.setTime(t); for (const [n, sc] of Object.entries(root.userData.restScale)) bones[n].scale.copy(sc); };
  const clips = {};
  const tracked = chain;
  setNative(native.Idle_Neutral, 0);
  const restLocal = tracked.map((b) => ({ n: b.name, parent: tracked.indexOf(b.parent), p: b.position.toArray().map((x) => r(x, 6)), q: b.quaternion.toArray().map((x) => r(x, 5)), s: b.scale.toArray().map((x) => r(x, 5)) }));
  for (const [name, c] of Object.entries(CLIPS)) {
    const dur = c.native ? native[c.native].duration : ualDuration(c.ual);
    const n = Math.max(2, Math.round(dur * FPS)); const q = tracked.map(() => []), p = tracked.map(() => []);
    for (let f = 0; f <= n; f++) {
      const t = f / n;
      if (c.native) setNative(native[c.native], Math.min(t, 0.9999) * dur);
      else { setNative(native.Idle_Neutral, 0); applyUAL(root, c.ual, Math.min(t, 0.9999), c.upper || null, 0); }
      tracked.forEach((b, i) => { q[i].push(...b.quaternion.toArray()); p[i].push(...b.position.toArray()); });
    }
    const tr = {};
    tracked.forEach((b, i) => {
      const o = {}; const moves = (a, k, eps) => a.some((x, j) => Math.abs(x - restLocal[i][k][j % (k === 'q' ? 4 : 3)]) > eps);
      if (moves(q[i], 'q', 0.002)) o.q = q[i].map((x) => r(x, 4));
      if (['Body', 'FootL', 'FootR', 'Root', 'Hips'].includes(b.name) && moves(p[i], 'p', 1e-5)) o.p = p[i].map((x) => r(x, 6));
      if (o.q || o.p) tr[b.name] = o;
    });
    clips[name] = { d: r(dur), n, tr };
  }
  return {
    slots: SLOTS, k: r(root.userData.k, 6), lift: r(root.userData.lift, 5),
    bones: restLocal, inv: chain.map((b) => (inv[b.name] ? inv[b.name].toArray().map((x) => r(x, 6)) : null)),
    pos: pos.map((x) => r(x, 5)), nor, slot, sk, wt, idx, clips,
  };
}
