// Career Arena 3D blockout: one shared base body, layered parts, rendered to 2D sprite layers.
// Runs in a browser page (tools/blockout/index.html), driven by tools/blockout/render.mjs.
//
// Base: Quaternius modular character (CC0), one skeleton for every person.
// Every layer is rendered on its own with the other layers as invisible depth occluders, so the
// game can stack the layers in any order and still get correct overlap. Layers are rendered in
// neutral grey so the game can tint them (skin tone, hair colour, uniform colour).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadUAL, applyUAL } from './ual.js';

export const CELL = { w: 144, h: 208, footX: 72, footY: 180 }; // render cell (px); feet at footX/footY
const PX_PER_M = 78;                                           // body is ~2.0 units tall -> ~156 px

// ---------- renderer, camera, light ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(CELL.w, CELL.h);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight('#fff6ea', '#8090ad', 2.5); scene.add(hemi);
const key = new THREE.DirectionalLight('#fff1dc', 2.9); key.position.set(-4, 9, 5); scene.add(key);
const rim = new THREE.DirectionalLight('#d6e6ff', 1.6); rim.position.set(5, 4, -6); scene.add(rim);

// 2:1 isometric: azimuth 45 deg, pitch 30 deg. Game +x -> three +X, game +y -> three +Z.
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const pitch = Math.PI / 6;
cam.position.set(Math.cos(pitch) * Math.SQRT1_2 * 20, Math.sin(pitch) * 20, Math.cos(pitch) * Math.SQRT1_2 * 20);
cam.lookAt(0, 0, 0);
cam.updateMatrixWorld();
function frameCamera(cell = CELL, ppm = PX_PER_M) {
  // world origin (feet) lands on (footX, footY) of the cell
  const halfW = cell.w / 2 / ppm, halfH = cell.h / 2 / ppm;
  const offX = (cell.w / 2 - cell.footX) / ppm, offY = (cell.footY - cell.h / 2) / ppm;
  cam.left = -halfW + offX; cam.right = halfW + offX; cam.top = halfH + offY; cam.bottom = -halfH + offY;
  cam.updateProjectionMatrix();
}

// ---------- loading ----------
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
async function load(path) {
  if (!cache.has(path)) cache.set(path, loader.loadAsync('/tools/blockout/models/' + path));
  return cache.get(path);
}

// ---------- materials ----------
// Each material gets a layer. Layer colours are neutral greys (tinted in game); face stays real.
const GREY = (v) => new THREE.Color(v, v, v);
function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: false, ...opts });
}
const LAYER_OF = {
  // male (Adventurer)
  'Adventurer_Feet:Black': ['shoes', 0.55], 'Adventurer_Feet:Grey': ['shoes', 1.0],
  'Adventurer_Legs:Brown2': ['legs', 1.0], 'Adventurer_Legs:Brown': ['legs', 0.82],
  'Adventurer_Body:Green': ['top', 1.0], 'Adventurer_Body:LightGreen': ['top', 0.86], 'Adventurer_Body:Skin': ['skin', 1.0],
  'Adventurer_Head:Skin': ['skin', 1.0], 'Adventurer_Head:Eyebrows': ['face', '#1d1412'], 'Adventurer_Head:Eye': ['face', '#1d1412'], 'Adventurer_Head:Hair': ['hair', 1.0],
  // female head (Medieval)
  'Medieval_Head:Skin': ['skin', 1.0], 'Medieval_Head:Black': ['face', '#1d1412'], 'Medieval_Head:White': ['skin', 1.0],
  'Medieval_Head:DarkBrown': ['hair', 0.85], 'Medieval_Head:Brown': ['hair', 1.0],
};

