// Isometric 3D scene: a floating island campus built from a MapDef.
import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { isGroundProp } from '../../shared/iso';
import { doorTiles, type Floor, type MapDef, type Prop, type Zone } from '../../shared/map';
import type { Status } from '../../shared/types';
import { createCharacter, loadProp, type CharacterInstance, type KenneyLook as AvatarLook } from './assets';

const FLOOR_STYLE: Record<Floor, { base: string; line: string; pattern: 'tiles' | 'planks' | 'plain' | 'checker' }> = {
  grass: { base: '#8FCB6A', line: '#84C062', pattern: 'plain' },
  path: { base: '#E8E1D2', line: '#D8CFBC', pattern: 'tiles' },
  plaza: { base: '#ECE8F6', line: '#DCD5EE', pattern: 'checker' },
  wood: { base: '#E4C9A2', line: '#D3B58A', pattern: 'planks' },
  carpet: { base: '#E6E0F7', line: '#DAD2F2', pattern: 'plain' },
  tile: { base: '#F1F0F6', line: '#E2E0EC', pattern: 'tiles' },
  office: { base: '#EADBC4', line: '#DCCAAE', pattern: 'planks' },
  water: { base: '#7CC8EC', line: '#6CBBE2', pattern: 'plain' },
  mat: { base: '#F1EDFF', line: '#E3DCFF', pattern: 'tiles' },
};

const STATUS_COLOR: Record<Status, string> = { available: '#22C55E', busy: '#EF4444', break: '#F2A51A', away: '#9CA3AF' };

export const NEAR_RADIUS = 2.6;
const FURNITURE_SCALE = 1.45;

