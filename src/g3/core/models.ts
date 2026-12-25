import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const NAMES = ['tree_oak', 'tree_fat', 'tree_palm', 'bush_large', 'flower_red', 'suv', 'sedan', 'taxi', 'van', 'truck', 'crate', 'barrel', 'building_a', 'building_c', 'building_e', 'building_g', 'skyscraper_a', 'skyscraper_c'] as const;
export type ModelName = (typeof NAMES)[number];
const cache = new Map<ModelName, { o: THREE.Object3D; size: THREE.Vector3; min: THREE.Vector3; mid: THREE.Vector3 }>();

export async function loadModels() {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(NAMES.map(async n => {
    const g = await l.loadAsync(`/assets/g3/m/${n}.glb`); g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = true;
      const old = m.material as THREE.MeshStandardMaterial, mat = new THREE.MeshLambertMaterial({ color: old.color, map: old.map, name: old.name, vertexColors: old.vertexColors, side: old.side, transparent: old.transparent, opacity: old.opacity, emissive: old.emissive, emissiveMap: old.emissiveMap }); m.material = mat;
      if (/leafs|grass/.test(mat.name)) mat.color.set('#5aa958'); if (/wood/.test(mat.name)) mat.color.set('#8a5a35');
    });
    const b = new THREE.Box3().setFromObject(g.scene);
    cache.set(n, { o: g.scene, size: b.getSize(new THREE.Vector3()), min: b.min.clone(), mid: b.getCenter(new THREE.Vector3()) });
  }));
}
/** A copy of a model, standing on y = 0 and centred, scaled so its given side is `size` metres. */
export function model(name: ModelName, size: number, by: 'x' | 'y' | 'z' = 'y') {
  const c = cache.get(name)!; const g = new THREE.Group(); const o = c.o.clone(true); const s = size / c.size[by];
  o.position.set(-c.mid.x * s, -c.min.y * s, -c.mid.z * s); o.scale.multiplyScalar(s); g.add(o);
  g.userData.size = c.size.clone().multiplyScalar(s);
  return g;
}