// ---------- base body ----------
// body 'a' = straight build (male head), body 'b' = curved build (female head). Same skeleton and clips.
const BODY_SCALE = { // Whiteout-like stylised proportions: bigger head and hands, sturdier limbs
  a: { Head: 1.28, WristL: 1.25, WristR: 1.25, Chest: [1.1, 1, 1.12], UpperArmL: [1.3, 1, 1.3], UpperArmR: [1.3, 1, 1.3], UpperLegL: [1.25, 1, 1.25], UpperLegR: [1.25, 1, 1.25], FootL: 1.1, FootR: 1.1 },
  b: { Head: 1.3, WristL: 1.18, WristR: 1.18, Chest: [1.0, 1, 1.06], ShoulderL: 0.95, ShoulderR: 0.95, Hips: [1.12, 1, 1.08], UpperArmL: [1.2, 1, 1.2], UpperArmR: [1.2, 1, 1.2], UpperLegL: [1.25, 1, 1.25], UpperLegR: [1.25, 1, 1.25] },
};
// The female model's head mixes hair into its skin material, which breaks tinting; both builds
// use the same head and get their look from hair shapes and body proportions instead.
const USE_FEMALE_HEAD = false;
let clips = null;
export async function buildBody(body) {
  const male = await load('chars/q_adventurer.glb');
  const female = await load('chars/q_hooded_adventurer.glb');
  clips = clips || Object.fromEntries(male.animations.map((a) => [a.name.split('|').pop(), a]));
  const root = SkeletonUtils.clone(male.scene);
  root.traverse((o) => { if (o.isMesh && (o.name === 'Backpack' || o.parent?.name === 'Backpack')) o.visible = false; });
  if (body === 'b' && USE_FEMALE_HEAD) {
    // swap the head for the female head, bound to this skeleton
    const fem = SkeletonUtils.clone(female.scene);
    let skel = null; const parts = [];
    fem.traverse((o) => { if (o.isSkinnedMesh && /^Medieval_Head/.test(o.name)) parts.push(o); });
    root.traverse((o) => { if (o.isSkinnedMesh && !skel) skel = o.skeleton; });
    root.traverse((o) => { if (o.isMesh && /^Adventurer_Head/.test(o.name)) o.visible = false; });
    const holder = skel.bones[0].parent;
    for (const m of parts) {
      const bones = m.skeleton.bones.map((b) => skel.bones.find((x) => x.name === b.name));
      const sk = new THREE.Skeleton(bones, m.skeleton.boneInverses);
      const bm = m.bindMatrix.clone();
      m.removeFromParent(); holder.add(m);
      m.bind(sk, bm);
      m.userData.part = 'Medieval_Head';
    }
  }
  // materials -> layers
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const meshName = o.name.replace(/_\d+$/, '').replace(/\.\d+$/, '');
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map((m) => {
      const base = (o.userData.part === 'Medieval_Head' || meshName.startsWith('Medieval_Head')) ? 'Medieval_Head' : meshName.replace(/(Adventurer_\w+?)(_\d+)?$/, '$1');
      const k = Object.keys(LAYER_OF).find((x) => x === base + ':' + m.name) || Object.keys(LAYER_OF).find((x) => x.endsWith(':' + m.name) && base.startsWith(x.split(':')[0]));
      const [layer, tone] = k ? LAYER_OF[k] : ['top', 0.86];
      const nm = makeMat(typeof tone === 'string' ? new THREE.Color(tone) : GREY(tone));
      nm.userData.layer = layer;
      return nm;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
    o.frustumCulled = false;
  });
  // proportions
  const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  root.userData.restPose = Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, [b.quaternion.clone(), b.position.clone()]]));
  await loadUAL(load);
  for (const [name, s] of Object.entries(BODY_SCALE[body])) {
    const b = bones[name]; if (!b) continue;
    if (Array.isArray(s)) b.scale.set(...s); else b.scale.setScalar(s);
  }
  root.userData.bones = bones;
  // normalise height to 2.0 units (feet at y=0)
  root.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(root, true);
  const k = 2.0 / (bb.max.y - bb.min.y);
  root.scale.setScalar(k);
  root.userData.k = k;
  root.userData.lift = -bb.min.y * k; // puts the soles on y = 0
  root.userData.restScale = Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.scale.clone()]));
  return root;
}

// ---------- attachments (procedural blockout meshes on bones) ----------
function attach(root, boneName, mesh, layer, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const bone = root.userData.bones[boneName];
  mesh.position.set(...pos); mesh.rotation.set(...rot);
  mesh.traverse((o) => { if (o.isMesh) { o.material.userData.layer = layer; o.frustumCulled = false; } });
  bone.add(mesh);
  return mesh;
}
const g = (v) => makeMat(GREY(v));
function blob(rx, ry, rz, v = 0.85, seg = 14) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)), g(v)); m.scale.set(rx, ry, rz); return m; }
function box(w, h, d, mat) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); }
function cyl(r1, r2, h, v = 0.85, seg = 12) { return new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), g(v)); }