function floorTexture(floor: Floor, tint?: string): THREE.Texture {
  const s = FLOOR_STYLE[floor];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = s.base;
  ctx.fillRect(0, 0, 64, 64);
  if (tint) {
    ctx.fillStyle = tint;
    ctx.globalAlpha = 0.1;
    ctx.fillRect(0, 0, 64, 64);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = s.line;
  ctx.lineWidth = 2;
  if (s.pattern === 'tiles') ctx.strokeRect(1, 1, 62, 62);
  if (s.pattern === 'planks') {
    for (const y of [16, 32, 48, 64]) {
      ctx.beginPath();
      ctx.moveTo(0, y - 1);
      ctx.lineTo(64, y - 1);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(24, 16);
    ctx.moveTo(48, 32);
    ctx.lineTo(48, 48);
    ctx.stroke();
  }
  if (s.pattern === 'checker') {
    ctx.fillStyle = s.line;
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillRect(32, 32, 32, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function textTexture(text: string, bg: string, fg = '#ffffff', w = 512, h = 96): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.font = `800 ${Math.round(h * 0.5)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 2, w - 24);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

interface AvatarObj {
  group: THREE.Group;
  char?: CharacterInstance;
  lookKey: string;
  anim: string;
  label: CSS2DObject;
  chip: HTMLDivElement;
  bubble: HTMLDivElement;
  facing: number;
  emoteAt: number;
}

export interface AvatarInfo {
  look: AvatarLook;
  name: string;
  status: Status;
  me?: boolean;
  near?: boolean;
  emote?: string | null;
  emoteAt?: number;
}

export class IsoScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly labels: CSS2DRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.OrthographicCamera;
  private sun: THREE.DirectionalLight;
  private avatars = new Map<string, AvatarObj>();
  private ring: THREE.Group;
  private goal: THREE.Mesh;
  private target = new THREE.Vector3();
  private width = 1;
  private height = 1;
  zoom = 1.6;
  following = true;
  loading = 0;
  private disposed = false;
  private onProgress?: (pending: number) => void;
  private groundOnly = false;

  constructor(
    private container: HTMLElement,
    private def: MapDef,
    opts: { onProgress?: (pending: number) => void; groundOnly?: boolean } = {},
  ) {
    this.onProgress = opts.onProgress;
    // the art bake renders standing props as separate sprites
    this.groundOnly = !!opts.groundOnly;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';

    this.labels = new CSS2DRenderer();
    this.labels.domElement.style.position = 'absolute';
    this.labels.domElement.style.inset = '0';
    this.labels.domElement.style.pointerEvents = 'none';
    container.appendChild(this.labels.domElement);

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b8b0d8', 2.1));
    this.sun = new THREE.DirectionalLight('#fff6e8', 1.7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -22;
    sc.right = 22;
    sc.top = 22;
    sc.bottom = -22;
    sc.near = 0.5;
    sc.far = 80;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);

    // proximity ring around the local player
    this.ring = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(NEAR_RADIUS, 64), new THREE.MeshBasicMaterial({ color: '#5C6AD6', transparent: true, opacity: 0.08, depthWrite: false }));
    const edge = new THREE.Mesh(new THREE.RingGeometry(NEAR_RADIUS - 0.04, NEAR_RADIUS, 96), new THREE.MeshBasicMaterial({ color: '#5C6AD6', transparent: true, opacity: 0.45, depthWrite: false }));
    disc.rotation.x = edge.rotation.x = -Math.PI / 2;
    this.ring.add(disc, edge);
    this.ring.position.y = 0.03;
    this.ring.visible = false;
    this.scene.add(this.ring);

    this.goal = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.26, 32), new THREE.MeshBasicMaterial({ color: '#5C6AD6', depthWrite: false, transparent: true }));
    this.goal.rotation.x = -Math.PI / 2;
    this.goal.visible = false;
    this.scene.add(this.goal);

    this.buildWorld();
    this.target.set(def.spawn.x, 0, def.spawn.y);
  }

  // ---------- world ----------

  private buildWorld() {
    const { def } = this;
    const outdoor = def.base === 'grass';

    // island body: grass top, layered earth below
    const pad = outdoor ? 1.5 : 0.6;
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(def.w + pad * 2, 0.6, def.h + pad * 2),
      [mat('#8A6043'), mat('#8A6043'), mat(outdoor ? '#8FCB6A' : '#D9C6A8'), mat('#6E4A33'), mat('#9B6C4B'), mat('#8A6043')],
    );
    top.position.set(def.w / 2, -0.3, def.h / 2);
    top.receiveShadow = true;
    this.scene.add(top);
    const rock = new THREE.Mesh(new THREE.BoxGeometry(def.w + pad * 2 - 1.2, 1.4, def.h + pad * 2 - 1.2), mat('#7B6A63'));
    rock.position.set(def.w / 2, -1.3, def.h / 2);
    this.scene.add(rock);

    const floorPlane = (x: number, y: number, w: number, h: number, floor: Floor, lift: number, tint?: string) => {
      const tex = floorTexture(floor, tint);
      tex.repeat.set(w, h);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x + w / 2, lift, y + h / 2);
      m.receiveShadow = true;
      this.scene.add(m);
    };

    if (!outdoor) floorPlane(0, 0, def.w, def.h, def.base, 0.002);
    def.decor.forEach((d, i) => floorPlane(d.x, d.y, d.w, d.h, d.floor, 0.004 + i * 0.0005));
    [...def.zones]
      .sort((a, b) => b.w * b.h - a.w * a.h)
      .forEach((z, i) => {
        if (z.floor === 'grass') return;
        floorPlane(z.x, z.y, z.w, z.h, z.floor, 0.01 + i * 0.001, z.kind === 'company' || z.kind === 'station' || z.kind === 'review' ? z.color : undefined);
      });

    for (const z of def.zones) {
      if (z.walls) this.buildWalls(z);
      this.addZoneLabel(z);
    }
    for (const p of def.props) this.addProp(p);
  }

  private buildWalls(z: Zone) {
    const doors = new Set(doorTiles(z).map(([x, y]) => `${x},${y}`));
    const back = mat('#F7F5FB');
    const trim = mat('#3B3560');
    const glass = new THREE.MeshStandardMaterial({ color: '#BFE6F7', transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0.1, depthWrite: false });
    const frame = mat('#29315B');
    const H = 1.35;

    // walk each edge and build one piece per run of wall tiles
    const edges: { tiles: [number, number][]; horizontal: boolean; front: boolean; fixed: number }[] = [
      { tiles: Array.from({ length: z.w }, (_, i) => [z.x + i, z.y]), horizontal: true, front: false, fixed: z.y + 0.5 },
      { tiles: Array.from({ length: z.h }, (_, i) => [z.x, z.y + i]), horizontal: false, front: false, fixed: z.x + 0.5 },
      { tiles: Array.from({ length: z.w }, (_, i) => [z.x + i, z.y + z.h - 1]), horizontal: true, front: true, fixed: z.y + z.h - 0.5 },
      { tiles: Array.from({ length: z.h }, (_, i) => [z.x + z.w - 1, z.y + i]), horizontal: false, front: true, fixed: z.x + z.w - 0.5 },
    ];
    for (const e of edges) {
      let run: [number, number][] = [];
      const flush = () => {
        if (!run.length) return;
        const a = e.horizontal ? run[0][0] : run[0][1];
        const len = run.length;
        const mid = a + len / 2;
        const piece = (height: number, y: number, thick: number, m: THREE.Material, shadow = true) => {
          const geo = e.horizontal ? new THREE.BoxGeometry(len, height, thick) : new THREE.BoxGeometry(thick, height, len);
          const mesh = new THREE.Mesh(geo, m);
          mesh.position.set(e.horizontal ? mid : e.fixed, y, e.horizontal ? e.fixed : mid);
          mesh.castShadow = shadow;
          mesh.receiveShadow = true;
          this.scene.add(mesh);
        };
        if (e.front) {
          piece(0.14, 0.07, 0.12, back);
          piece(0.75, 0.14 + 0.375, 0.04, glass, false);
          piece(0.05, 0.9, 0.08, frame);
        } else {
          piece(H, H / 2, 0.14, back);
          piece(0.06, H + 0.03, 0.18, trim);
        }
        run = [];
      };
      for (const t of e.tiles) {
        if (doors.has(`${t[0]},${t[1]}`)) flush();
        else run.push(t);
      }
      flush();
    }
  }

  private addZoneLabel(z: Zone) {
    if (z.kind === 'lounge') return;
    const el = document.createElement('div');
    el.className = 'iso-zone-label';
    el.textContent = z.name;
    el.style.setProperty('--zone', z.color ?? '#5C6AD6');
    const obj = new CSS2DObject(el);
    obj.position.set(z.x + z.w / 2, z.walls ? 1.75 : 0.4, z.walls ? z.y + 0.5 : z.y + 0.6);
    this.scene.add(obj);
  }

  private place(obj: THREE.Object3D, p: Prop) {
    const w = p.w ?? 1;
    const h = p.h ?? 1;
    obj.position.set(p.x + w / 2, p.e ?? 0, p.y + h / 2);
    obj.rotation.y = -(p.r ?? 0) * (Math.PI / 2);
    // furniture-kit pieces are small next to the chibi characters, so scale them up
    const base = p.m.startsWith('f:') ? FURNITURE_SCALE : 1;
    obj.scale.setScalar(base * (p.s ?? 1));
    if (p.e) obj.position.y = p.e * base;
  }

  private addProp(p: Prop) {
    if (this.groundOnly && !isGroundProp(p)) return;
    if (p.m.startsWith('p:')) return this.addProcedural(p);
    this.loading++;
    this.onProgress?.(this.loading);
    loadProp(p.m).then((tpl) => {
      this.loading--;
      this.onProgress?.(this.loading);
      if (this.disposed) return;
      const obj = tpl.clone();
      this.place(obj, p);
      if (p.m.startsWith('f:rug')) {
        // stretch rugs to their footprint and tint them
        const size = tpl.userData.size as THREE.Vector3;
        const turned = (p.r ?? 0) % 2 === 1;
        obj.scale.set(((turned ? p.h : p.w) ?? 1) / Math.max(size.x, 0.1), 1, ((turned ? p.w : p.h) ?? 1) / Math.max(size.z, 0.1));
        if (p.color)
          obj.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) {
              m.material = (m.material as THREE.MeshStandardMaterial).clone();
              (m.material as THREE.MeshStandardMaterial).color.lerp(new THREE.Color(p.color), 0.55);
            }
          });
      }
      this.scene.add(obj);
    });
  }

  private addProcedural(p: Prop) {
    this.scene.add(buildProcedural(p));
  }

  // ---------- avatars ----------

  setAvatar(id: string, info: AvatarInfo) {
    let a = this.avatars.get(id);
    const lookKey = info.look.model + info.look.skin;
    if (!a) {
      const group = new THREE.Group();
      const wrap = document.createElement('div');
      wrap.className = 'iso-avatar-label';
      const bubble = document.createElement('div');
      bubble.className = 'iso-emote';
      const chip = document.createElement('div');
      chip.className = 'iso-name-chip';
      wrap.append(bubble, chip);
      const label = new CSS2DObject(wrap);
      label.position.y = 1.2;
      group.add(label);
      this.scene.add(group);
      a = { group, lookKey: '', anim: '', label, chip, bubble, facing: 0, emoteAt: 0 };
      this.avatars.set(id, a);
    }
    if (a.lookKey !== lookKey) {
      a.lookKey = lookKey;
      const target = a;
      createCharacter(info.look).then((ch) => {
        if (this.disposed || target.lookKey !== lookKey || !this.avatars.has(id)) return;
        if (target.char) target.group.remove(target.char.root);
        ch.root.scale.setScalar(1.25);
        target.group.add(ch.root);
        target.char = ch;
        target.anim = '';
      });
    }
    const first = info.name.split(' ')[0];
    a.chip.innerHTML = `<span class="dot" style="background:${STATUS_COLOR[info.status]}"></span>${escapeHtml(info.me ? first + ' (you)' : first)}`;
    a.chip.dataset.me = info.me ? '1' : '';
    a.chip.dataset.near = info.near ? '1' : '';
    if (info.emote && info.emoteAt && info.emoteAt !== a.emoteAt && Date.now() - info.emoteAt < 3500) {
      a.emoteAt = info.emoteAt;
      a.bubble.textContent = info.emote;
      a.bubble.classList.remove('show');
      void a.bubble.offsetWidth;
      a.bubble.classList.add('show');
      this.playOnce(a, 'emote-yes');
    }
    if (info.me) {
      this.ring.visible = true;
    }
  }

  removeAvatar(id: string) {
    const a = this.avatars.get(id);
    if (!a) return;
    a.group.remove(a.label);
    a.label.element.remove();
    this.scene.remove(a.group);
    this.avatars.delete(id);
  }

  avatarIds() {
    return [...this.avatars.keys()];
  }

  setPose(id: string, x: number, y: number, dir: number, moving: boolean, dt: number, me = false) {
    const a = this.avatars.get(id);
    if (!a) return;
    a.group.position.set(x, 0, y);
    // tile-space direction (x east, y south) -> model yaw; Kenney characters face +z
    const yaw = Math.atan2(Math.cos(dir), Math.sin(dir));
    let diff = yaw - a.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    a.facing += diff * Math.min(1, dt * 12);
    if (a.char) a.char.root.rotation.y = a.facing;
    if (!a.char) return;
    const busyEmote = a.anim === 'emote-yes' && a.char.actions['emote-yes']?.isRunning();
    if (!busyEmote) this.play(a, moving ? 'walk' : 'idle');
    a.char.mixer.update(dt);
    if (me) this.ring.position.set(x, 0.03, y);
  }

  private play(a: AvatarObj, name: string) {
    if (!a.char || a.anim === name) return;
    const next = a.char.actions[name];
    if (!next) return;
    const prev = a.anim ? a.char.actions[a.anim] : undefined;
    next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.15).play();
    prev?.fadeOut(0.15);
    a.anim = name;
  }

  private playOnce(a: AvatarObj, name: string) {
    if (!a.char) return;
    const next = a.char.actions[name];
    if (!next) return;
    const prev = a.anim ? a.char.actions[a.anim] : undefined;
    next.reset().setLoop(THREE.LoopOnce, 1).fadeIn(0.1).play();
    next.clampWhenFinished = false;
    prev?.fadeOut(0.1);
    a.anim = name;
  }

  setGoal(p: { x: number; y: number } | null) {
    this.goal.visible = !!p;
    if (p) this.goal.position.set(p.x, 0.04, p.y);
  }

  // ---------- camera ----------

  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.updateCamera();
  }

  private updateCamera() {
    const viewH = 15 / this.zoom;
    const aspect = this.width / Math.max(1, this.height);
    this.camera.left = (-viewH * aspect) / 2;
    this.camera.right = (viewH * aspect) / 2;
    this.camera.top = viewH / 2;
    this.camera.bottom = -viewH / 2;
    this.camera.updateProjectionMatrix();
  }

  setZoom(z: number) {
    this.zoom = Math.max(0.45, Math.min(2.8, z));
    this.updateCamera();
  }

  /** Camera looks at the target from the south-east, like a classic isometric view. */
  private placeCamera() {
    const t = this.target;
    this.camera.position.set(t.x + 40, t.y + 40, t.z + 40);
    this.camera.lookAt(t);
    this.sun.position.set(t.x + 12, 22, t.z + 6);
    this.sun.target.position.copy(t);
  }

  follow(x: number, y: number, dt: number) {
    if (!this.following) return;
    const k = Math.min(1, dt * 6);
    this.target.x += (x - this.target.x) * k;
    this.target.z += (y - this.target.z) * k;
  }

  jumpTo(x: number, y: number) {
    this.target.set(x, 0, y);
  }

  /** Pan by a screen-space delta in pixels. */
  pan(dx: number, dy: number) {
    this.following = false;
    const unitsPerPx = (this.camera.top - this.camera.bottom) / this.height;
    const right = new THREE.Vector3(1, 0, -1).normalize();
    const down = new THREE.Vector3(1, 0, 1).normalize();
    // screen-down maps to world (1,0,1), stretched by 1/sin(35.26°) camera pitch
    this.target.addScaledVector(right, -dx * unitsPerPx);
    this.target.addScaledVector(down, -dy * unitsPerPx * 1.73);
    this.target.x = Math.max(0, Math.min(this.def.w, this.target.x));
    this.target.z = Math.max(0, Math.min(this.def.h, this.target.z));
  }

  /** Tile coordinates under a screen point, or null if off the island. */
  pick(clientX: number, clientY: number): { x: number; y: number } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null;
    if (hit.x < 0 || hit.z < 0 || hit.x >= this.def.w || hit.z >= this.def.h) return null;
    return { x: hit.x, y: hit.z };
  }

  render() {
    this.placeCamera();
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labels.domElement.remove();
    // geometry and materials are shared with the model cache (and any other
    // scene), so they are left for the cache rather than disposed here
  }
}

/** Signs, job boards, booths, fountain and pool, drawn in code and placed on their footprint. */
export function buildProcedural(p: Prop): THREE.Group {
  const w = p.w ?? 1;
  const h = p.h ?? 1;
  const g = new THREE.Group();
  const cx = p.x + w / 2;
  const cz = p.y + h / 2;
  const color = p.color ?? '#5C6AD6';
  const add = (mesh: THREE.Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  switch (p.m) {
    case 'p:sign': {
      // a coloured name panel mounted on the back wall
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.42, 0.05), [mat(color), mat(color), mat(color), mat(color), new THREE.MeshStandardMaterial({ map: textTexture(p.label ?? '', color) }), mat(color)]);
      add(panel, 0, 1.0, 0.1);
      g.position.set(cx, 0, p.y + 0.5);
      break;
    }
    case 'p:board': {
      const posts = mat('#6B4A33');
      add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), posts), -w / 2 + 0.2, 0.45, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), posts), w / 2 - 0.2, 0.45, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.5, 0.06), mat('#C89B6D')), 0, 0.68, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.16, 0.07), [mat(color), mat(color), mat(color), mat(color), new THREE.MeshStandardMaterial({ map: textTexture(p.label ?? '', color, '#fff', 512, 72) }), mat(color)]), 0, 1.0, 0.01);
      const papers = ['#FFFFFF', '#FFF4DD', '#EEEFF6', '#E3F6EE'];
      for (let i = 0; i < Math.max(2, Math.floor(w * 1.5)); i++) {
        const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.22), mat(papers[i % 4]));
        paper.position.set(-w / 2 + 0.35 + i * ((w - 0.7) / Math.max(1, Math.floor(w * 1.5) - 1)), 0.66, 0.035);
        g.add(paper);
      }
      g.position.set(cx, 0, cz);
      break;
    }
    case 'p:booth': {
      add(new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.5, 0.5), mat(color)), 0, 0.25, h / 2 - 0.4);
      add(new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.04, 0.6), mat('#FFFFFF')), 0, 0.52, h / 2 - 0.4);
      add(new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.8, 0.06), [mat(color), mat(color), mat(color), mat(color), new THREE.MeshStandardMaterial({ map: textTexture(p.label ?? '', color) }), mat(color)]), 0, 0.95, -h / 2 + 0.2);
      g.position.set(cx, 0, cz);
      break;
    }
    case 'p:fountain': {
      const r = Math.min(w, h) / 2 - 0.15;
      add(new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.08, 0.32, 40), mat('#D8D2E8')), 0, 0.16, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(r - 0.12, r - 0.12, 0.05, 40), new THREE.MeshStandardMaterial({ color: '#7CC8EC', roughness: 0.15, metalness: 0.1 })), 0, 0.3, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.7, 20), mat('#D8D2E8')), 0, 0.5, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.3, 0.14, 30), mat('#E6E1F3')), 0, 0.88, 0);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: '#BFE6F7', roughness: 0.1 })), 0, 1.02, 0);
      g.position.set(cx, 0, cz);
      break;
    }
    case 'p:water': {
      const stone = mat('#CFC7B8');
      add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.18), stone), 0, 0.07, -h / 2 + 0.09);
      add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.18), stone), 0, 0.07, h / 2 - 0.09);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, h), stone), -w / 2 + 0.09, 0.07, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, h), stone), w / 2 - 0.09, 0.07, 0);
      const water = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.3, h - 0.3), new THREE.MeshStandardMaterial({ color: '#5FB8E6', roughness: 0.1, metalness: 0.2 }));
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.06;
      water.receiveShadow = true;
      g.add(water);
      g.position.set(cx, 0, cz);
      break;
    }
  }
  return g;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
