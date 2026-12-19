import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { buildGrid, findPath, isSolid, openTileIn, zoneAt, type MapDef, type Zone } from '../../shared/map';
import { canAccessCompany, careerGrid, deskFor, inReception, receptionPoint } from '../../shared/career';
import { SIMPLIFIED_SPEED } from '../../shared/game';
import { call, socket } from '../lib/socket';
import { reconnectHooks, useStore } from '../lib/store';
import { NEAR_RADIUS, SpriteScene } from '../world2d/SpriteScene';
import { EMOTES } from './emotes';
import { livePositions } from './live';
import { fullPreset, getQuality, onQuality, setPreset } from '../world2d/quality';

export interface WorldApi {
  walkTo: (x: number, y: number) => void;
  walkToZone: (zoneId: string) => void;
  /** False when they can't be reached (e.g. working in a staff-only area). */
  walkToPlayer: (id: string) => boolean;
  zoomBy: (factor: number) => void;
  recenter: () => void;
  overview: () => void;
  /** Walks to your desk for a job or gig; false when there is no desk to go to. */
  walkToDesk: (kind: 'job' | 'gig') => boolean;
  isWalking: () => boolean;
}

/** The world currently on screen, so overlays like the guided tour can walk you places. */
export const currentWorld: { current: WorldApi | null; room: string } = { current: null, room: '' };

interface Props {
  def: MapDef;
  room: string;
  className?: string;
  /** SoWork-style simplified view: flat floor plan, round avatars. */
  schematic?: boolean;
  initialOverview?: boolean;
  /** Zooming out past the whole-map view switches to Simplified view; zooming back in returns. */
  autoSimplify?: boolean;
  onZone?: (z: Zone | undefined) => void;
  onNearby?: (ids: string[]) => void;
  onReception?: (value: boolean) => void;
  apiRef?: MutableRefObject<WorldApi | null>;
  children?: ReactNode;
}

const SPEED = 4.2; // tiles per second (faster in Simplified view)
const R = 0.28; // avatar collision radius

// Arrow keys move along the screen, which is diagonal on the tile grid.
const KEY_DIRS: Record<string, [number, number]> = {
  w: [-1, -1],
  arrowup: [-1, -1],
  s: [1, 1],
  arrowdown: [1, 1],
  a: [-1, 1],
  arrowleft: [-1, 1],
  d: [1, -1],
  arrowright: [1, -1],
};