// Head bone local space: +Y up the head, +Z forward. Units follow the skeleton (cm-ish scale inside armature).
// Measured once at runtime so attachments fit the head regardless of rig units.
function headSize(root) {
  const head = root.userData.bones.Head; const w = new THREE.Vector3(); head.getWorldScale(w); return 1 / w.y;
}

export const HAIR = {
  // 'native' keeps the model's own hair; the rest replace it with a blockout shape
  native: () => null,
  none: () => null, // bald mannequin for generation templates
  lowcut: (s) => blob(0.17 * s, 0.1 * s, 0.18 * s, 0.85),
  afro: (s) => blob(0.24 * s, 0.21 * s, 0.24 * s, 0.85, 18),
  puff: (s) => { const gp = new THREE.Group(); gp.add(blob(0.17 * s, 0.11 * s, 0.18 * s)); const p = blob(0.11 * s, 0.11 * s, 0.11 * s); p.position.set(0, 0.17 * s, -0.08 * s); gp.add(p); return gp; },
  braids: (s) => {
    const gp = new THREE.Group(); gp.add(blob(0.175 * s, 0.12 * s, 0.185 * s));
    for (let i = 0; i < 9; i++) { const a = Math.PI * 0.15 + (i / 8) * Math.PI * 0.7; const b = cyl(0.018 * s, 0.014 * s, 0.34 * s, 0.75, 6); b.position.set(Math.cos(a) * 0.15 * s, -0.12 * s, -Math.sin(a) * 0.13 * s); gp.add(b); }
    return gp;
  },
  gele: (s) => { const gp = new THREE.Group(); const a = blob(0.22 * s, 0.13 * s, 0.2 * s, 0.9); a.rotation.z = -0.2; gp.add(a); const b = blob(0.16 * s, 0.09 * s, 0.13 * s, 0.75); b.position.set(0.08 * s, 0.1 * s, -0.04 * s); b.rotation.z = 0.5; gp.add(b); return gp; },
  long: (s) => { const gp = new THREE.Group(); gp.add(blob(0.18 * s, 0.12 * s, 0.19 * s)); const b = blob(0.17 * s, 0.24 * s, 0.1 * s, 0.85, 16); b.position.set(0, -0.16 * s, -0.1 * s); gp.add(b); return gp; },
  hijab: (s) => { const gp = new THREE.Group(); const a = blob(0.2 * s, 0.22 * s, 0.205 * s, 0.9, 18); a.position.y = -0.05 * s; gp.add(a); const c = cyl(0.16 * s, 0.24 * s, 0.22 * s, 0.85, 16); c.position.y = -0.27 * s; gp.add(c); return gp; },
};
// vertical offset (in head units) where each blockout hair sits on the skull
// offsets from the head bone (base of the skull) in head units; +y up, +z toward the face
const HAIR_Y = { none: 0, long: 0.2, lowcut: 0.2, afro: 0.21, puff: 0.2, braids: 0.2, gele: 0.3, hijab: 0.17 };
const HAIR_Z = { none: 0, long: -0.03, lowcut: -0.02, afro: -0.04, puff: -0.03, braids: -0.03, gele: -0.03, hijab: -0.08 };
const HEAD_SIZE = { a: 1.15, b: 1.12 }; // world size of one head unit for each build

export const PROPS = {
  box: () => { const m = box(0.36, 0.26, 0.3, makeMat('#c69a5c')); m.name = 'prop_box'; return m; },
  tray: () => { const gp = new THREE.Group(); gp.add(box(0.42, 0.03, 0.3, makeMat('#d9d4cc'))); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 10), makeMat('#ffffff')); c.position.set(0.08, 0.065, 0); gp.add(c); const c2 = c.clone(); c2.position.set(-0.1, 0.065, 0.04); gp.add(c2); return gp; },
  phone: () => box(0.07, 0.14, 0.015, makeMat('#22242c')),
  clipboard: () => { const gp = new THREE.Group(); gp.add(box(0.2, 0.27, 0.015, makeMat('#a87b4a'))); const p = box(0.17, 0.22, 0.004, makeMat('#ffffff')); p.position.z = 0.01; gp.add(p); return gp; },
  cup: () => new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.1, 10), makeMat('#ffffff')),
};

export const HATS = {
  cap: (s) => { const gp = new THREE.Group(); const c = blob(0.19 * s, 0.1 * s, 0.2 * s, 0.85); gp.add(c); const b = box(0.2 * s, 0.015 * s, 0.13 * s, g(0.7)); b.position.set(0, -0.01 * s, 0.2 * s); gp.add(b); return gp; },
};

