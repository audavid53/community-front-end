// Loads Kenney CC0 models (furniture kit, nature kit, mini characters) and
// prepares them for the tile grid. Swap in other art by changing these loaders.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
/** Kenney mini character + skin tone (only used by the dev bake page now). */
export interface KenneyLook {
  model: string;
  skin: string;
}
type AvatarLook = KenneyLook;

const BASE = '/assets/kenney/';
const loader = new GLTFLoader();

// ---------- props ----------

const propCache = new Map<string, Promise<THREE.Object3D>>();

function propUrl(id: string) {
  const [kit, name] = id.split(':');
  return `${BASE}${kit === 'f' ? 'furniture' : 'nature'}/${name}.glb`;
}

/** A template for a prop: footprint centred on the origin, resting on y = 0. Clone before use. */
export function loadProp(id: string): Promise<THREE.Object3D> {
  let p = propCache.get(id);
  if (!p) {
    p = loader
      .loadAsync(propUrl(id))
      .then((gltf) => {
        const root = gltf.scene;
        root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
        const box = new THREE.Box3().setFromObject(root);
        root.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        const wrap = new THREE.Group();
        wrap.add(root);
        wrap.userData.size = box.getSize(new THREE.Vector3());
        return wrap as THREE.Object3D;
      })
      .catch(() => {
        // missing model: a small neutral block so the layout still reads
        const g = new THREE.Group();
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), new THREE.MeshStandardMaterial({ color: '#C9C6D8' }));
        mesh.position.y = 0.15;
        g.add(mesh);
        g.userData.size = new THREE.Vector3(0.5, 0.3, 0.5);
        return g as THREE.Object3D;
      });
    propCache.set(id, p);
  }
  return p;
}

// ---------- characters ----------

interface CharTemplate {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

const charCache = new Map<string, Promise<CharTemplate>>();

function loadCharacter(model: string): Promise<CharTemplate> {
  let p = charCache.get(model);
  if (!p) {
    p = loader.loadAsync(`${BASE}characters/character-${model}.glb`).then((gltf) => ({ scene: gltf.scene, clips: gltf.animations }));
    charCache.set(model, p);
  }
  return p;
}

// Which 32px palette column holds each character's skin (found from UVs shared by head and hands).
const SKIN_COLUMN: Record<string, number | null> = {
  'female-a': 13,
  'female-b': 15,
  'female-c': 11,
  'female-d': 15,
  'female-e': 1,
  'female-f': 15,
  'male-a': 13,
  'male-b': 15,
  'male-c': 15,
  'male-d': 15,
  'male-e': null,
  'male-f': 11,
};

let paletteImg: Promise<HTMLImageElement> | null = null;
function palette() {
  paletteImg ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `${BASE}characters/Textures/colormap.png`;
  });
  return paletteImg;
}

const texCache = new Map<string, Promise<THREE.Texture>>();

/** The shared palette with this character's skin cells repainted, keeping the original shading. */
function skinTexture(look: AvatarLook): Promise<THREE.Texture> {
  const key = look.model + look.skin;
  let p = texCache.get(key);
  if (!p) {
    p = palette().then((img) => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const col = SKIN_COLUMN[look.model];
      if (col != null) {
        const x0 = (col - 1) * 32;
        const data = ctx.getImageData(x0, 384, 64, 128);
        const d = data.data;
        // average brightness of the cells so we can keep their gradient
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        const avg = sum / (d.length / 4);
        // the canvas is sRGB, so use the hex channels as-is (THREE.Color would linearise them)
        const hex = parseInt(look.skin.slice(1), 16);
        const tone = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
        for (let i = 0; i < d.length; i += 4) {
          const lum = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
          const k = Math.min(1.25, Math.max(0.8, lum / avg));
          d[i] = Math.min(255, tone[0] * k);
          d[i + 1] = Math.min(255, tone[1] * k);
          d[i + 2] = Math.min(255, tone[2] * k);
        }
        ctx.putImageData(data, x0, 384);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      return tex;
    });
    texCache.set(key, p);
  }
  return p;
}

export interface CharacterInstance {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
}

export async function createCharacter(look: AvatarLook): Promise<CharacterInstance> {
  const [tpl, tex] = await Promise.all([loadCharacter(look.model), skinTexture(look)]);
  const root = SkeletonUtils.clone(tpl.scene);
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.frustumCulled = false;
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      mat.map = tex;
      m.material = mat;
    }
  });
  const mixer = new THREE.AnimationMixer(root);
  const actions: Record<string, THREE.AnimationAction> = {};
  for (const clip of tpl.clips) actions[clip.name] = mixer.clipAction(clip);
  return { root, mixer, actions };
}

// ---------- portraits for the UI ----------

let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;
const portraitCache = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();

function getStudio() {
  if (!studio) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#b9b0d9', 2.2));
    const key = new THREE.DirectionalLight('#ffffff', 1.6);
    key.position.set(2, 3, 4);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    studio = { renderer, scene, camera };
  }
  return studio;
}

/** A transparent PNG data URL of the avatar: 'head' for badges, 'full' for previews. */
export function portrait(look: AvatarLook, kind: 'head' | 'full' = 'head', size = 128): Promise<string> {
  const key = `${look.model}|${look.skin}|${kind}|${size}`;
  let p = portraitCache.get(key);
  if (!p) {
    // portraits share one offscreen renderer, so render them one at a time
    p = queue.then(async () => {
      const s = getStudio();
      const ch = await createCharacter(look);
      const idle = ch.actions['idle'] ?? ch.actions['static'];
      idle?.play();
      ch.mixer.update(0.01);
      ch.root.rotation.y = -0.45;
      s.scene.add(ch.root);
      s.renderer.setSize(size, size, false);
      if (kind === 'head') {
        s.camera.position.set(0.55, 0.62, 1.35);
        s.camera.lookAt(0, 0.47, 0);
        s.camera.fov = 18;
      } else {
        s.camera.position.set(0.9, 0.75, 2.2);
        s.camera.lookAt(0, 0.33, 0);
        s.camera.fov = 22;
      }
      s.camera.updateProjectionMatrix();
      s.renderer.render(s.scene, s.camera);
      const url = s.renderer.domElement.toDataURL('image/png');
      s.scene.remove(ch.root);
      return url;
    });
    queue = p.catch(() => undefined);
    portraitCache.set(key, p);
  }
  return p;
}
