// 2D isometric sprite engine (PixiJS): baked ground tiles, depth-sorted prop and
// character sprites, quality presets and per-layer toggles. Same surface as the old
// three.js IsoScene so WorldView's movement, pathing and proximity logic is unchanged.
import { Application, Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { isGroundProp, project, spriteForProp, PX_PER_HEIGHT, unproject, type MapArtMeta } from '../../shared/iso';
import type { MapDef } from '../../shared/map';
import type { AvatarLook, Status } from '../../shared/types';
import { characterPortrait, facing, loadCharacter, type CharSheet } from './characters';
import { mapSpriteAsset } from './refinedAssets';
import { drawEnvironmentInlays, ZONE_PURPOSE } from './environmentDesign';
import { getQuality, onQuality, PRESETS, type Quality } from './quality';

export const NEAR_RADIUS = 2.6;
// SoWork draws people a head taller than desks so they read clearly at overview zoom;
// a desk is ~0.75 units and a chair back ~0.9, so 1.55 puts heads well above the furniture.
const CHAR_HEIGHT = 1.55; // world units tall
const DISC_R = 20; // schematic avatar radius, baked-image pixels
const FIGURE_PX = 250; // figure height inside a sheet cell (scripts/art/characters.ts TARGET_H)
const STATUS_COLOR: Record<Status, string> = { available: '#22C55E', busy: '#EF4444', break: '#F2A51A', away: '#9CA3AF' };

export interface AvatarInfo {
  look: AvatarLook;
  name: string;
  status: Status;
  me?: boolean;
  near?: boolean;
  auto?: boolean;
  emote?: string | null;
  emoteAt?: number;
}

interface AvatarObj {
  root: Container;
  body: Sprite;
  disc: Container;
  discKey: string;
  shadow: Graphics;
  sheet?: CharSheet;
  base: string;
  label: HTMLDivElement;
  chip: HTMLDivElement;
  bubble: HTMLDivElement;
  emoteAt: number;
  anim: 'idle' | 'walk';
  t: number;
  x: number;
  y: number;
}

export class SpriteScene {
  private app = new Application();
  private ready = false;
  private disposed = false;
  private world = new Container();
  private groundLayer = new Container();
  private environmentLayer = new Graphics();
  private zoneLayer = new Graphics();
  private shadowLayer = new Container();
  private markers = new Graphics();
  private objectLayer = new Container();
  private furniture: Sprite[] = [];
  private labelsEl: HTMLDivElement;
  private zoneLabels: { el: HTMLDivElement; px: number; py: number }[] = [];
  private avatars = new Map<string, AvatarObj>();
  private art: MapArtMeta | null = null;
  private quality: Quality = getQuality();
  private unsubQuality: () => void;
  private width = 1;
  private height = 1;
  private cam = { x: 0, y: 0 }; // camera target in baked-image pixels
  private me = { x: 0, y: 0, visible: false };
  private goal: { x: number; y: number } | null = null;
  private lastRender = 0;
  zoom = 1.2;
  following = true;
  loading = 1;

  constructor(
    private container: HTMLElement,
    private def: MapDef,
    private opts: { onProgress?: (pending: number) => void; schematic?: boolean; environmentDesign?: boolean } = {},
  ) {
    this.labelsEl = document.createElement('div');
    this.labelsEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
    // Simplified view pins the schematic preset: a flat floor plan with round avatars
    if (opts.schematic && this.quality.preset !== 'schematic') this.quality = { preset: 'schematic', ...PRESETS.schematic, layers: { ...PRESETS.schematic.layers } };
    this.unsubQuality = onQuality((q) => {
      if (!this.opts.schematic || q.preset === 'schematic') this.applyQuality(q);
    });
    this.init();
  }

  private async init() {
    const r = this.container.getBoundingClientRect();
    await this.app.init({
      width: Math.max(1, r.width),
      height: Math.max(1, r.height),
      backgroundAlpha: 0,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, this.quality.resolution),
      autoDensity: true,
      autoStart: false,
    });
    if (this.disposed) {
      this.app.destroy(true);
      return;
    }
    this.app.canvas.style.display = 'block';
    this.container.append(this.app.canvas, this.labelsEl);
    this.world.addChild(this.groundLayer, this.environmentLayer, this.zoneLayer, this.shadowLayer, this.markers, this.objectLayer);
    this.objectLayer.sortableChildren = true;
    this.app.stage.addChild(this.world);
    this.ready = true;
    this.resize(r.width, r.height);
    await this.loadArt();
  }

  private async loadArt() {
    const res = await fetch(`/assets/generated/maps/${this.def.id}.json`);
    this.art = (await res.json()) as MapArtMeta;
    if (this.disposed) return;
    const art = this.art;
    const lite = this.quality.liteTiles;
    // ground tiles
    const tileUrls = art.tiles.map((t) => '/assets/generated/maps/' + (lite ? t.file.replace('.webp', '.lite.webp') : t.file));
    const sprites = this.def.props.filter((p) => !isGroundProp(p));
    const spriteUrls = [...new Set(sprites.map((p) => spriteForProp(art, p)).filter(Boolean).map((s) => mapSpriteAsset(s!.file)))];
    this.loading = tileUrls.length + spriteUrls.length;
    this.opts.onProgress?.(this.loading);
    const done = () => {
      if (this.disposed) return;
      this.loading--;
      this.opts.onProgress?.(this.loading);
    };
    await Promise.all(
      art.tiles.map(async (t, i) => {
        const tex = (await Assets.load(tileUrls[i])) as Texture;
        if (this.disposed) return;
        const s = new Sprite(tex);
        s.position.set(t.col * art.tile, t.row * art.tile);
        if (lite) s.scale.set(2);
        this.groundLayer.addChild(s);
        done();
      }),
    );
    if (this.disposed) return;
    await Promise.all(spriteUrls.map(async (u) => (await Assets.load(u), done())));
    if (this.disposed) return;
    // standing props, anchored at their footprint centre and depth-sorted with people
    for (const p of sprites) {
      const meta = spriteForProp(art, p);
      if (!meta) continue;
      const s = new Sprite(Assets.get(mapSpriteAsset(meta.file)) as Texture);
      s.anchor.set(meta.ax / meta.w, meta.ay / meta.h);
      s.scale.set(0.5); // sprites are baked at 2×
      const cx = p.x + (p.w ?? 1) / 2;
      const cy = p.y + (p.h ?? 1) / 2;
      const pt = this.toPx(cx, cy);
      s.position.set(pt.x, pt.y);
      s.zIndex = (cx + cy) * 100;
      this.objectLayer.addChild(s);
      this.furniture.push(s);
    }
    if (this.opts.environmentDesign !== false) drawEnvironmentInlays(this.environmentLayer, this.def, (x, y) => this.toPx(x, y));
    this.drawZones();
    this.addZoneLabels();
    this.applyQuality(this.quality);
  }

  /** Baked-image pixel of a world point. */
  private toPx(x: number, y: number, h = 0) {
    const o = this.art?.origin ?? { x: 0, y: 0 };
    const p = project(x, y, h);
    return { x: o.x + p.sx, y: o.y + p.sy };
  }

  private drawZones() {
    const g = this.zoneLayer;
    g.clear();
    const poly = (x: number, y: number, w: number, h: number) => [this.toPx(x, y), this.toPx(x + w, y), this.toPx(x + w, y + h), this.toPx(x, y + h)].flatMap((p) => [p.x, p.y]);
    // the island itself, for schematic mode
    g.poly(poly(0, 0, this.def.w, this.def.h)).fill({ color: '#DDEFD3' }).stroke({ color: '#B9D9AA', width: 2 });
    for (const z of this.def.zones) {
      const color = z.color ?? '#5C6AD6';
      g.poly(poly(z.x, z.y, z.w, z.h)).fill({ color, alpha: 0.16 }).stroke({ color, width: 3, alpha: 0.7 });
    }
  }

  private addZoneLabels() {
    for (const z of this.def.zones) {
      if (z.kind === 'lounge') continue;
      const el = document.createElement('div');
      el.className = 'iso-zone-label';
      el.dataset.kind = z.kind;
      el.textContent = z.name;
      if (this.opts.environmentDesign !== false && ZONE_PURPOSE[z.kind]) {
        el.classList.add('iso-zone-label-refined');
        const purpose = document.createElement('small');
        purpose.textContent = ZONE_PURPOSE[z.kind];
        el.appendChild(purpose);
      }
      el.style.cssText += `;position:absolute;left:0;top:0;--zone:${z.color ?? '#5C6AD6'}`;
      this.labelsEl.appendChild(el);
      const p = this.toPx(z.x + z.w / 2, z.y + 0.5, z.walls ? 1.6 : 0.3);
      this.zoneLabels.push({ el, px: p.x, py: p.y });
    }
  }

  private applyQuality(q: Quality) {
    const lowerRes = q.resolution !== this.quality.resolution;
    const tilesChanged = q.liteTiles !== this.quality.liteTiles;
    this.quality = q;
    this.groundLayer.visible = q.layers.ground;
    this.environmentLayer.visible = q.layers.ground && this.opts.environmentDesign !== false;
    for (const s of this.furniture) s.visible = q.layers.furniture;
    this.shadowLayer.visible = q.layers.shadows;
    this.zoneLayer.visible = q.layers.zones;
    for (const a of this.avatars.values()) a.root.visible = q.layers.characters;
    if (this.ready && lowerRes) {
      this.app.renderer.resolution = Math.min(window.devicePixelRatio || 1, q.resolution);
      this.resize(this.width, this.height);
    }
    if (this.ready && tilesChanged && this.art) {
      // reload the ground at the new size
      this.groundLayer.removeChildren().forEach((c) => c.destroy());
      for (const s of this.furniture) s.destroy();
      this.furniture = [];
      this.zoneLabels.forEach((l) => l.el.remove());
      this.zoneLabels = [];
      this.loadArt();
    }
  }

  // ---------- avatars ----------

  setAvatar(id: string, info: AvatarInfo) {
    if (!this.ready) return;
    let a = this.avatars.get(id);
    if (!a) {
      const root = new Container();
      const shadow = new Graphics().ellipse(0, 0, 22, 9).fill({ color: '#1E2029', alpha: 0.22 });
      const body = new Sprite();
      const disc = new Container();
      body.visible = !this.opts.schematic;
      disc.visible = !!this.opts.schematic;
      root.addChild(body, disc);
      this.objectLayer.addChild(root);
      this.shadowLayer.addChild(shadow);
      const label = document.createElement('div');
      label.className = 'iso-avatar-label';
      label.style.cssText = 'position:absolute;left:0;top:0;transform:none';
      const bubble = document.createElement('div');
      bubble.className = 'iso-emote';
      const chip = document.createElement('div');
      chip.className = 'iso-name-chip';
      label.append(bubble, chip);
      this.labelsEl.appendChild(label);
      a = { root, body, disc, discKey: '', shadow, base: '', label, chip, bubble, emoteAt: 0, anim: 'idle', t: 0, x: 0, y: 0 };
      root.visible = this.quality.layers.characters;
      this.avatars.set(id, a);
    }
    const base = info.look.base;
    if (a.base !== base) {
      a.base = base;
      const target = a;
      loadCharacter(base)
        .catch(() => loadCharacter('amara'))
        .then((sheet) => {
          if (this.disposed || target.base !== base) return;
          target.sheet = sheet;
          target.body.anchor.set(sheet.meta.feet.x / sheet.meta.cell.w, sheet.meta.feet.y / sheet.meta.cell.h);
          const px = CHAR_HEIGHT * PX_PER_HEIGHT;
          target.body.scale.set(px / (sheet.meta.figureHeight ?? FIGURE_PX));
        });
    }
    if (this.opts.schematic && a.discKey !== base + info.status) {
      a.discKey = base + info.status;
      this.drawDisc(a, base, info.status);
    }
    const first = info.name.split(' ')[0];
    const html = `<span class="dot" style="background:${STATUS_COLOR[info.status]}"></span>${escapeHtml(info.me ? first + ' (you)' : first)}${info.auto ? '<span class="auto">AUTO</span>' : ''}`;
    if (a.chip.innerHTML !== html) a.chip.innerHTML = html;
    a.chip.dataset.me = info.me ? '1' : '';
    a.chip.dataset.near = info.near ? '1' : '';
    if (info.emote && info.emoteAt && info.emoteAt !== a.emoteAt && Date.now() - info.emoteAt < 3500) {
      a.emoteAt = info.emoteAt;
      a.bubble.textContent = info.emote;
      a.bubble.classList.remove('show');
      void a.bubble.offsetWidth;
      a.bubble.classList.add('show');
    }
  }

  /** Schematic avatar: the character's portrait in a ring, like SoWork's simplified view. */
  private async drawDisc(a: AvatarObj, base: string, status: Status) {
    const url = await characterPortrait(base, 96).catch(() => characterPortrait('amara', 96));
    const img = new Image();
    img.src = url;
    await img.decode();
    if (this.disposed || a.base !== base) return;
    a.disc.removeChildren().forEach((c) => c.destroy());
    const ring = new Graphics().circle(0, -DISC_R, DISC_R + 3).fill({ color: '#FFFFFF' }).stroke({ color: STATUS_COLOR[status], width: 3 });
    const face = new Sprite(Texture.from(img));
    face.anchor.set(0.5);
    face.width = face.height = DISC_R * 2;
    face.position.set(0, -DISC_R);
    const mask = new Graphics().circle(0, -DISC_R, DISC_R).fill({ color: '#FFFFFF' });
    face.mask = mask;
    a.disc.addChild(ring, face, mask);
  }

  removeAvatar(id: string) {
    const a = this.avatars.get(id);
    if (!a) return;
    a.root.destroy({ children: true });
    a.shadow.destroy();
    a.label.remove();
    this.avatars.delete(id);
  }

  avatarIds() {
    return [...this.avatars.keys()];
  }

  setPose(id: string, x: number, y: number, dir: number, moving: boolean, dt: number, me = false) {
    const a = this.avatars.get(id);
    if (!a || !this.art) return;
    a.x = x;
    a.y = y;
    const p = this.toPx(x, y);
    a.root.position.set(p.x, p.y);
    a.shadow.position.set(p.x, p.y);
    a.root.zIndex = (x + y) * 100 + 1;
    if (me) this.me = { x, y, visible: true };
    if (!a.sheet) return;
    const anim = moving ? 'walk' : 'idle';
    if (anim !== a.anim) {
      a.anim = anim;
      a.t = 0;
    }
    a.t += dt;
    const seq = a.sheet.meta.anims[anim];
    const fps = a.sheet.meta.fps?.[anim] ?? (anim === 'walk' ? 9 : 1.5);
    const frame = seq[Math.floor(a.t * fps) % seq.length];
    const f = facing(dir);
    // Prefer authored reverse views; retain mirroring for the original five-row atlases.
    const opposite = f.row === 'E' ? 'W' : f.row === 'SE' ? 'SW' : f.row === 'NE' ? 'NW' : undefined;
    const drawnReverse = f.flip && opposite ? a.sheet.frames[opposite] : undefined;
    a.body.texture = (drawnReverse ?? a.sheet.frames[f.row])[frame];
    a.body.scale.x = Math.abs(a.body.scale.x) * (f.flip && !drawnReverse ? -1 : 1);
  }

  setGoal(p: { x: number; y: number } | null) {
    this.goal = p;
  }

  // ---------- camera ----------

  resize(w: number, h: number) {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    if (this.ready) this.app.renderer.resize(this.width, this.height);
  }

  setZoom(z: number) {
    this.zoom = Math.max(0.06, Math.min(3.5, z));
  }

  follow(x: number, y: number, dt: number) {
    if (!this.following || !this.art) return;
    const t = this.toPx(x, y);
    const k = Math.min(1, dt * 6);
    this.cam.x += (t.x - this.cam.x) * k;
    this.cam.y += (t.y - this.cam.y) * k;
  }

  /** The zoom at which the whole map fits the view (null until the art has loaded). */
  fitZoom(): number | null {
    return this.art ? Math.min(this.width / this.art.width, this.height / this.art.height) * 0.95 : null;
  }

  /** Zooms out to show the whole map. */
  fitAll() {
    if (!this.art) return;
    this.following = false;
    this.cam = { x: this.art.width / 2, y: this.art.height / 2 };
    this.setZoom(this.fitZoom()!);
  }

  jumpTo(x: number, y: number) {
    if (!this.art) {
      // art not loaded yet: retry once it is
      setTimeout(() => this.jumpTo(x, y), 100);
      return;
    }
    const t = this.toPx(x, y);
    this.cam = { x: t.x, y: t.y };
  }

  pan(dx: number, dy: number) {
    this.following = false;
    this.cam.x -= dx / this.zoom;
    this.cam.y -= dy / this.zoom;
    if (this.art) {
      this.cam.x = Math.max(0, Math.min(this.art.width, this.cam.x));
      this.cam.y = Math.max(0, Math.min(this.art.height, this.cam.y));
    }
  }

  /** Tile coordinates under a screen point, or null if off the map. */
  pick(clientX: number, clientY: number): { x: number; y: number } | null {
    if (!this.ready || !this.art) return null;
    const r = this.app.canvas.getBoundingClientRect();
    const ix = (clientX - r.left - this.world.x) / this.zoom - this.art.origin.x;
    const iy = (clientY - r.top - this.world.y) / this.zoom - this.art.origin.y;
    const t = unproject(ix, iy);
    if (t.x < 0 || t.y < 0 || t.x >= this.def.w || t.y >= this.def.h) return null;
    return t;
  }

  get canvas(): HTMLCanvasElement | null {
    return this.ready ? this.app.canvas : null;
  }

  render() {
    if (!this.ready) return;
    const now = performance.now();
    if (now - this.lastRender < 1000 / this.quality.maxFps - 2) return;
    this.lastRender = now;
    const z = this.zoom;
    this.world.scale.set(z);
    this.world.position.set(Math.round(this.width / 2 - this.cam.x * z), Math.round(this.height / 2 - this.cam.y * z));

    // proximity ring and walk target (isometric circles are ellipses)
    const m = this.markers;
    m.clear();
    if (this.me.visible && this.art) {
      const c = this.toPx(this.me.x, this.me.y);
      const rx = (NEAR_RADIUS * Math.SQRT2 * this.art.px) / Math.SQRT2;
      const ry = rx * 0.577;
      m.ellipse(c.x, c.y, rx, ry).fill({ color: '#5C6AD6', alpha: 0.08 }).stroke({ color: '#5C6AD6', width: 2 / z, alpha: 0.5 });
    }
    if (this.goal) {
      const g = this.toPx(this.goal.x, this.goal.y);
      m.ellipse(g.x, g.y, 9, 5).stroke({ color: '#5C6AD6', width: 2.5 / z });
    }

    this.app.renderer.render(this.app.stage);

    // DOM labels follow their world positions
    const head = this.opts.schematic ? DISC_R * 2 + 10 : CHAR_HEIGHT * PX_PER_HEIGHT + 8;
    for (const a of this.avatars.values()) {
      const sx = this.world.x + a.root.x * z;
      const sy = this.world.y + (a.root.y - head) * z;
      a.label.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, -100%)`;
      a.label.style.display = this.quality.layers.characters ? '' : 'none';
    }
    for (const l of this.zoneLabels) {
      l.el.style.display = this.def.id === 'training' && l.el.dataset.kind === 'station' && z < 0.6 ? 'none' : '';
      l.el.style.transform = `translate(${Math.round(this.world.x + l.px * z)}px, ${Math.round(this.world.y + l.py * z)}px) translate(-50%, -50%)`;
    }
  }

  dispose() {
    this.disposed = true;
    this.unsubQuality();
    this.labelsEl.remove();
    if (this.ready) this.app.destroy(true, { children: true });
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