// ---------- spec -> rig ----------
export async function buildPerson(spec) {
  const root = await buildBody(spec.body || 'a');
  const s = headSize(root);
  const head = root.userData.bones.Head;
  // blockout hair and hats are placed in the CHARACTER's frame (world metres, body = 2 units tall),
  // then re-parented to the head bone so they follow every animation.
  root.updateMatrixWorld(true);
  const headPos = new THREE.Vector3(); head.getWorldPosition(headPos);
  const place = (mesh, layer, off) => {
    mesh.traverse((o) => { if (o.isMesh) { o.material.userData.layer = layer; o.frustumCulled = false; } });
    mesh.position.set(headPos.x + off[0], headPos.y + off[1], headPos.z + off[2]);
    scene.add(mesh); mesh.updateMatrixWorld(true); head.attach(mesh);
  };
  const HS = HEAD_SIZE[spec.body || 'a'];
  if (spec.hair && spec.hair !== 'native') {
    // hide the model's own hair, add a blockout hair shape on the head bone
    root.traverse((o) => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { if (m.userData.layer === 'hair') m.userData.hidden = true; }); } });
    const h = HAIR[spec.hair](HS);
    if (h) place(h, 'hair', [0, HAIR_Y[spec.hair] * HS, HAIR_Z[spec.hair] * HS]);
  }
  if (spec.hat && HATS[spec.hat]) place(HATS[spec.hat](HS), 'hat', [0, 0.3 * HS, 0]);
  root.userData.spec = spec;
  root.userData.headS = s;
  return root;
}

// ---------- animation ----------
// Clips from the base model, retargeted clips from the Universal Animation Library (`ual`, see
// ual.js), plus pose overrides for anything neither has.
// Override angles are applied on top of the clip each frame (bone-local rotations, radians).
const ANIMS = {
  idle:      { clip: 'Idle_Neutral', frames: 8, loop: true, fps: 6 },
  walk:      { clip: 'Walk', frames: 8, loop: true, fps: 12 },
  work:      { clip: 'Idle_Neutral', ual: 'PickUp_Table', frames: 8, loop: true, fps: 9 },
  talk:      { clip: 'Idle_Neutral', ual: 'Idle_Talking_Loop', frames: 8, loop: true, fps: 8 },
  wave:      { clip: 'Wave', frames: 6, loop: true, fps: 9 },
  carry:     { clip: 'Idle_Neutral', ual: 'Walk_Carry_Loop', frames: 8, loop: true, fps: 12, prop: 'box' },
  carryidle: { clip: 'Idle_Neutral', ual: 'Idle_Loop', ualUpper: 'Walk_Carry_Loop', ualUpperT: 0, frames: 8, loop: true, fps: 6, prop: 'box' },
  sit:       { clip: 'Idle_Neutral', ual: 'Sitting_Idle_Loop', frames: 8, loop: true, fps: 6 },
  sitwork:   { clip: 'Idle_Neutral', ual: 'Sitting_Talking_Loop', frames: 8, loop: true, fps: 8 },
  tired:     { clip: 'Idle_Neutral', ual: 'Idle_Loop', frames: 8, loop: true, fps: 5, pose: 'tired' },
  phone:     { clip: 'Idle_Neutral', ual: 'Idle_TalkingPhone_Loop', frames: 8, loop: true, fps: 6, prop: 'phone' },
  cheer:     { clip: 'Idle_Neutral', ual: 'Idle_Loop', frames: 8, loop: true, fps: 10, pose: 'cheer' },
};
export const ANIM_NAMES = Object.keys(ANIMS);
const R = THREE.MathUtils.degToRad;
// Poses are in the CHARACTER's frame, not the bone's: x = degrees about the character's
// left-right axis (positive tips the top of a bone forward, so a hanging limb swings BACK and a
// head nods down); z = degrees about the forward axis (positive swings a hanging limb toward the
// character's left side). Applied on top of the clip each frame, parents before children.
const POSES = {
  carry: () => ({ UpperArmL: { x: -30, z: -6 }, UpperArmR: { x: -30, z: 6 }, LowerArmL: { x: -70 }, LowerArmR: { x: -70 } }),
  sit: () => ({ UpperLegL: { x: -88 }, UpperLegR: { x: -88 }, LowerLegL: { x: 88 }, LowerLegR: { x: 88 }, _drop: 0.5 }),
  sitwork: (t) => ({ ...POSES.sit(), UpperArmL: { x: -28, z: -6 }, UpperArmR: { x: -28, z: 6 }, LowerArmL: { x: -50 - 10 * Math.sin(t * 6.283 * 2) }, LowerArmR: { x: -50 - 10 * Math.sin(t * 6.283 * 2 + 2) }, Head: { x: 12 } }),
  talk: (t) => ({ UpperArmR: { x: -25 - 12 * Math.sin(t * 6.283), z: -12 }, LowerArmR: { x: -55 }, Head: { x: 3 * Math.sin(t * 6.283 * 2) } }),
  tired: () => ({ Chest: { x: 16 }, Neck: { x: 10 }, Head: { x: 16 }, UpperArmL: { z: 4 }, UpperArmR: { z: -4 } }),
  phone: () => ({ UpperArmR: { x: -38, z: 10 }, LowerArmR: { x: -105 }, Head: { x: 20 } }),
  cheer: (t) => ({ UpperArmL: { z: 150 }, UpperArmR: { z: -150 }, LowerArmL: { z: 10 }, LowerArmR: { z: -10 }, _hop: Math.abs(Math.sin(t * Math.PI * 2)) * 0.18 }),
};
const PROP_BONE = { box: ['Chest', [0, 0.05, 0.32], [0, 0, 0]], phone: ['WristR', [0, 0.1, 0.04], [0.3, 0, 0]], tray: ['Chest', [0, -0.05, 0.36], [0, 0, 0]], clipboard: ['WristL', [0, 0.12, 0.04], [0, 0, 0]], cup: ['WristR', [0, 0.09, 0.05], [0, 0, 0]] };