export function WorldView({ def, room, className, schematic, initialOverview, autoSimplify, onZone, onNearby, onReception, apiRef, children }: Props) {
  const [preset, setViewPreset] = useState(() => getQuality().preset);
  useEffect(() => onQuality(quality => setViewPreset(quality.preset)), []);
  const simplified = schematic ?? preset === 'schematic';
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SpriteScene | null>(null);
  const jobCompany = useStore(state => state.me?.job?.companyId), gigCompany = useStore(state => state.me?.gig?.companyId);
  const grid = useMemo(() => careerGrid(def, { job: jobCompany ? { companyId: jobCompany } : null, gig: gigCompany ? { companyId: gigCompany } : null }), [def, jobCompany, gigCompany]);
  const [pending, setPending] = useState(1);
  useEffect(() => { if (initialOverview && pending === 0) sceneRef.current?.fitAll(); }, [initialOverview, pending]);

  const me = useRef({ x: def.spawn.x + 0.5, y: def.spawn.y + 0.5, dir: Math.PI / 4, moving: false, ready: false });
  const path = useRef<{ x: number; y: number }[]>([]);
  const keys = useRef(new Set<string>());
  const zoomScene = useRef<(factor: number) => void>(() => {});
  const cbs = useRef({ onZone, onNearby, onReception });
  cbs.current = { onZone, onNearby, onReception };

  useEffect(() => {
    const correct = (point: { x: number; y: number; room: string }) => {
      if (point.room !== room) return;
      me.current.x = point.x; me.current.y = point.y; path.current = [];
      sceneRef.current?.jumpTo(point.x, point.y);
    };
    socket.on('position:correct', correct);
    // after a reconnect the server has forgotten our spot: rejoin, then tell it where we stand
    const resync = () => call('room:join', { room }).then((res) => { if (!res.error) socket.emit('move', { x: me.current.x, y: me.current.y, dir: me.current.dir, moving: false }); });
    reconnectHooks.add(resync);
    return () => { socket.off('position:correct', correct); reconnectHooks.delete(resync); };
  }, [room]);

  useEffect(() => {
    let alive = true;
    me.current.ready = false;
    call<{ x: number; y: number }>('room:join', { room }).then((res) => {
      if (!alive || res.error) return;
      me.current.x = res.x;
      me.current.y = res.y;
      me.current.ready = true;
      sceneRef.current?.jumpTo(res.x, res.y);
    });
    return () => {
      alive = false;
    };
  }, [room]);

  useEffect(() => {
    const walkTo = (x: number, y: number) => {
      const p = findPath(grid, me.current.x, me.current.y, x, y);
      if (p) {
        path.current = p;
        if (sceneRef.current) sceneRef.current.following = true;
      }
    };
    const api: WorldApi = {
        walkTo,
        walkToZone: (zoneId) => {
          const z = def.zones.find((zz) => zz.id === zoneId);
          if (!z) return;
          const t = openTileIn(grid, z);
          walkTo(t.x, t.y);
        },
        walkToPlayer: (id) => {
          const p = livePositions.map.get(id);
          if (!p || p.room !== room) return false;
          // stand beside them: the first neighbouring tile that is free and reachable
          for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
            const tx = p.tx + dx;
            const ty = p.ty + dy;
            if (isSolid(grid, tx, ty)) continue;
            const route = findPath(grid, me.current.x, me.current.y, tx, ty);
            if (route) {
              path.current = route;
              if (sceneRef.current) sceneRef.current.following = true;
              return true;
            }
          }
          return false;
        },
        zoomBy: (f) => zoomScene.current(f),
        walkToDesk: (kind) => {
          const profile = useStore.getState().me;
          const desk = profile && def.id === 'arena' ? deskFor(profile, kind) : undefined;
          if (!desk) return false;
          walkTo(desk.x, desk.y);
          return true;
        },
        isWalking: () => path.current.length > 0,
        recenter: () => {
          const s = sceneRef.current;
          if (!s) return;
          s.following = true;
          s.setZoom(1.2);
        },
        overview: () => sceneRef.current?.fitAll(),
      };
    if (apiRef) apiRef.current = api;
    currentWorld.current = api;
    currentWorld.room = room;
    return () => {
      if (apiRef) apiRef.current = null;
      if (currentWorld.current === api) currentWorld.current = null;
    };
  }, [apiRef, def, grid, room]);

  useEffect(() => {
    const isTyping = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      const k = e.key.toLowerCase();
      if (KEY_DIRS[k]) {
        keys.current.add(k);
        path.current = [];
        if (sceneRef.current) sceneRef.current.following = true;
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current!;
    const scene = new SpriteScene(host, def, { onProgress: setPending, schematic: simplified });
    sceneRef.current = scene;
    if (import.meta.env.DEV) (window as unknown as { __iso: SpriteScene }).__iso = scene;
    setPending(scene.loading);

    const ro = new ResizeObserver(() => {
      const r = host.getBoundingClientRect();
      scene.resize(r.width, r.height);
    });
    ro.observe(host);

    // pointer: click to walk, drag to pan, wheel to zoom
    // the engine creates its canvas asynchronously, so listen on the host element
    const canvas = host;
    let down: { x: number; y: number; moved: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, moved: false };
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!down || pinch) return;
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      if (!down.moved && Math.hypot(dx, dy) < 6) return;
      down.moved = true;
      scene.pan(dx, dy);
      down.x = e.clientX;
      down.y = e.clientY;
      canvas.style.cursor = 'grabbing';
    };
    const onUp = (e: PointerEvent) => {
      canvas.style.cursor = '';
      if (down && !down.moved) {
        const hit = scene.pick(e.clientX, e.clientY);
        if (hit) {
          const zone = zoneAt(def, hit.x, hit.y), profile = useStore.getState().me;
          const receptionOnly = def.id === 'arena' && zone?.kind === 'company' && profile && !canAccessCompany(profile, zone) && !inReception(zone, hit.x, hit.y);
          const target = receptionOnly ? receptionPoint(zone) : hit;
          if (receptionOnly) useStore.getState().pushToast({ kind: 'info', text: 'Work areas open when you are hired here. Visit reception first.' });
          const p = findPath(grid, me.current.x, me.current.y, target.x, target.y);
          if (p) {
            path.current = p;
            scene.following = true;
          }
        }
      }
      down = null;
    };
    // zoom, switching between the full world and Simplified view at the far end
    const zoom = (factor: number) => {
      scene.setZoom(scene.zoom * factor);
      const fit = scene.fitZoom();
      if (!autoSimplify || schematic !== undefined || !fit) return;
      if (!simplified && factor < 1 && scene.zoom <= fit * 1.5) setPreset('schematic');
      else if (simplified && factor > 1 && scene.zoom >= fit * 3) setPreset(fullPreset());
    };
    zoomScene.current = zoom;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(e.deltaY > 0 ? 0.9 : 1.1);
    };
    // two-finger pinch on touch screens
    const touches = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const onTouchDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
        down = null; // a pinch is never a tap or a pan
      }
    };
    const onTouchMove = (e: PointerEvent) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size !== 2 || !pinch) return;
      const [a, b] = [...touches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (Math.abs(d - pinch) > 8) {
        zoom(d / pinch);
        pinch = d;
      }
    };
    const onTouchUp = (e: PointerEvent) => {
      touches.delete(e.pointerId);
      if (touches.size < 2) pinch = 0;
    };
    canvas.addEventListener('pointerdown', onTouchDown);
    canvas.addEventListener('pointermove', onTouchMove);
    canvas.addEventListener('pointerup', onTouchUp);
    canvas.addEventListener('pointercancel', onTouchUp);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    let raf = 0;
    let last = performance.now();
    let lastEmit = 0;
    let lastNear = 0;
    let lastZoneId: string | undefined = '__none__';
    let lastReception: boolean | undefined;
    let lastNearKey = '';

    const tryMove = (nx: number, ny: number) => {
      const m = me.current;
      const free = (x: number, y: number) => !isSolid(grid, x - R, y) && !isSolid(grid, x + R, y) && !isSolid(grid, x, y - R) && !isSolid(grid, x, y + R);
      if (free(nx, m.y)) m.x = nx;
      if (free(m.x, ny)) m.y = ny;
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = me.current;
      const st = useStore.getState();
      const myId = st.me?.id;

      // --- my movement ---
      let vx = 0;
      let vy = 0;
      for (const k of keys.current) {
        const d = KEY_DIRS[k];
        if (d) {
          vx += d[0];
          vy += d[1];
        }
      }
      const px = m.x;
      const py = m.y;
      const speed = SPEED * (simplified ? SIMPLIFIED_SPEED : 1);
      if (m.ready && (vx || vy)) {
        const len = Math.hypot(vx, vy);
        tryMove(m.x + (vx / len) * speed * dt, m.y + (vy / len) * speed * dt);
        m.dir = Math.atan2(vy, vx);
      } else if (m.ready && path.current.length) {
        const n = path.current[0];
        const dx = n.x - m.x;
        const dy = n.y - m.y;
        const d = Math.hypot(dx, dy);
        const step = speed * dt;
        if (d <= step) {
          m.x = n.x;
          m.y = n.y;
          path.current.shift();
        } else {
          m.x += (dx / d) * step;
          m.y += (dy / d) * step;
        }
        if (d > 0.001) m.dir = Math.atan2(dy, dx);
      }
      const moved = m.x !== px || m.y !== py;
      if (moved && !st.flags.moved) st.setFlag('moved');
      if (moved !== m.moving || (moved && now - lastEmit > 100)) {
        m.moving = moved;
        lastEmit = now;
        socket.emit('move', { x: m.x, y: m.y, dir: m.dir, moving: moved });
      }
      scene.setGoal(path.current[path.current.length - 1] ?? null);
      if (myId && m.ready) livePositions.self(myId, room, m.x, m.y, m.dir, m.moving);

      // --- zone & proximity ---
      const z = zoneAt(def, Math.floor(m.x), Math.floor(m.y));
      if (z?.id !== lastZoneId) {
        lastZoneId = z?.id;
        cbs.current.onZone?.(z);
      }
      const reception = !!z && z.kind === 'company' && inReception(z, m.x, m.y);
      if (reception !== lastReception) { lastReception = reception; cbs.current.onReception?.(reception); }
      const others = [...livePositions.map.values()].filter((p) => p.room === room && p.id !== myId);
      for (const p of others) {
        const k = Math.min(1, dt * 10);
        p.x += (p.tx - p.x) * k;
        p.y += (p.ty - p.y) * k;
      }
      const near = others
        .map((p) => ({ id: p.id, d: Math.hypot(p.x - m.x, p.y - m.y) }))
        .filter((p) => p.d < NEAR_RADIUS)
        .sort((a, b) => a.d - b.d)
        .map((p) => p.id);
      if (now - lastNear > 200) {
        lastNear = now;
        const key = near.join(',');
        if (key !== lastNearKey) {
          lastNearKey = key;
          cbs.current.onNearby?.(near);
        }
      }

      // --- sync avatars into the scene ---
      const present = new Set<string>();
      const nearSet = new Set(near);
      const emoteOf = (id: string) => {
        const e = st.people[id]?.emote;
        return e ? { emote: EMOTES[e.kind] ?? null, emoteAt: e.at } : {};
      };
      for (const p of others) {
        const info = st.people[p.id];
        if (!info) continue;
        present.add(p.id);
        scene.setAvatar(p.id, { look: info.avatar, name: info.name, status: info.status, near: nearSet.has(p.id), auto: info.auto, ...emoteOf(p.id) });
        scene.setPose(p.id, p.x, p.y, p.dir, p.moving && Math.hypot(p.tx - p.x, p.ty - p.y) > 0.02, dt);
      }
      if (st.me && myId && m.ready) {
        present.add(myId);
        scene.setAvatar(myId, { look: st.me.avatar, name: st.me.name, status: st.people[myId]?.status ?? 'available', me: true, ...emoteOf(myId) });
        scene.setPose(myId, m.x, m.y, m.dir, m.moving, dt, true);
        scene.follow(m.x, m.y, dt);
      }
      for (const id of scene.avatarIds()) if (!present.has(id)) scene.removeAvatar(id);

      scene.render();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onTouchDown);
      canvas.removeEventListener('pointermove', onTouchMove);
      canvas.removeEventListener('pointerup', onTouchUp);
      canvas.removeEventListener('pointercancel', onTouchUp);
      zoomScene.current = () => {};
      scene.dispose();
      sceneRef.current = null;
    };
  }, [def, grid, room, simplified, autoSimplify, schematic]);

  return (
    <div className={(simplified ? 'bg-panel' : 'sky-bg') + ' relative select-none overflow-hidden ' + (className ?? '')}>
      <div ref={hostRef} className="absolute inset-0" aria-label={`${def.name}. Use W A S D or the arrow keys, or click to walk. Drag to look around, scroll to zoom.`} />
      {pending > 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex justify-center">
          <span className="rounded-full bg-white/90 px-4 py-2 text-caption font-bold text-text-secondary">Building the campus… {pending} pieces left</span>
        </div>
      )}
      {children}
    </div>
  );
}
