// Dev-only bake page: renders a map's ground layer and every standing prop as its own
// sprite, using the shared isometric projection, and posts them to art-work/bake/.
// Usage: /bake.html?map=arena  or  /bake.html?map=training
import * as THREE from 'three';
import { SKILLS } from '../../shared/game';
import { isGroundProp, project, propKey, PX } from '../../shared/iso';
import { ARENA, trainingRoom, type MapDef, type Prop } from '../../shared/map';
import { loadProp } from '../world3d/assets';
import { buildProcedural, IsoScene } from '../world3d/IsoScene';

const FURNITURE_SCALE = 1.45; // must match IsoScene
const log = (s: string) => ((document.getElementById('log') as HTMLElement).textContent += s + '\n');

async function post(name: string, body: Blob | string, type = 'image/png') {
  const res = await fetch(`/dev/bake/${name}`, { method: 'POST', headers: { 'content-type': type }, body });
  if (!res.ok) log(`${name}: ${res.status}`);
}
const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));

/** An orthographic camera looking along (-1,-1,-1) whose frustum covers the given screen box. */
function isoCamera(minSx: number, maxSx: number, minSy: number, maxSy: number) {
  const cam = new THREE.OrthographicCamera(minSx / PX, maxSx / PX, -minSy / PX, -maxSy / PX, -200, 200);
  cam.position.set(1, 1, 1);
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
  return cam;
}

async function bakeGround(def: MapDef) {
  const host = document.getElementById('host')!;
  const scene = new IsoScene(host, def, { groundOnly: true });
  scene.labels.domElement.style.display = 'none';
  while (scene.loading > 0) await new Promise((r) => setTimeout(r, 200));
  // screen bounds of the island including its earth sides and tall walls
  const pad = 2;
  let minSx = Infinity, maxSx = -Infinity, minSy = Infinity, maxSy = -Infinity;
  for (const [x, y] of [[-pad, -pad], [def.w + pad, -pad], [-pad, def.h + pad], [def.w + pad, def.h + pad]])
    for (const h of [-2.2, 2.2]) {
      const p = project(x, y, h);
      minSx = Math.min(minSx, p.sx); maxSx = Math.max(maxSx, p.sx);
      minSy = Math.min(minSy, p.sy); maxSy = Math.max(maxSy, p.sy);
    }
  const width = Math.ceil(maxSx - minSx);
  const height = Math.ceil(maxSy - minSy);
  // shadows across the whole map
  const sun = (scene as unknown as { sun: THREE.DirectionalLight }).sun;
  sun.position.set(def.w / 2 + 12, 22, def.h / 2 + 6);
  sun.target.position.set(def.w / 2, 0, def.h / 2);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 120 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.map?.dispose();
  (sun.shadow as unknown as { map: null }).map = null;
  scene.renderer.setPixelRatio(1);
  scene.renderer.setSize(width, height);
  scene.renderer.render(scene.scene, isoCamera(minSx, maxSx, minSy, maxSy));
  await post(`${def.id}-ground`, await canvasBlob(scene.renderer.domElement));
  scene.dispose();
  log(`${def.id} ground ${width}×${height}`);
  return { width, height, origin: { x: Math.round(-minSx), y: Math.round(-minSy) } };
}

async function bakeSprite(p: Prop, renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#b8b0d8', 2.1));
  const sun = new THREE.DirectionalLight('#fff6e8', 1.7);
  sun.position.set(12, 22, 6);
  scene.add(sun);
  let obj: THREE.Object3D;
  if (p.m.startsWith('p:')) {
    // procedural pieces are built in map space: move the footprint centre to the origin
    obj = buildProcedural(p);
    obj.position.x -= p.x + (p.w ?? 1) / 2;
    obj.position.z -= p.y + (p.h ?? 1) / 2;
  } else {
    obj = (await loadProp(p.m)).clone();
    // same placement rules as IsoScene.place, around the footprint centre at the origin
    const base = p.m.startsWith('f:') ? FURNITURE_SCALE : 1;
    obj.scale.setScalar(base * (p.s ?? 1));
    obj.rotation.y = -(p.r ?? 0) * (Math.PI / 2);
    obj.position.y = (p.e ?? 0) * base;
  }
  scene.add(obj);
  const box = new THREE.Box3().setFromObject(obj);
  let minSx = Infinity, maxSx = -Infinity, minSy = Infinity, maxSy = -Infinity;
  for (const x of [box.min.x, box.max.x])
    for (const z of [box.min.z, box.max.z])
      for (const y of [Math.min(0, box.min.y), box.max.y]) {
        const s = project(x, z, y);
        minSx = Math.min(minSx, s.sx); maxSx = Math.max(maxSx, s.sx);
        minSy = Math.min(minSy, s.sy); maxSy = Math.max(maxSy, s.sy);
      }
  const m = 4;
  minSx -= m; maxSx += m; minSy -= m; maxSy += m;
  const w = Math.ceil(maxSx - minSx);
  const h = Math.ceil(maxSy - minSy);
  renderer.setSize(w * 2, h * 2); // 2× for crisp zooming
  renderer.render(scene, isoCamera(minSx, maxSx, minSy, maxSy));
  const key = propKey(p);
  await post(`sprite-${key}`, await canvasBlob(renderer.domElement));
  // anchor: the footprint centre on the ground, in sprite pixels (2×)
  return { key, w: w * 2, h: h * 2, ax: Math.round(-minSx * 2), ay: Math.round(-minSy * 2) };
}

(async () => {
  const which = new URLSearchParams(location.search).get('map') ?? 'arena';
  const def = which === 'training' ? trainingRoom('Team', SKILLS) : ARENA;
  log(`baking ${def.id}…`);
  const ground = await bakeGround(def);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(1);
  const sprites: Record<string, unknown> = {};
  for (const p of def.props) {
    if (isGroundProp(p)) continue;
    const key = propKey(p);
    if (sprites[key]) continue;
    sprites[key] = await bakeSprite(p, renderer);
  }
  renderer.dispose();
  await post(`${def.id}-meta.json`, JSON.stringify({ map: def.id, px: PX, ...ground, sprites }), 'application/json');
  log(`done: ${Object.keys(sprites).length} sprites`);
})();