const _q = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _v = new THREE.Vector3();
function applyPose(root, poseName, t) {
  const p = typeof poseName === 'object' ? poseName : POSES[poseName]?.(t); if (!p) return { drop: 0, hop: 0 };
  const bones = root.userData.bones;
  // parents first so each bone's world frame is current when we convert the axis
  const names = Object.keys(p).filter((n) => !n.startsWith('_') && bones[n]);
  const depth = (b) => { let d = 0; while (b.parent) { d++; b = b.parent; } return d; };
  names.sort((a, b) => depth(bones[a]) - depth(bones[b]));
  const rootQ = new THREE.Quaternion(); root.updateMatrixWorld(true); root.getWorldQuaternion(rootQ);
  for (const name of names) {
    const b = bones[name]; const v = p[name];
    root.updateMatrixWorld(true);
    const parentQ = new THREE.Quaternion(); b.parent.getWorldQuaternion(parentQ);
    const toLocal = parentQ.clone().invert().multiply(rootQ); // character frame -> parent frame
    for (const [axis, deg] of [[[1, 0, 0], v.x], [[0, 0, 1], v.z], [[0, 1, 0], v.y]]) {
      if (!deg) continue;
      _v.set(...axis).applyQuaternion(toLocal).normalize();
      _qa.setFromAxisAngle(_v, R(deg));
      b.quaternion.premultiply(_qa);
    }
  }
  return { drop: p._drop || 0, hop: p._hop || 0 };
}


/** Pose the body for animation A at normalised time t: base clip, optional library clip, overrides. */
function poseFrame(root, mixer, A, t) {
  const clip = clips[A.clip];
  mixer.setTime(t * clip.duration);
  for (const [n, sc] of Object.entries(root.userData.restScale)) root.userData.bones[n].scale.copy(sc);
  if (A.ual) applyUAL(root, A.ual, t, A.ualUpper || null, A.ualUpperT ?? t);
  // a carried box sits between the hands
  const box = root.getObjectByName('prop_box');
  if (box && A.ual) {
    const b = root.userData.bones; root.updateMatrixWorld(true);
    const l = b.WristL.getWorldPosition(new THREE.Vector3()), r = b.WristR.getWorldPosition(new THREE.Vector3());
    const mid = l.add(r).multiplyScalar(0.5); mid.y += 0.12;
    box.parent.updateMatrixWorld(true); box.position.copy(box.parent.worldToLocal(mid));
  }
  const r = applyPose(root, A.pose, t);
  root.position.y = (root.userData.lift || 0) - r.drop + r.hop;
  root.updateMatrixWorld(true);
}

