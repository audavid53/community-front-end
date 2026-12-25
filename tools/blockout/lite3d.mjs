// Makes the baked person light enough for cheap phones.
// Usage (after bake3d.mjs): node tools/blockout/lite3d.mjs [skin triangles]
import fs from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
await MeshoptSimplifier.ready;
const TARGET = +(process.argv[2] ?? 900), dir = 'public/assets/g3/';
const a = JSON.parse(fs.readFileSync(dir + 'person_a.json')); const skip = new Set(['hair', 'face'].map((s) => a.slots.indexOf(s)));
// weld corners that share a place and a colour, so the surface can be simplified as one piece
const key = new Map(), remap = [], pos = [], slot = [], sk = [], wt = [];
for (let i = 0; i < a.slot.length; i++) {
  const p = a.pos.slice(i * 3, i * 3 + 3), k = p.map((v) => v.toFixed(3)).join() + '|' + a.slot[i]; let j = key.get(k);
  if (j === undefined) { j = slot.length; key.set(k, j); pos.push(...p); slot.push(a.slot[i]); sk.push(...a.sk.slice(i * 4, i * 4 + 4)); wt.push(...a.wt.slice(i * 4, i * 4 + 4)); }
  remap[i] = j;
}
const idx = []; for (let i = 0; i < a.idx.length; i += 3) { if (skip.has(a.slot[a.idx[i]])) continue; const t = [0, 1, 2].map((k) => remap[a.idx[i + k]]); if (new Set(t).size === 3) idx.push(...t); }
// most of the detail is in the fingers, which nobody sees at this size: thin out the skin and leave the clothes alone
const S = a.slots.indexOf('skin'), skin = [], out = []; for (let i = 0; i < idx.length; i += 3) (slot[idx[i]] === S ? skin : out).push(idx[i], idx[i + 1], idx[i + 2]);
const [thin, err] = MeshoptSimplifier.simplify(new Uint32Array(skin), new Float32Array(pos), 3, Math.min(skin.length, TARGET * 3), 0.05, ['LockBorder']); out.push(...thin);
// smooth normals from the light surface, joined across colours so there are no seams
const nor = new Map(), pk = (i) => pos.slice(i * 3, i * 3 + 3).map((v) => v.toFixed(3)).join();
for (let i = 0; i < out.length; i += 3) {
  const [A, B, C] = [out[i], out[i + 1], out[i + 2]].map((q) => pos.slice(q * 3, q * 3 + 3)); const u = B.map((v, k) => v - A[k]), w = C.map((v, k) => v - A[k]); const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  for (const q of [out[i], out[i + 1], out[i + 2]]) { const k = pk(q), s = nor.get(k) ?? [0, 0, 0]; nor.set(k, s.map((v, j) => v + n[j])); }
}
const use = [...new Set(out)], at = new Map(use.map((v, i) => [v, i])); const r = (v, d) => +v.toFixed(d);
a.pos = use.flatMap((i) => pos.slice(i * 3, i * 3 + 3).map((v) => r(v, 4))); a.nor = use.flatMap((i) => { const n = nor.get(pk(i)), l = Math.hypot(...n) || 1; return n.map((v) => r(v / l, 3)); });
a.slot = use.map((i) => slot[i]); a.sk = use.flatMap((i) => sk.slice(i * 4, i * 4 + 4)); a.wt = use.flatMap((i) => wt.slice(i * 4, i * 4 + 4).map((v) => r(v, 3))); a.idx = [...out].map((i) => at.get(i));
const b = JSON.parse(fs.readFileSync(dir + 'person_b.json')); for (const d of [a, b]) for (const c of Object.values(d.clips)) for (const t of Object.values(c.tr)) { if (t.q) t.q = t.q.map((v) => r(v, 3)); if (t.p) t.p = t.p.map((v) => r(v, 3)); }
fs.writeFileSync(dir + 'person_a.json', JSON.stringify(a)); fs.writeFileSync(dir + 'person_b.json', JSON.stringify(b));
console.log({ before: idx.length / 3, after: out.length / 3, verts: use.length, err, kb: [a, b].map((x) => (JSON.stringify(x).length / 1024) | 0) });
