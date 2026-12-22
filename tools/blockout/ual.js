// Retargets clips from Quaternius' Universal Animation Library (CC0, UE-style mannequin rig)
// onto the base body (Quaternius modular rig). Works in "character space" (relative to each
// model's root), so the two rigs only need the same facing, not the same bone axes:
//   1. rest directions: each target bone is first swung so it points the way the source bone
//      points in the source's rest pose (fixes A-pose vs T-pose differences);
//   2. per frame: the source bone's rotation away from its rest is applied on top of that.
// The pelvis translation is copied too (scaled by hip height), which is what makes sitting work.
import * as THREE from 'three';

// target bone -> [source bone, target child used for direction, source child used for direction]
const MAP = {
  // The base rig hangs the legs off Body (not Hips) and keeps the feet under Root (IK), so the
  // pelvis drives Body, and the feet are re-attached to the shin ends every frame.
  Body: ['pelvis', null, null],
  Hips: ['pelvis', 'Abdomen', 'spine_01'],
  Abdomen: ['spine_01', 'Torso', 'spine_02'],
  Torso: ['spine_02', 'Chest', 'spine_03'],
  Chest: ['spine_03', 'Neck', 'neck_01'],
  Neck: ['neck_01', 'Head', 'Head'],
  Head: ['Head', null, null],
  ShoulderL: ['clavicle_l', 'UpperArmL', 'upperarm_l'],
  UpperArmL: ['upperarm_l', 'LowerArmL', 'lowerarm_l'],
  LowerArmL: ['lowerarm_l', 'WristL', 'hand_l'],
  WristL: ['hand_l', 'Middle1L', 'middle_01_l'],
  ShoulderR: ['clavicle_r', 'UpperArmR', 'upperarm_r'],
  UpperArmR: ['upperarm_r', 'LowerArmR', 'lowerarm_r'],
  LowerArmR: ['lowerarm_r', 'WristR', 'hand_r'],
  WristR: ['hand_r', 'Middle1R', 'middle_01_r'],
  UpperLegL: ['thigh_l', 'LowerLegL', 'calf_l'],
  LowerLegL: ['calf_l', 'FootL', 'foot_l'],
  FootL: ['foot_l', null, 'ball_l'],
  UpperLegR: ['thigh_r', 'LowerLegR', 'calf_r'],
  LowerLegR: ['calf_r', 'FootR', 'foot_r'],
  FootR: ['foot_r', null, 'ball_r'],
};
const ORDER = Object.keys(MAP); // parents before children

let src = null; // { scene, bones, mixer, clips, restQ, restDir, hipRest, hipH }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _p = new THREE.Vector3(), _p2 = new THREE.Vector3();

function charQ(bone, rootInv, out) { bone.getWorldQuaternion(out); return out.premultiply(rootInv); }
function charP(bone, rootMatInv, out) { bone.getWorldPosition(out); return out.applyMatrix4(rootMatInv); }

/** Load both library files once (UAL1 + UAL2 share one rig). */
export async function loadUAL(load) {
  if (src) return src;
  const a = await load('ual/UAL1_Standard.glb');
  const b = await load('ual/UAL2_Standard.glb');
  const scene = a.scene;
  const bones = {}; scene.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const clips = {}; for (const c of [...a.animations, ...b.animations]) clips[c.name] = c;
  const mixer = new THREE.AnimationMixer(scene);
  scene.updateMatrixWorld(true);
  const rootQInv = scene.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rootMInv = scene.matrixWorld.clone().invert();
  // facing: toes point forward; make "character space" face +Z like the base body
  const foot = charP(bones.foot_l, rootMInv, new THREE.Vector3()), ball = charP(bones.ball_l, rootMInv, new THREE.Vector3());
  const fwd = ball.sub(foot); fwd.y = 0; fwd.normalize();
  const yaw = new THREE.Quaternion().setFromUnitVectors(fwd, new THREE.Vector3(0, 0, 1));
  const restQ = {}, restDir = {};
  for (const [, [s, , sc]] of Object.entries(MAP)) {
    restQ[s] = yaw.clone().multiply(charQ(bones[s], rootQInv, new THREE.Quaternion()));
    if (sc) restDir[s] = charP(bones[sc], rootMInv, new THREE.Vector3()).sub(charP(bones[s], rootMInv, new THREE.Vector3())).applyQuaternion(yaw).normalize();
  }
  const hipRest = charP(bones.pelvis, rootMInv, new THREE.Vector3()).applyQuaternion(yaw);
  const footY = Math.min(charP(bones.foot_l, rootMInv, _p).y, charP(bones.foot_r, rootMInv, _p2).y);
  src = { scene, bones, mixer, clips, restQ, restDir, yaw, hipRest, hipH: hipRest.y - footY, action: null, clip: null };
  return src;
}

export const hasUAL = (name) => !!src?.clips[name];
export const ualDuration = (name) => src?.clips[name]?.duration ?? 1;