// ---------- rendering ----------
// Screen directions (game): s = toward the camera. Only 5 are rendered; sw/w/nw are mirrors.
export const DIRS = ['s', 'se', 'e', 'ne', 'n'];
// three-space facing vectors for each screen direction (game +x = three +X, game +y = three +Z)
const FACE = { s: [1, 1], se: [1, 0], e: [1, -1], ne: [0, -1], n: [-1, -1] };

const holder = new THREE.Group(); scene.add(holder);
const LAYERS = ['skin', 'face', 'hair', 'hat', 'top', 'legs', 'shoes', 'prop'];

function setLayerVisibility(root, layer) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      const L = m.userData.layer || 'top';
      const hidden = m.userData.hidden;
      m.visible = !hidden;
      if (layer === 'all') { m.colorWrite = true; m.depthWrite = true; continue; }
      const on = L === layer;
      m.colorWrite = on; m.depthWrite = true;
    }
  });
}

/** Renders every frame of every animation and direction for a person, one image per layer.
 *  Returns { layers: { [layer]: { [anim]: { [dir]: dataURL[] } } } } trimmed later by the packer. */
export async function renderPerson(spec, opts = {}) {
  frameCamera();
  const root = await buildPerson(spec);
  holder.clear(); holder.add(root);
  const mixer = new THREE.AnimationMixer(root);
  const anims = opts.anims || ANIM_NAMES;
  const out = {};
  const canvas = renderer.domElement;
  for (const anim of anims) {
    const A = ANIMS[anim];
    const clip = clips[A.clip];
    mixer.stopAllAction();
    const action = mixer.clipAction(clip); action.reset().play();
    let prop = null;
    const propName = A.prop || null;
    if (propName) { const [bn, pos, rot] = PROP_BONE[propName]; const s = root.userData.headS; prop = PROPS[propName](); prop.scale.setScalar(s); prop.position.set(pos[0] * s, pos[1] * s, pos[2] * s); prop.rotation.set(...rot); prop.traverse((o) => { if (o.isMesh) { o.material.userData.layer = 'prop'; o.frustumCulled = false; } }); root.userData.bones[bn].add(prop); }
    for (const dir of DIRS) {
      const [fx, fz] = FACE[dir];
      root.rotation.y = Math.atan2(fx, fz);
      for (let f = 0; f < A.frames; f++) {
        const t = f / A.frames;
        poseFrame(root, mixer, A, t);
        for (const layer of LAYERS) {
          setLayerVisibility(root, layer);
          renderer.render(scene, cam);
          const url = canvas.toDataURL('image/png');
          ((out[layer] ??= {})[anim] ??= {})[dir] ??= [];
          out[layer][anim][dir].push(url);
        }
      }
    }
    if (prop) prop.removeFromParent();
  }
  setLayerVisibility(root, 'all');
  return { cell: CELL, frames: Object.fromEntries(anims.map((a) => [a, ANIMS[a].frames])), loop: Object.fromEntries(anims.map((a) => [a, ANIMS[a].loop])), out };
}

/** Renders a person into one packed atlas per layer. Each frame is trimmed; the manifest keeps
 *  the trimmed rect and its offset inside the cell, so the game can stack layers exactly. */