/** Prepare a target body once: rest rotations and aligned rest per mapped bone. */
function prepTarget(root) {
  if (root.userData.ual) return root.userData.ual;
  const bones = root.userData.bones;
  const saved = Object.fromEntries(Object.keys(bones).map((n) => [n, [bones[n].quaternion.clone(), bones[n].position.clone()]]));
  for (const [n, [q, p]] of Object.entries(root.userData.restPose)) { bones[n].quaternion.copy(q); bones[n].position.copy(p); }
  const rotY = root.rotation.y; root.rotation.y = 0; root.updateMatrixWorld(true);
  const rootQInv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rootMInv = root.matrixWorld.clone().invert();
  const aligned = {};
  for (const n of ORDER) {
    const [s, tc] = MAP[n]; const b = bones[n]; if (!b) continue;
    const r = charQ(b, rootQInv, new THREE.Quaternion());
    let al = new THREE.Quaternion();
    if (tc && bones[tc] && src.restDir[s]) {
      const d = charP(bones[tc], rootMInv, new THREE.Vector3()).sub(charP(b, rootMInv, new THREE.Vector3())).normalize();
      al = new THREE.Quaternion().setFromUnitVectors(d, src.restDir[s]);
    }
    if ((n === 'FootL' || n === 'FootR') && src.restDir[s]) {
      // base feet rest flat and forward; turn that onto the source's rest foot direction
      const flat = src.restDir[s].clone(); flat.y = 0; flat.normalize();
      al = new THREE.Quaternion().setFromUnitVectors(flat, src.restDir[s]);
    }
    aligned[n] = al.multiply(r); // target bone posed like the source rest
  }
  // where each foot sits in its shin's frame (the feet are not children of the shins)
  const footOff = {}, footRest = {};
  for (const [f, shin] of [['FootL', 'LowerLegL'], ['FootR', 'LowerLegR']]) {
    footOff[f] = bones[f].getWorldPosition(new THREE.Vector3()).applyMatrix4(bones[shin].matrixWorld.clone().invert());
    footRest[f] = charQ(bones[f], rootQInv, new THREE.Quaternion());
  }
  const bodyRest = charP(bones.Body, rootMInv, new THREE.Vector3());
  const hip = charP(bones.Hips, rootMInv, new THREE.Vector3());
  const feet = Math.min(charP(bones.FootL, rootMInv, _p).y, charP(bones.FootR, rootMInv, _p2).y);
  root.rotation.y = rotY;
  for (const [n, [q, p]] of Object.entries(saved)) { bones[n].quaternion.copy(q); bones[n].position.copy(p); }
  root.updateMatrixWorld(true);
  return (root.userData.ual = { aligned, hipRest: hip, hipH: hip.y - feet, footOff, footRest, bodyRest });
}

/** Pose `root` with library clip `name` at normalised time t (0..1). */
const UPPER = new Set(['Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'ShoulderL', 'UpperArmL', 'LowerArmL', 'WristL', 'ShoulderR', 'UpperArmR', 'LowerArmR', 'WristR']);

/** Sample a library clip at normalised time t: source bone rotations (character space, from rest)
 *  and the pelvis offset from rest. */
function sample(name, t) {
  const clip = src.clips[name]; if (!clip) throw new Error('UAL clip not found: ' + name);
  if (src.clip !== clip) { src.mixer.stopAllAction(); src.action = src.mixer.clipAction(clip); src.action.play(); src.clip = clip; }
  src.mixer.setTime(t * clip.duration);
  src.scene.updateMatrixWorld(true);
  const sQInv = src.scene.getWorldQuaternion(new THREE.Quaternion()).invert();
  const sMInv = src.scene.matrixWorld.clone().invert();
  const delta = {};
  for (const n of ORDER) {
    const s = MAP[n][0];
    const cur = src.yaw.clone().multiply(charQ(src.bones[s], sQInv, new THREE.Quaternion()));
    delta[n] = cur.multiply(_q2.copy(src.restQ[s]).invert());
  }
  const hip = charP(src.bones.pelvis, sMInv, new THREE.Vector3()).applyQuaternion(src.yaw).sub(src.hipRest);
  return { delta, hip };
}

/** Pose `root` with library clip `name` at normalised time t (0..1).
 *  `upper`: optional second clip for the spine, arms and head (e.g. hold a box while idling). */
export function applyUAL(root, name, t, upper = null, upperT = t) {
  const A = sample(name, t);
  const U = upper ? sample(upper, upperT) : null;
  const T = prepTarget(root);
  const bones = root.userData.bones;
  root.updateMatrixWorld(true);
  const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
  // pelvis translation, scaled by hip height, applied to Body (which carries hips and legs)
  const off = A.hip.clone().multiplyScalar(T.hipH / src.hipH);
  const want = T.bodyRest.clone().add(off).applyMatrix4(root.matrixWorld);
  const hp = bones.Body.parent; hp.updateMatrixWorld(true);
  bones.Body.position.copy(want.applyMatrix4(_m.copy(hp.matrixWorld).invert()));
  for (const n of ORDER) {
    const b = bones[n]; if (!b) continue;
    if (n === 'FootL' || n === 'FootR') {
      // feet stay at the shin ends, flat and pointing forward
      const shin = bones[n === 'FootL' ? 'LowerLegL' : 'LowerLegR']; shin.updateMatrixWorld(true);
      const w = T.footOff[n].clone().applyMatrix4(shin.matrixWorld);
      b.parent.updateMatrixWorld(true);
      b.position.copy(w.applyMatrix4(_m.copy(b.parent.matrixWorld).invert()));
      const wq = rootQ.clone().multiply(T.footRest[n]);
      b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
      b.updateMatrixWorld(true);
      continue;
    }
    let d = A.delta[n];
    if (U && UPPER.has(n)) {
      // upper clip's pose relative to its own pelvis, carried by this clip's pelvis
      const pA = A.delta.Hips, pU = U.delta.Hips;
      d = pA.clone().multiply(pU.clone().invert()).multiply(U.delta[n]);
    }
    const world = rootQ.clone().multiply(d.clone().multiply(T.aligned[n]));
    b.parent.updateMatrixWorld(true);
    const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
    b.quaternion.copy(pq.invert().multiply(world));
    b.updateMatrixWorld(true);
  }
}