export async function renderSheet(spec, opts = {}) {
  frameCamera();
  renderer.setSize(CELL.w, CELL.h);
  const root = await buildPerson(spec);
  holder.clear(); holder.add(root);
  const mixer = new THREE.AnimationMixer(root);
  const anims = opts.anims || ANIM_NAMES;
  const gl = renderer.domElement;
  const scratch = document.createElement('canvas'); scratch.width = CELL.w; scratch.height = CELL.h;
  const sx = scratch.getContext('2d', { willReadFrequently: true });
  const atlases = {}; // layer -> { canvas, ctx, x, y, rowH }
  const AW = 1024;
  const frames = {}; // anim -> dir -> [ {layer: [x,y,w,h,ox,oy]} ]
  function place(layer, w, h) {
    let A = atlases[layer];
    if (!A) { const c = document.createElement('canvas'); c.width = AW; c.height = 4096; A = atlases[layer] = { c, ctx: c.getContext('2d'), x: 0, y: 0, rowH: 0, maxY: 0 }; }
    if (A.x + w > AW) { A.x = 0; A.y += A.rowH + 1; A.rowH = 0; }
    if (A.y + h > A.c.height) { const n = document.createElement('canvas'); n.width = AW; n.height = A.c.height * 2; n.getContext('2d').drawImage(A.c, 0, 0); A.c = n; A.ctx = n.getContext('2d'); }
    const pos = [A.x, A.y]; A.x += w + 1; A.rowH = Math.max(A.rowH, h); A.maxY = Math.max(A.maxY, A.y + h);
    return pos;
  }
  for (const anim of anims) {
    const Aa = ANIMS[anim]; const clip = clips[Aa.clip];
    mixer.stopAllAction(); mixer.clipAction(clip).reset().play();
    let prop = null;
    if (Aa.prop) { const [bn, pos, rot] = PROP_BONE[Aa.prop]; const s = root.userData.headS; prop = PROPS[Aa.prop](); prop.scale.setScalar(s); prop.position.set(pos[0] * s, pos[1] * s, pos[2] * s); prop.rotation.set(...rot); prop.traverse((o) => { if (o.isMesh) { o.material.userData.layer = 'prop'; o.frustumCulled = false; } }); root.userData.bones[bn].add(prop); }
    frames[anim] = {};
    for (const dir of DIRS) {
      const [fx, fz] = FACE[dir]; root.rotation.y = Math.atan2(fx, fz);
      frames[anim][dir] = [];
      for (let f = 0; f < Aa.frames; f++) {
        const t = f / Aa.frames;
        poseFrame(root, mixer, Aa, t);
        const entry = {};
        for (const layer of LAYERS) {
          setLayerVisibility(root, layer);
          renderer.render(scene, cam);
          sx.clearRect(0, 0, CELL.w, CELL.h); sx.drawImage(gl, 0, 0);
          const d = sx.getImageData(0, 0, CELL.w, CELL.h).data;
          let x0 = CELL.w, y0 = CELL.h, x1 = -1, y1 = -1;
          for (let y = 0; y < CELL.h; y++) for (let x = 0; x < CELL.w; x++) if (d[(y * CELL.w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (x1 < 0) continue;
          const w = x1 - x0 + 1, h = y1 - y0 + 1;
          const [ax, ay] = place(layer, w, h);
          atlases[layer].ctx.drawImage(scratch, x0, y0, w, h, ax, ay, w, h);
          entry[layer] = [ax, ay, w, h, x0, y0];
        }
        frames[anim][dir].push(entry);
      }
    }
    if (prop) prop.removeFromParent();
  }
  setLayerVisibility(root, 'all');
  const images = {};
  for (const [layer, A] of Object.entries(atlases)) {
    const c = document.createElement('canvas'); c.width = AW; c.height = A.maxY + 1; c.getContext('2d').drawImage(A.c, 0, 0);
    images[layer] = c.toDataURL('image/webp', 0.92);
  }
  return { cell: CELL, fps: Object.fromEntries(anims.map((a) => [a, ANIMS[a].fps])), images, frames };
}

/** Layer colours for the colour-coded part map (flat, unlit) used as a guide for image generation. */
export const ID_COLORS = { skin: '#f2a37a', face: '#3a1f1a', hair: '#6a3fd6', hat: '#ffd23f', top: '#29b6f6', legs: '#2e7d32', shoes: '#e53935', prop: '#ff8f00' };
const BASE_TINT = { skin: '#9a6444', hair: '#2a2220', top: '#dcdcdc', legs: '#6a7080', shoes: '#33333a', hat: '#dcdcdc' };

/** One animation as a plain grid: rows = directions (s, se, e, ne, n), columns = frames.
 *  mode 'shaded' = neutral lit mannequin, 'idmap' = flat colour per layer. Returns a PNG data URL. */
export async function renderGrid(spec, anim, mode = 'shaded', zoom = 2, bg = null) {
  const C = { w: CELL.w * zoom, h: CELL.h * zoom, footX: CELL.footX * zoom, footY: CELL.footY * zoom };
  renderer.setSize(C.w, C.h); frameCamera(C, PX_PER_M * zoom);
  const root = await buildPerson(spec);
  holder.clear(); holder.add(root);
  const A = ANIMS[anim]; const clip = clips[A.clip];
  const mixer = new THREE.AnimationMixer(root); mixer.clipAction(clip).play();
  if (A.prop) { const [bn, pos, rot] = PROP_BONE[A.prop]; const s = root.userData.headS; const p = PROPS[A.prop](); p.scale.setScalar(s); p.position.set(pos[0] * s, pos[1] * s, pos[2] * s); p.rotation.set(...rot); p.traverse((o) => { if (o.isMesh) o.material.userData.layer = 'prop'; }); root.userData.bones[bn].add(p); }
  setLayerVisibility(root, 'all');
  root.traverse((o) => {
    if (!o.isMesh) return;
    const swap = (m) => {
      const L = m.userData.layer || 'top';
      if (mode === 'idmap') { const b = new THREE.MeshBasicMaterial({ color: ID_COLORS[L] }); b.userData = m.userData; b.visible = m.visible; return b; }
      const c = BASE_TINT[L]; if (c) m.color.multiply(new THREE.Color(c)); return m;
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
  const out = document.createElement('canvas'); out.width = C.w * A.frames; out.height = C.h * DIRS.length;
  const x = out.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, out.width, out.height); }
  DIRS.forEach((dir, r) => {
    const [fx, fz] = FACE[dir]; root.rotation.y = Math.atan2(fx, fz);
    for (let f = 0; f < A.frames; f++) {
      poseFrame(root, mixer, A, f / A.frames);
      renderer.render(scene, cam);
      x.drawImage(renderer.domElement, f * C.w, r * C.h);
    }
  });
  renderer.setSize(CELL.w, CELL.h);
  return { url: out.toDataURL('image/png'), cell: C, frames: A.frames, dirs: DIRS, fps: A.fps };
}

/** Quick full-colour preview of one pose (all layers, real tints) for checking proportions. */
export async function preview(spec, anim = 'idle', dir = 's', t = 0, tint = {}, zoom = 1) {
  const C = { w: CELL.w * zoom, h: CELL.h * zoom, footX: CELL.footX * zoom, footY: CELL.footY * zoom };
  renderer.setSize(C.w, C.h); frameCamera(C, PX_PER_M * zoom);
  const root = await buildPerson(spec);
  holder.clear(); holder.add(root);
  const mixer = new THREE.AnimationMixer(root);
  const A = ANIMS[anim]; const clip = clips[A.clip];
  mixer.clipAction(clip).play();
  const [fx, fz] = FACE[dir]; root.rotation.y = Math.atan2(fx, fz);
  if (A.prop) { const [bn, pos, rot] = PROP_BONE[A.prop]; const s = root.userData.headS; const p = PROPS[A.prop](); p.scale.setScalar(s); p.position.set(pos[0] * s, pos[1] * s, pos[2] * s); p.rotation.set(...rot); root.userData.bones[bn].add(p); }
  poseFrame(root, mixer, spec.pose ? { ...A, pose: spec.pose } : A, t);
  setLayerVisibility(root, 'all');
  root.traverse((o) => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { const c = tint[m.userData.layer]; if (c) m.color.multiply(new THREE.Color(c)); }); });
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  renderer.setSize(CELL.w, CELL.h);
  return url;
}

export { renderer, cam, frameCamera, load, THREE };

/** Debug: render the library's own mannequin playing a clip (for comparing with the retarget). */
export async function previewSource(name, dir = 'e', t = 0.3, zoom = 2) {
  const { loadUAL: L } = await import('./ual.js');
  const src = await L(load);
  const C = { w: CELL.w * zoom, h: CELL.h * zoom, footX: CELL.footX * zoom, footY: CELL.footY * zoom };
  renderer.setSize(C.w, C.h); frameCamera(C, PX_PER_M * zoom);
  holder.clear();
  const g = new THREE.Group(); g.add(src.scene); holder.add(g);
  const m = src.mixer; m.stopAllAction(); const c = src.clips[name]; m.clipAction(c).play(); m.setTime(t * c.duration); src.clip = null;
  g.quaternion.copy(src.yaw);
  const bb = new THREE.Box3().setFromObject(g, true); const k = 2.0 / (bb.max.y - bb.min.y); g.scale.setScalar(k);
  const [fx, fz] = FACE[dir]; const outer = new THREE.Group(); holder.clear(); outer.add(g); holder.add(outer); outer.rotation.y = Math.atan2(fx, fz);
  outer.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(outer, true); outer.position.y = -b2.min.y;
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png'); renderer.setSize(CELL.w, CELL.h); g.remove(src.scene); return url;
}
