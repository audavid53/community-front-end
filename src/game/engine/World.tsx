import { useEffect, useRef } from 'react';
import { useGame } from '../store';
import { useHud } from '../hud';
import { useShift } from '../shift';
import { SCENES, type Scene, type Pad, type SceneId } from '../scenes';
import type { Prop } from '../scenes/types';
import { CITY } from '../scenes/city';
import { sx, sy, toWorld, dirFrom, depthSort, type Foot, type IsoDir } from '../iso/iso';
import { drawSlab, drawFloor, drawWalls, drawInteriorArt, drawProp, drawPad, drawZoneLabels, footOf, tileRange } from '../iso/scene-render';
import { drawPerson, type CarryKind } from '../iso/person';
import type { Anim } from '../iso/sprites';
import { sfx, type Surface } from '../sfx';
import { text } from '../iso/draw';
import { npcDef, isTalkable } from '../data/npcs';
import { MISSIONS } from '../data/missions';
import { ITEMS } from '../data/shop';
import { LESSONS, COURSES, WINGS } from '../data/lessons';
import { COMPANY, jobById } from '../data/jobs';
import { FIT_FEEL, typeByAction } from '../data/careerTypes';
import type { Look } from '../types';
import { withPreset } from '../data/looks';
import * as play from '../play';

const SPEED = 3.4; // tiles per second
const R = 0.22;    // player radius in tiles

interface Actor { x: number; y: number; dir: IsoDir; phase: number; moving: boolean }
interface Npc extends Actor { id: string; look: Look; name: string; hx: number; hy: number; tx: number; ty: number; r: number; wait: number; sit: boolean; busy: boolean; talk: boolean; bubble?: { text: string; until: number } }
interface Walker extends Actor { look: Look; tx: number; ty: number; zone: { x: number; y: number; w: number; d: number }; wait: number; state?: 'in' | 'wait' | 'out'; station?: string; carry?: CarryKind }
interface Floater { x: number; y: number; text: string; color: string; born: number }
interface CoinFx { x: number; y: number; born: number; delay: number; bx: number; by: number; i: number }

const randLook = (seed: number): Look => withPreset(randLookBase(seed), seed);
const randLookBase = (seed: number): Look => { const h = Math.floor(Math.abs(Math.sin(seed * 999.7) * 1e6)); const outs = ['tee_purple', 'tee_green', 'hoodie', 'kaftan', 'ankara', 'blazer', 'agbada']; return { skin: 1 + (h % 5), hair: (h >> 3) % 8, hairColor: (h >> 6) % 3, outfit: outs[(h >> 9) % outs.length], body: (h >> 12) % 2 ? 'a' : 'b' }; };

function solidsFor(scene: Scene): Foot[] {
  const s: Foot[] = scene.props.filter(p => p.solid !== false && p.kind !== 'flowers' && p.kind !== 'banner').map(footOf);
  for (const f of scene.floors) if (f.pattern === 'water' || f.pattern === 'road') s.push({ x: f.x, y: f.y, w: f.w, d: f.d });
  return s;
}

export default function World() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!; const ctx = canvas.getContext('2d')!;
    let scene: Scene = SCENES[useGame.getState().scene] ?? CITY;
    let solids = solidsFor(scene);
    const start = useGame.getState().pos;
    const player: Actor & { sitting: boolean } = { x: start.x, y: start.y, dir: 'se', phase: 0, moving: false, sitting: false };
    let playerAnim: Anim | undefined; let cheerUntil = 0;
    let npcs: Npc[] = [], walkers: Walker[] = [], queues: Record<string, Walker[]> = {};
    const floaters: Floater[] = []; const coinFx: CoinFx[] = [];
    const keys = new Set<string>();
    let target: { x: number; y: number } | null = null;
    let padId: string | null = null, padHold = 0, padFired = false, padTick = 0;
    let cam = { x: 0, y: 0 };
    const SURF: Record<string, Surface> = { city: 'stone', cafe: 'wood', school: 'tile', mall: 'tile', university: 'tile', bank: 'tile', tech: 'wood' };
    let surface: Surface = SURF[scene.id] ?? 'stone';
    let moodAt = 0;
    let raf = 0, last = performance.now(), saveAt = 0, lastInteract = useHud.getState().interactRequest;
    let vw = 0, vh = 0; let switching = false; let sitSession = 0;
    const pointers = new Map<number, { x: number; y: number; sx: number; sy: number }>(); let pinch0 = 0, zoom0 = 1;
    const hud = useHud.getState();
    // decision askers
    let askKey = 0, askWalker: Walker | null = null, askNpc: Npc | null = null, askReady = 0; const greeted: Record<string, number> = {};
    if (!hud.zoom) useHud.setState({ zoom: Math.max(0.9, Math.min(1.5, window.innerWidth / 1000)) });

    const fx: play.Fx = {
      float: (t, x, y, color = '#3d1499') => { if (floaters.some(f => f.text === t && performance.now() - f.born < 900)) return; floaters.push({ x, y, text: t, color, born: performance.now() }); },
      coins: (x, y, n) => { const k = Math.min(12, Math.max(3, Math.round(n / 10))); for (let i = 0; i < k; i++) { const a = Math.random() * Math.PI * 2, r = 18 + Math.random() * 26; coinFx.push({ x, y, born: performance.now(), delay: 260 + i * 55, bx: Math.cos(a) * r, by: Math.sin(a) * r * 0.6 - 10, i }); } sfx.pop(); },
    };

    const build = () => {
      solids = solidsFor(scene);
      npcs = scene.npcs.map(n => { const d = npcDef(n.id); return { id: n.id, look: withPreset(d.look, n.id), name: d.name, x: n.x, y: n.y, hx: n.x, hy: n.y, tx: n.x, ty: n.y, r: n.r, dir: n.dir ?? 'se', phase: 0, moving: false, wait: Math.random() * 3, sit: !!n.sit, busy: !!n.busy, talk: isTalkable(n.id) }; });
      walkers = []; queues = {}; askWalker = null; askNpc = null; askKey = 0;
      if (scene.id === 'city') {
        const zones = scene.floors.filter(f => f.pattern === 'path' || f.pattern === 'paving');
        for (let i = 0, tries = 0; i < 3 && tries < 60; tries++) { const z = zones[i % zones.length]; const x = z.x + Math.random() * z.w, y = z.y + Math.random() * z.d; if (solids.some(q => x > q.x - 0.4 && x < q.x + q.w + 0.4 && y > q.y - 0.4 && y < q.y + q.d + 0.4)) continue; i++; walkers.push({ look: randLook(i + 1), x, y, tx: x, ty: y, zone: z, dir: 'se', phase: 0, moving: false, wait: Math.random() * 4 }); }
      }
      for (const p of scene.pads) if (p.kind === 'station' && p.station?.type === 'queue') queues[p.id] = [];
    };
    build();

    const resize = () => { const dpr = Math.min(window.devicePixelRatio || 1, 2); vw = canvas.clientWidth; vh = canvas.clientHeight; canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); const ro = new ResizeObserver(resize); ro.observe(canvas);

    const blocked = (x: number, y: number) => {
      if (x < R || y < R || x > scene.w - R || y > scene.h - R) return true;
      for (const s of solids) if (x > s.x - R && x < s.x + s.w + R && y > s.y - R && y < s.y + s.d + R) return true;
      return false;
    };
    const move = (a: Actor, dx: number, dy: number, dist: number, collide: boolean) => {
      const len = Math.hypot(dx, dy); if (len < 1e-4) { a.moving = false; return false; }
      const mx = (dx / len) * dist, my = (dy / len) * dist; let ok = false;
      if (!collide || !blocked(a.x + mx, a.y)) { a.x += mx; ok = true; }
      if (!collide || !blocked(a.x, a.y + my)) { a.y += my; ok = true; }
      a.dir = dirFrom(dx, dy); a.moving = ok; if (ok) { a.phase += dist * 4.2; if (a === player) sfx.step(surface); }
      return ok;
    };

    const switchScene = (to: SceneId, pos?: { x: number; y: number }) => {
      if (switching) return; switching = true;
      useHud.setState({ fade: 1 });
      setTimeout(() => {
        const from = scene.id;
        scene = SCENES[to]; surface = SURF[scene.id] ?? 'stone'; sfx.door();
        let p = pos ?? scene.spawn;
        if (to === 'city' && from !== 'city') {
          const door = CITY.pads.find(d => d.id === 'door_' + from)!; const b = CITY.props.find(q => q.building?.scene === from)!.building!;
          p = { x: door.x + (door.w ?? 1.2) / 2 + (b.door === 'right' ? 1.1 : 0), y: door.y + (door.d ?? 1.2) / 2 + (b.door === 'left' ? 1.1 : 0) };
        }
        player.x = p.x; player.y = p.y; target = null; padId = null; player.sitting = false;
        useGame.setState({ scene: to, pos: { ...p } });
        build();
        if (to === 'university') useGame.getState().flag('visited_uni');
        if (to === 'bank') useGame.getState().flag('visited_bank');
        if (to === 'mall') useGame.getState().flag('saw_phone_price');
        setTimeout(() => { useHud.setState({ fade: 0 }); switching = false; }, 60);
      }, 260);
    };

    const nearestNpc = () => {
      let best: Npc | null = null, bd = 1.25;
      for (const n of npcs) { if (!n.talk) continue; const d = Math.hypot(n.x - player.x, n.y - player.y); if (d < bd) { bd = d; best = n; } }
      return best;
    };
    const askerPos = (): { x: number; y: number } | null => {
      const ch = useShift.getState().choice; if (!ch || ch.result) return null;
      if (ch.src === 'board') { const b = scene.pads.find(q => q.id === play.boardPadFor(useShift.getState().shift?.jobId ?? '')); return b ? centre(b) : null; }
      if (ch.src === 'seat' && askNpc) return askNpc;
      if (ch.src === 'queue') { const f = queues[ch.station]?.[0]; if (f) return f; }
      return askWalker;
    };
    const talk = () => { const n = nearestNpc(); if (n) { keys.clear(); target = null; useGame.getState().setPanel({ kind: 'npc', id: n.id }); } };

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (useGame.getState().panel || useShift.getState().choice?.open) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { keys.add(k); target = null; e.preventDefault(); }
      if ((k === 'e' || k === ' ' || k === 'enter') && !e.repeat) { talk(); e.preventDefault(); }
      if (k === '=' || k === '+') useHud.getState().setZoom(useHud.getState().zoom * 1.15);
      if (k === '-' || k === '_') useHud.getState().setZoom(useHud.getState().zoom / 1.15);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onBlur = () => keys.clear();
    // tapped building: outline + buttons around it (DOM menu positioned each frame)
    let picked: Prop | null = null;
    const silhouette = (pr: Prop): [number, number][] => { const x = pr.x, y = pr.y, w = pr.w!, d = pr.d!, h = pr.h!; return [[sx(x, y + d), sy(x, y + d) - h], [sx(x, y), sy(x, y) - h], [sx(x + w, y), sy(x + w, y) - h], [sx(x + w, y), sy(x + w, y)], [sx(x + w, y + d), sy(x + w, y + d)], [sx(x, y + d), sy(x, y + d)]]; };
    const inPoly = (px: number, py: number, poly: [number, number][]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c; } return c; };
    const pickBuilding = (cx: number, cy: number) => { const r = canvas.getBoundingClientRect(); const z = useHud.getState().zoom; const px = (cx - r.left - vw / 2) / z + cam.x, py = (cy - r.top - vh / 2) / z + cam.y; const hits = scene.props.filter(pr => pr.building && inPoly(px, py, silhouette(pr))); hits.sort((a, b) => (b.x + b.y) - (a.x + a.y)); return hits[0] ?? null; };
    const setPicked = (pr: Prop | null) => { picked = pr; const b = pr?.building; useHud.setState({ tapMenu: b ? { name: b.name, scene: b.scene, inside: SCENES[b.scene as SceneId]?.areas.map(a => a.icon + ' ' + a.name) ?? [] } : null }); if (pr) sfx.open(); };
    const onTapMenu = (e: Event) => { const act = (e as CustomEvent<string>).detail; if (act === 'go' && picked) { const door = scene.pads.find(p => p.kind === 'enter' && p.scene === picked!.building!.scene); if (door) target = centre(door); } setPicked(null); };
    window.addEventListener('arena:tapmenu', onTapMenu);
    const screenToWorld = (cx: number, cy: number) => { const r = canvas.getBoundingClientRect(); const z = useHud.getState().zoom; const px = (cx - r.left - vw / 2) / z + cam.x, py = (cy - r.top - vh / 2) / z + cam.y; return toWorld(px, py); };
    const onDown = (e: PointerEvent) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = useHud.getState().zoom; } };
    const onMove = (e: PointerEvent) => { const p = pointers.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; if (pointers.size === 2 && pinch0) { const [a, b] = [...pointers.values()]; useHud.getState().setZoom(zoom0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch0); } };
    const onUp = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId); const multi = pointers.size > 1; pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = 0;
      if (!p || multi || useGame.getState().panel || useShift.getState().choice?.open) return;
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > 10) return;
      const w = screenToWorld(e.clientX, e.clientY);
      const ap = askerPos(); const chq = useShift.getState().choice;
      if (ap && chq && !chq.open && chq.src !== 'board' && askReady && Math.hypot(ap.x - w.x, ap.y - w.y) < 1.4) { play.openChoice(); return; }
      const npc = npcs.find(n => n.talk && Math.hypot(n.x - w.x, n.y - w.y) < 0.7);
      if (npc && Math.hypot(npc.x - player.x, npc.y - player.y) < 1.4) { talk(); return; }
      if (!npc && scene.id === 'city') { const b = pickBuilding(e.clientX, e.clientY); if (b) { setPicked(b === picked ? null : b); return; } }
      if (picked) { setPicked(null); }
      target = npc ? { x: npc.x + 0.6, y: npc.y + 0.6 } : w;
    };
    const onWheel = (e: WheelEvent) => { e.preventDefault(); const h = useHud.getState(); h.setZoom(h.zoom * Math.exp(-e.deltaY * 0.0015)); };
    const onTeleport = (e: Event) => { const d = (e as CustomEvent<{ x: number; y: number; scene?: SceneId }>).detail; if (d.scene && d.scene !== scene.id) switchScene(d.scene, d.x || d.y ? d : undefined); else { player.x = d.x; player.y = d.y; target = null; } };
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKeyUp); window.addEventListener('blur', onBlur); window.addEventListener('arena:teleport', onTeleport);
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp); canvas.addEventListener('wheel', onWheel, { passive: false });

    /* -------------------- pads -------------------- */
    const padAt = (x: number, y: number) => scene.pads.find(p => x >= p.x && x <= p.x + (p.w ?? 1.2) && y >= p.y && y <= p.y + (p.d ?? 1.2)) ?? null;
    const centre = (p: Pad) => ({ x: p.x + (p.w ?? 1.2) / 2, y: p.y + (p.d ?? 1.2) / 2 });
    const priceOf = (p: Pad) => p.kind === 'buy' || p.kind === 'outfit' ? ITEMS.find(i => i.id === p.item)!.price : p.kind === 'lesson' ? LESSONS.find(l => l.id === p.lesson)!.price : p.kind === 'course' ? COURSES.find(c => c.id === p.course)!.price : 0;
    const owned = (p: Pad) => { const g = useGame.getState(); return (p.kind === 'buy' || p.kind === 'outfit') ? g.inventory.includes(p.item!) : p.kind === 'lesson' ? g.lessons.includes(p.lesson!) : p.kind === 'course' ? g.courses.includes(p.course!) : false; };
    const locked = (p: Pad) => (p.kind === 'lesson' || p.kind === 'course') && !useGame.getState().admitted();

    const cardFor = (p: Pad): import('../hud').PadCard => {
      const g = useGame.getState(); const sh = useShift.getState();
      switch (p.kind) {
        case 'station': {
          const st = p.station!; const job = jobById(st.job); const t = job.tasks.find(t => t.id === st.task)!; const { fit, cost } = play.unitCost(t.action);
          const how = st.type === 'queue' ? 'Stay here to serve the queue.' : st.type === 'carry' ? 'Stay here to pick up, then carry it to the blue pad.' : st.type === 'route' ? 'Follow the glowing markers.' : 'Stay here to keep working.';
          const pend = sh.choice && !sh.choice.result && sh.choice.station === p.id;
          if (pend) return { id: p.id, title: `${p.label} · ${job.title}`, body: sh.choice!.src === 'board' ? `📋 A new task is pinned on the ${sh.choice!.role}. Walk over and read it to carry on.` : `🙋 ${sh.choice!.who?.name ?? 'Someone'} needs you. Tap them or wait a moment.`, tone: 'work', progress: sh.shift ? sh.shift.units / sh.shift.goal : undefined };
          return { id: p.id, title: `${p.label} · ${job.title}`, body: !play.isHired(st.job) ? `Apply at reception to work here.` : `${typeByAction(t.action).actionLabel} work · ${FIT_FEEL[fit].replace('Felt ', 'likely ')} for you · ⚡${cost} each. ${how}`, tone: 'work', progress: sh.shift ? sh.shift.units / sh.shift.goal : undefined };
        }
        case 'apply': { const j = jobById(p.job!); return { id: p.id, title: p.label, body: play.isHired(p.job!) ? 'You work here. Step on any yellow pad to start a shift.' : `${j.summary} Pays up to ${j.salary} coins a shift. Stand here to apply.`, tone: 'work' }; }
        case 'drop': return { id: p.id, title: p.label, body: sh.carry?.station === p.stationId ? 'Dropping off…' : 'Bring items here.', tone: 'work' };
        case 'cash': return { id: p.id, title: 'Pay tray', body: 'Your pay piles up here as you work. Walk over it to collect.', tone: 'good' };
        case 'clockout': return { id: p.id, title: 'Clock out', body: sh.shift ? `${sh.shift.units}/${sh.shift.goal} done. Stand here to end your shift and see your report.` : 'No shift running.', tone: 'work' };
        case 'buy': case 'outfit': case 'lesson': case 'course': {
          const price = priceOf(p); const paid = g.paying[p.id] ?? 0;
          if (locked(p)) return { id: p.id, title: p.kind === 'lesson' ? `${p.label}: ${LESSONS.find(l => l.id === p.lesson)!.title}` : p.label, body: 'Locked. Your Compass University admission is under review. You can look around, but lessons and courses open once you\'re admitted.', tone: 'lock' };
          if (owned(p)) return { id: p.id, title: p.label, body: p.kind === 'outfit' ? 'Owned. Stand here to wear it.' : p.kind === 'lesson' ? 'Completed. Stand here to watch it again.' : 'Owned.', tone: 'good' };
          const desc = p.kind === 'lesson' ? LESSONS.find(l => l.id === p.lesson)!.title : p.kind === 'course' ? 'Counts toward a promotion.' : ITEMS.find(i => i.id === p.item)!.desc;
          return { id: p.id, title: `${p.kind === 'lesson' ? p.label + ': ' : ''}${p.kind === 'lesson' ? desc : p.label}`, body: `${p.kind === 'lesson' ? '' : desc + ' '}Paid ${paid}/${price}. Stay on the pad to keep paying.`, tone: 'buy', progress: paid / price };
        }
        case 'food': return { id: p.id, title: p.label, body: 'Stand here to eat. Up to 3 meals a day.', tone: 'good' };
        case 'rest': return { id: p.id, title: p.label, body: 'Sit and recharge. +1 energy every 1.5 seconds, up to 24 a day from resting.', tone: 'good' };
        case 'social': return { id: p.id, title: p.label, body: 'Sit with people (5 coins for a drink). Talking recharges you. 3 times a day.', tone: 'good' };
        case 'gift': return { id: p.id, title: p.label, body: 'Treat someone at the table to a coffee (10 coins). +3 reputation.', tone: 'good' };
        case 'topup': return { id: p.id, title: p.label, body: 'Test version only: +300 coins, no payment. On the platform this opens Paystack. Rank can\'t be bought.', tone: 'buy' };
        case 'wing': { const w = WINGS.find(w => w.id === p.wing)!; return { id: p.id, title: `${w.name} · Week ${w.week}: ${w.stage}`, body: w.intro, tone: 'info' }; }
        case 'dept': return { id: p.id, title: p.info!.title, body: p.info!.body, tone: 'info' };
        case 'vacancies': { const c = COMPANY[p.company!]; return { id: p.id, title: 'Vacancies', lines: c.vacancies.map(v => `${v.title} · ${v.pay} coins · needs ${v.needs}`), tone: 'info' }; }
        case 'watch': { const w = sh.watch; const c = COMPANY[p.company!]; return { id: p.id, title: 'Watch a shift', body: w ? undefined : 'Stand here to shadow a day (costs ⚡5). Notice which moments sound exciting and which sound draining.', lines: w ? c.watch.slice(0, w.idx + 1) : undefined, tone: 'info' }; }
        case 'taskboard': { const ch = sh.choice; const mine = ch && ch.src === 'board' && !ch.result && play.boardPadFor(sh.shift?.jobId ?? '') === p.id; return { id: p.id, title: p.label, body: mine ? 'New task! Opening it…' : 'Tasks and incidents for your shift get pinned here. A ❗ means something needs you.', tone: mine ? 'work' : 'info' }; }
        case 'enter': return { id: p.id, title: p.label, body: 'Entering…', tone: 'info' };
        case 'exit': return { id: p.id, title: 'Exit', body: 'Back to the city…', tone: 'info' };
        default: return { id: p.id, title: p.label, tone: 'info' };
      }
    };

    const onPad = (p: Pad, dt: number) => {
      const g = useGame.getState(); const c = centre(p);
      padHold += dt; padTick += dt;
      const once = (delay: number, f: () => void) => { if (!padFired && padHold >= delay) { padFired = true; f(); } };
      switch (p.kind) {
        case 'enter': once(0.3, () => switchScene(p.scene!)); break;
        case 'exit': once(0.3, () => switchScene('city')); break;
        case 'apply': once(0.9, () => play.hire(p.job!, fx, p)); break;
        case 'cash': play.collectCash(p.id, fx, c.x, c.y); break;
        case 'clockout': once(0.7, () => play.clockOut(fx, c.x, c.y)); break;
        case 'food': once(0.6, () => play.eat(p.item!, fx, c.x, c.y)); break;
        case 'topup': once(0.8, () => { g.addCoins(300); fx.coins(c.x, c.y, 300); fx.float('+300 coins (test)', c.x, c.y, '#16a34a'); }); break;
        case 'board': once(0.5, () => g.setPanel({ kind: 'board' })); break;
        case 'directory': once(0.5, () => g.setPanel({ kind: 'map' })); break;
        case 'jobboard': once(0.5, () => g.setPanel({ kind: 'jobboard' })); break;
        case 'trivia': once(0.5, () => g.setPanel({ kind: 'trivia' })); break;
        case 'bus': once(0.5, () => g.setPanel({ kind: 'bus' })); break;
        case 'vacancies': break;
        case 'taskboard': { const ch = useShift.getState().choice; if (ch && ch.src === 'board' && !ch.open && !ch.result && play.boardPadFor(useShift.getState().shift?.jobId ?? '') === p.id) once(0.35, () => play.openChoice()); break; }
        case 'gift': once(0.6, () => {
          g.ensureDay(); const who = ['Zainab', 'Kemi', 'Seyi'].find(n => !useGame.getState().daily.gifts.includes(n));
          if (!who) { fx.float('Everyone has coffee today', c.x, c.y, '#6b7280'); return; }
          if (!g.spendCoins(10)) { fx.float('Need 10 coins', c.x, c.y, '#dc2626'); return; }
          g.addEnergy(4); useGame.setState(s => ({ reputation: Math.min(100, s.reputation + 3), daily: { ...s.daily, gifts: [...s.daily.gifts, who] } }));
          const n = npcs.find(n => n.name === who); if (n) n.bubble = { text: 'Ah, thank you! ☕', until: performance.now() + 2500 };
          fx.float('+3 reputation', c.x, c.y, '#be185d'); g.flag('coffee_gift');
        }); break;
        case 'rest': {
          player.sitting = true; g.ensureDay();
          if (padTick >= 1.5) { padTick = 0; const d = useGame.getState().daily; if (d.rest >= 24) { fx.float('Rested enough today', c.x, c.y, '#6b7280'); break; } if (g.energy >= g.maxEnergy()) break; g.addEnergy(1); useGame.setState(s => ({ daily: { ...s.daily, rest: s.daily.rest + 1 } })); fx.float('+⚡1', player.x, player.y, '#16a34a'); if (useGame.getState().daily.rest >= 3) g.flag('recovered'); }
          break;
        }
        case 'social': {
          g.ensureDay();
          once(0.5, () => { const d = useGame.getState().daily; if (d.social >= 3) { fx.float('Hung out enough today', c.x, c.y, '#6b7280'); sitSession = -1; return; } if (!g.spendCoins(5)) { fx.float('Need 5 coins for a drink', c.x, c.y, '#dc2626'); sitSession = -1; return; } useGame.setState(s => ({ daily: { ...s.daily, social: s.daily.social + 1 } })); sitSession = 0; });
          if (padFired && sitSession >= 0) { player.sitting = true; if (padTick >= 1 && sitSession < 10) { padTick = 0; sitSession++; if (g.energy < g.maxEnergy()) { g.addEnergy(1); fx.float('+⚡1', player.x, player.y, '#16a34a'); } if (sitSession === 3) { g.flag('recovered'); const n = npcs.find(n => n.sit); if (n) n.bubble = { text: ['Haha, true talk!', 'You too?!', 'Omo, that\'s funny'][Math.floor(Math.random() * 3)], until: performance.now() + 2000 }; } } }
          break;
        }
        case 'buy': case 'outfit': case 'lesson': case 'course': {
          if (locked(p)) break;
          if (owned(p)) {
            if (p.kind === 'outfit') once(0.6, () => { useGame.setState({ outfit: p.item!, wearing: '' }); fx.float('Wearing it', c.x, c.y); });
            if (p.kind === 'lesson') once(0.8, () => g.setPanel({ kind: 'lesson', lessonId: p.lesson! }));
            break;
          }
          if (p.kind === 'lesson' && !LESSONS.find(l => l.id === p.lesson)!.quiz) { once(0.3, () => fx.float('Coming in the next build', c.x, c.y, '#6b7280')); break; }
          if (padHold < 0.4 || padTick < 0.07) break; padTick = 0;
          const price = priceOf(p);
          const before = g.paying[p.id] ?? 0;
          const done = play.payStep(p.id, price, fx, c.x, c.y);
          if ((g.paying[p.id] ?? 0) !== before || done) coinFx.push({ x: player.x, y: player.y, born: performance.now() - 260, delay: 0, bx: 0, by: 0, i: 0 });
          if (done && !padFired) {
            padFired = true;
            if (p.kind === 'buy' || p.kind === 'outfit') { play.grantItem(p.item!); fx.float('Yours! 🎉', c.x, c.y, '#16a34a'); }
            else if (p.kind === 'course') { useGame.setState(s => ({ courses: [...s.courses, p.course!] })); g.addXp(60); g.toast(`Course completed: ${p.label}`, 'good'); }
            else g.setPanel({ kind: 'lesson', lessonId: p.lesson! });
          }
          break;
        }
        case 'watch': {
          const sh = useShift.getState(); const comp = COMPANY[p.company!];
          once(0.8, () => { if (g.energy < 5) { fx.float('Too tired to focus', c.x, c.y, '#dc2626'); return; } g.spendEnergy(5); sh.set({ watch: { company: p.company!, idx: 0 } }); padTick = 0; });
          const w = useShift.getState().watch;
          if (w && padTick > 2.6 && w.idx < comp.watch.length - 1) { padTick = 0; useShift.getState().set({ watch: { ...w, idx: w.idx + 1 } }); const busy = npcs.filter(n => n.busy); const n = busy[Math.floor(Math.random() * busy.length)]; if (n) n.bubble = { text: '💬', until: performance.now() + 2400 }; if (w.idx + 1 === comp.watch.length - 1) g.flag('watched_shift'); }
          break;
        }
        case 'station': {
          const st = p.station!; const sh = useShift.getState();
          if (sh.choice) break;
          if (padHold < 0.3) break;
          if (!padFired) { padFired = true; if (!play.ensureShift(st.job, fx, c.x, c.y)) { padFired = true; break; } }
          if (!useShift.getState().shift || useShift.getState().shift!.jobId !== st.job || useShift.getState().shift!.done) break;
          if (st.type === 'hold') { if (padTick >= 1.7) { padTick = 0; if (play.workUnit(p.id, st.job, st.task, fx, c.x, c.y)) { const n = npcs.filter(n => n.sit)[Math.floor(Math.random() * 4)]; if (n) n.bubble = { text: ['💡', '🙋', '👍', '🤔'][Math.floor(Math.random() * 4)], until: performance.now() + 1500 }; } } }
          if (st.type === 'queue') { const q = queues[p.id]; const first = q?.[0]; if (first && first.state === 'wait' && Math.hypot(first.x - first.tx, first.y - first.ty) < 0.1 && padTick >= 1.3) { padTick = 0; if (play.workUnit(p.id, st.job, st.task, fx, c.x, c.y)) { first.state = 'out'; q.shift(); first.tx = st.spawn![0]; first.ty = st.spawn![1]; walkers.push(first); } } }
          if (st.type === 'carry') { const cr = sh.carry; if (padTick >= 0.45 && (!cr || (cr.station === p.id && cr.n < 5))) { padTick = 0; sh.set({ carry: { kind: st.carry!, n: (cr?.n ?? 0) + 1, station: p.id } }); } }
          if (st.type === 'route') once(0.3, () => { if (!sh.route) sh.set({ route: { station: p.id, idx: 0 } }); });
          break;
        }
        case 'drop': {
          const sh = useShift.getState(); const cr = sh.carry; if (!cr || cr.station !== p.stationId) break;
          if (padTick >= 0.35) { padTick = 0; const st = scene.pads.find(q => q.id === p.stationId)!.station!; if (sh.choice) break; if (play.workUnit(p.stationId!, st.job, st.task, fx, c.x, c.y)) useShift.getState().set({ carry: cr.n > 1 ? { ...cr, n: cr.n - 1 } : null }); }
          break;
        }
      }
    };

    /* -------------------- loop -------------------- */
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const g = useGame.getState(); const h = useHud.getState(); const sh = useShift.getState();
      if (g.scene !== scene.id && !switching) { scene = SCENES[g.scene]; surface = SURF[scene.id] ?? 'stone'; player.x = g.pos.x; player.y = g.pos.y; build(); }
      if (h.jump) { const j = h.jump; useHud.setState({ jump: null, fade: 1 }); setTimeout(() => { player.x = j.x; player.y = j.y; target = null; useHud.setState({ fade: 0 }); }, 220); }
      const paused = !!g.panel || switching || !!sh.choice?.open;

      if (!paused) {
        let dx = 0, dy = 0;
        const up = keys.has('arrowup') || keys.has('w'), dn = keys.has('arrowdown') || keys.has('s'), lf = keys.has('arrowleft') || keys.has('a'), rt = keys.has('arrowright') || keys.has('d');
        // screen-relative controls: up = (-1,-1), right = (+1,-1)
        if (up) { dx -= 1; dy -= 1; } if (dn) { dx += 1; dy += 1; } if (lf) { dx -= 1; dy += 1; } if (rt) { dx += 1; dy -= 1; }
        if (h.input.jx || h.input.jy) { dx = h.input.jy * 2 + h.input.jx; dy = h.input.jy * 2 - h.input.jx; target = null; }
        if (dx || dy) { move(player, dx, dy, SPEED * dt, true); player.sitting = false; }
        else if (target) { const tx = target.x - player.x, ty = target.y - player.y; if (Math.hypot(tx, ty) < 0.08 || !move(player, tx, ty, Math.min(SPEED * dt, Math.hypot(tx, ty)), true)) { target = null; player.moving = false; } else player.sitting = false; }
        else player.moving = false;
      } else player.moving = false;

      // pads
      const p = paused ? (padId ? scene.pads.find(q => q.id === padId) ?? null : null) : padAt(player.x, player.y);
      if (!paused && p?.id !== padId) { padId = p?.id ?? null; padHold = 0; padFired = false; padTick = 0; sitSession = 0; if (!p) player.sitting = false; if (!p || p.kind !== 'watch') { if (sh.watch && !(p && p.kind === 'watch')) sh.set({ watch: null }); } }
      if (!paused) {
        if (p && !player.moving) onPad(p, dt);
        else if (p && (p.kind === 'cash' || p.kind === 'enter' || p.kind === 'exit')) onPad(p, dt);
      }
      h.setCard(p && !paused ? cardFor(p) : null);
      // what the player's body is doing (picks the sprite animation)
      {
        const res = useShift.getState().choice?.result;
        if (res && res.stars === 3) cheerUntil = Math.max(cheerUntil, now + 1800);
        const working = !!p && !player.moving && (p.kind === 'station' || p.kind === 'drop') && padTick > 0 &&
          !(p.station?.type === 'carry' && useShift.getState().carry?.station === p.id);
        playerAnim = cheerUntil > now ? 'cheer' : player.moving ? undefined : player.sitting ? (p?.kind === 'lesson' || p?.kind === 'course' ? 'sitwork' : 'sit') : working ? 'work' : p?.kind === 'buy' || p?.kind === 'topup' ? 'phone' : g.energy <= Math.max(3, g.maxEnergy() * 0.15) ? 'tired' : undefined;
      }

      // route checkpoints
      const route = useShift.getState().route;
      if (route && !useShift.getState().choice) { const st = scene.pads.find(q => q.id === route.station)?.station; if (st) { const [cx, cy] = st.route![route.idx]; if (Math.hypot(player.x - cx, player.y - cy) < 0.7) { if (play.workUnit(route.station, st.job, st.task, fx, cx, cy)) { const nx = route.idx + 1; useShift.getState().set({ route: nx < st.route!.length ? { ...route, idx: nx } : null }); } } } else useShift.getState().set({ route: null }); }

      // npc talk prompt
      if (h.interactRequest !== lastInteract) { lastInteract = h.interactRequest; if (!paused) talk(); }
      const n = paused ? null : nearestNpc();
      h.setNear(n ? { id: n.id, label: `Talk to ${n.name}`, kind: 'npc' } : null);
      if (n?.id === 'tobi' && !g.flags.tut_walk) g.flag('tut_walk');

      // decision askers: someone walks up / queues / raises a hand, or a notice goes up on the board
      const ch = useShift.getState().choice;
      if (ch && !ch.result) {
        if (ch.born !== askKey) {
          askKey = ch.born; askReady = 0; askNpc = null;
          if (askWalker) { askWalker.state = 'out'; walkers.push(askWalker); askWalker = null; }
          let src = ch.src;
          if (src === 'seat') { const seated = npcs.filter(n => n.sit); askNpc = seated[Math.floor(Math.random() * seated.length)] ?? null; if (!askNpc) src = 'walkup'; }
          if (src === 'queue' && !queues[ch.station]?.length) src = 'walkup';
          if (src === 'walkup') { const a = Math.random() * 6.28; const sp = { x: Math.max(0.5, Math.min(scene.w - 0.5, player.x + Math.cos(a) * 5)), y: Math.max(0.5, Math.min(scene.h - 0.5, player.y + Math.sin(a) * 5)) }; askWalker = { look: randLook(now), x: sp.x, y: sp.y, tx: sp.x, ty: sp.y, zone: { x: 0, y: 0, w: 0, d: 0 }, dir: 'se', phase: 0, moving: false, wait: 0, state: 'in' }; }
          const look = src === 'seat' ? askNpc?.look : src === 'queue' ? queues[ch.station][0].look : src === 'walkup' ? askWalker?.look : undefined;
          useShift.getState().set({ choice: { ...ch, src, who: src === 'board' ? { name: ch.role, role: jobById(useShift.getState().shift?.jobId ?? 'security').title, icon: '📋' } : { name: src === 'seat' && askNpc ? askNpc.name : ch.role, role: ch.role, look } } });
          if (src === 'board') fx.float('📋 New task on the board', player.x, player.y, '#0f766e');
        }
        const cur = useShift.getState().choice!;
        if (cur.src === 'walkup' && askWalker) {
          const tx = player.x + 0.75, ty = player.y + 0.75, d = Math.hypot(tx - askWalker.x, ty - askWalker.y);
          if (d > 0.15) move(askWalker, tx - askWalker.x, ty - askWalker.y, Math.min(2.4 * dt, d), false); else { askWalker.moving = false; askWalker.dir = dirFrom(player.x - askWalker.x, player.y - askWalker.y); if (!askReady) askReady = now; }
        }
        if (cur.src === 'queue') { const f = queues[cur.station]?.[0]; if (f && Math.hypot(f.x - f.tx, f.y - f.ty) < 0.1 && !askReady) askReady = now; }
        if (cur.src === 'seat' && !askReady) askReady = now + 300;
        const ap = askerPos();
        if (!cur.open && cur.src !== 'board' && askReady && now - askReady > 1600 && ap && Math.hypot(ap.x - player.x, ap.y - player.y) < (cur.src === 'seat' ? 8 : 3) && !paused) play.openChoice();
      } else if (askKey && !ch) { askKey = 0; askReady = 0; askNpc = null; if (askWalker) { askWalker.state = 'out'; const a = Math.random() * 6.28; askWalker.tx = Math.max(0.3, Math.min(scene.w - 0.3, askWalker.x + Math.cos(a) * 8)); askWalker.ty = Math.max(0.3, Math.min(scene.h - 0.3, askWalker.y + Math.sin(a) * 8)); walkers.push(askWalker); askWalker = null; } }
      // friendly hellos when you walk near someone
      for (const a of npcs) { if (!a.talk || (a.bubble && a.bubble.until > now)) continue; const d = Math.hypot(a.x - player.x, a.y - player.y); if (d < 3 && d > 1.3 && (greeted[a.id] ?? 0) < now - 30000) { greeted[a.id] = now; const l = npcDef(a.id).lines[0] ?? ''; const first = l.split(/(?<=[.!?])\s/)[0]; a.bubble = { text: first.length <= 46 ? first : `👋 Hi! I'm ${a.name}`, until: now + 3200 }; } }

      // NPC wandering
      for (const a of npcs) {
        if (a.sit || a.r === 0) { a.moving = false; continue; }
        const dp = Math.hypot(player.x - a.x, player.y - a.y);
        if (dp < 1.6 && a.talk) { a.moving = false; a.dir = dirFrom(player.x - a.x, player.y - a.y); continue; }
        if (a.wait > 0) { a.wait -= dt; a.moving = false; continue; }
        if (Math.hypot(a.tx - a.x, a.ty - a.y) < 0.05 || !move(a, a.tx - a.x, a.ty - a.y, 1.1 * dt, true)) { const ang = Math.random() * 7, r = Math.random() * a.r; a.tx = a.hx + Math.cos(ang) * r; a.ty = a.hy + Math.sin(ang) * r; a.wait = 1.5 + Math.random() * 4; }
      }
      // city walkers and leaving customers
      for (let i = walkers.length - 1; i >= 0; i--) {
        const w = walkers[i];
        if (w.state === 'out') { if (Math.hypot(w.tx - w.x, w.ty - w.y) < 0.1 || !move(w, w.tx - w.x, w.ty - w.y, Math.min(2 * dt, Math.hypot(w.tx - w.x, w.ty - w.y)), !blocked(w.x, w.y))) { walkers.splice(i, 1); continue; } continue; }
        if (w.wait > 0) { w.wait -= dt; w.moving = false; continue; }
        if (Math.hypot(w.tx - w.x, w.ty - w.y) < 0.08) { w.tx = w.zone.x + 0.3 + Math.random() * (w.zone.w - 0.6); w.ty = w.zone.y + 0.3 + Math.random() * (w.zone.d - 0.6); w.wait = Math.random() * 3; }
        else if (!move(w, w.tx - w.x, w.ty - w.y, Math.min(1.5 * dt, Math.hypot(w.tx - w.x, w.ty - w.y)), true)) { w.tx = w.x; w.ty = w.y; w.wait = 0.5; }
      }
      // queues: keep customers lining up at queue stations
      for (const pad of scene.pads) {
        const st = pad.station; if (!st || st.type !== 'queue') continue;
        const q = queues[pad.id]; const active = sh.shift?.jobId === st.job;
        const want = active ? 3 : 1;
        if (q.length < want && Math.random() < dt * 0.8) q.push({ look: randLook(now + q.length), x: st.spawn![0], y: st.spawn![1], tx: 0, ty: 0, zone: { x: 0, y: 0, w: 0, d: 0 }, dir: 'nw', phase: 0, moving: false, wait: 0, state: 'wait', station: pad.id });
        const c = centre(pad); const [qx, qy] = st.queueDir!;
        q.forEach((w, i) => { w.tx = c.x + qx * (1.05 + i * 0.75); w.ty = c.y + qy * (1.05 + i * 0.75); const d = Math.hypot(w.tx - w.x, w.ty - w.y); if (d > 0.02) move(w, w.tx - w.x, w.ty - w.y, Math.min(1.8 * dt, d), false); else { w.moving = false; w.dir = dirFrom(c.x - w.x, c.y - w.y); } });
      }

      /* ---------- draw ---------- */
      const z = h.zoom || 1;
      const pxp = sx(player.x, player.y), pyp = sy(player.x, player.y) - 24;
      const minX = sx(0, scene.h), maxX = sx(scene.w, 0), minY = sy(0, 0) - 120, maxY = sy(scene.w, scene.h);
      const halfW = vw / 2 / z, halfH = vh / 2 / z;
      cam.x = maxX - minX < halfW * 2 ? (minX + maxX) / 2 : Math.max(minX + halfW * 0.6, Math.min(maxX - halfW * 0.6, pxp));
      cam.y = maxY - minY < halfH * 2 ? (minY + maxY) / 2 : Math.max(minY + halfH * 0.6, Math.min(maxY - halfH * 0.6, pyp));

      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      if (scene.interior) { bg.addColorStop(0, '#3a2d52'); bg.addColorStop(1, '#1f1830'); } else { bg.addColorStop(0, '#bfe8ff'); bg.addColorStop(1, '#e8f6ff'); }
      ctx.fillStyle = bg; ctx.fillRect(0, 0, vw, vh);
      ctx.save(); ctx.translate(vw / 2, vh / 2); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y);
      const range = tileRange(scene, cam.x - halfW, cam.y - halfH, halfW * 2, halfH * 2 + 200);
      drawSlab(ctx, scene); if (!drawInteriorArt(ctx, scene)) { drawFloor(ctx, scene, range, now); drawWalls(ctx, scene); }
      if (z > 0.75) drawZoneLabels(ctx, scene, z);

      // pads
      const shiftNow = useShift.getState();
      for (const pad of scene.pads) {
        let badge: string | undefined; const own = owned(pad); const lock = locked(pad);
        if (['buy', 'outfit', 'lesson', 'course'].includes(pad.kind) && !own && !lock) { const price = priceOf(pad); const paid = g.paying[pad.id] ?? 0; badge = `🪙 ${price - paid}`; }
        if (pad.kind === 'cash') { const n = shiftNow.cash[pad.id] ?? 0; badge = n ? `🪙 ${n}` : undefined; }
        if (pad.kind === 'station' && shiftNow.shift?.jobId === pad.station!.job && pad.station!.type === 'carry' && shiftNow.carry?.station === pad.id) badge = `${shiftNow.carry.n}/5`;
        const dim = pad.kind === 'station' && !play.isHired(pad.station!.job) || (pad.kind === 'drop' && shiftNow.carry?.station !== pad.stationId);
        drawPad(ctx, pad, { active: pad.id === padId, progress: pad.id === padId && ['apply', 'clockout', 'food', 'enter', 'exit', 'gift', 'topup'].includes(pad.kind) && !padFired ? Math.min(1, padHold / (pad.kind === 'apply' ? 0.9 : 0.6)) : (['buy', 'outfit', 'lesson', 'course'].includes(pad.kind) && !own ? (g.paying[pad.id] ?? 0) / Math.max(1, priceOf(pad)) : 0), t: now, dim, badge, owned: own, locked: lock, zoom: z });
      }
      // route marker
      if (route && !useShift.getState().choice) { const st = scene.pads.find(q => q.id === route.station)?.station; if (st) { const [cx, cy] = st.route![route.idx]; const b = Math.sin(now / 200) * 3; ctx.fillStyle = 'rgba(250,204,21,0.5)'; ctx.beginPath(); ctx.ellipse(sx(cx, cy), sy(cx, cy), 22, 11, 0, 0, 7); ctx.fill(); text(ctx, '🔦', sx(cx, cy), sy(cx, cy) - 26 + b, '20px system-ui', '#000'); } }

      type D = { f: Foot; h: number; r?: number; draw: () => void };
      const list: D[] = [];
      const pt = (x: number, y: number): Foot => ({ x, y, w: 0, d: 0 });
      for (const pr of scene.props) list.push({ f: footOf(pr), h: pr.kind === 'building' ? 420 : 160, r: pr.w === undefined ? 30 : 0, draw: () => drawProp(ctx, pr, now) });
      for (const pad of scene.pads) if (pad.kind === 'cash') { const n = shiftNow.cash[pad.id] ?? 0; if (n) { const c = centre(pad); list.push({ f: pt(c.x, c.y), h: 40, r: 20, draw: () => cashStack(ctx, c.x, c.y, n) }); } }
      const mission = MISSIONS.find(m => !g.flags[m.flag]);
      for (const a of npcs) list.push({ f: pt(a.x, a.y), h: 110, r: 32, draw: () => { drawPerson(ctx, a.look, sx(a.x, a.y), sy(a.x, a.y), a.dir, a.phase, a.moving, { artKey: a.id, sitting: a.sit, anim: a.moving ? undefined : a.sit ? (a.busy ? 'sitwork' : 'sit') : (g.panel?.kind === 'npc' && g.panel.id === a.id) || (a.bubble && a.bubble.until > now) ? 'talk' : a.busy ? 'work' : undefined }); if (a.talk && z > 0.6) nameTag(ctx, a.name, sx(a.x, a.y), sy(a.x, a.y) - 60, '#3d1499'); if (a.bubble && a.bubble.until > now) { if ([...a.bubble.text].length <= 2) emote(ctx, a.bubble.text, sx(a.x, a.y), sy(a.x, a.y) - (a.sit ? 62 : 80), now, a.bubble.until); else bubble(ctx, a.bubble.text, sx(a.x, a.y), sy(a.x, a.y) - 76); } if (mission?.npc === a.id) marker(ctx, sx(a.x, a.y), sy(a.x, a.y) - 80, now); } });
      for (const w of walkers) list.push({ f: pt(w.x, w.y), h: 110, r: 32, draw: () => drawPerson(ctx, w.look, sx(w.x, w.y), sy(w.x, w.y), w.dir, w.phase, w.moving) });
      for (const q of Object.values(queues)) for (const w of q) list.push({ f: pt(w.x, w.y), h: 110, r: 32, draw: () => drawPerson(ctx, w.look, sx(w.x, w.y), sy(w.x, w.y), w.dir, w.phase, w.moving) });
      if (askWalker) { const w = askWalker; list.push({ f: pt(w.x, w.y), h: 110, r: 32, draw: () => drawPerson(ctx, w.look, sx(w.x, w.y), sy(w.x, w.y), w.dir, w.phase, w.moving, { anim: !w.moving && askReady ? 'talk' : undefined }) }); }
      const carry = shiftNow.carry;
      const ppx = sx(player.x, player.y), ppy = sy(player.x, player.y);
      const drawPlayer = () => drawPerson(ctx, { ...g.look, outfit: g.outfit }, ppx, ppy, player.dir, player.phase, player.moving, { artKey: 'player', carry: carry ? { kind: carry.kind, n: carry.n } : undefined, sitting: player.sitting, anim: player.moving ? undefined : playerAnim });
      list.push({ f: pt(player.x, player.y), h: 110, r: 32, draw: () => {
        ctx.fillStyle = 'rgba(250,204,21,0.9)'; ctx.beginPath(); ctx.ellipse(ppx, ppy, 13, 6.5, 0, 0, 7); ctx.fill();
        drawPlayer();
      } });
      for (const d of depthSort(list)) d.draw();
      // see-through ghost so you never lose yourself behind a building, then the name on top
      ctx.save(); ctx.globalAlpha = 0.32; drawPlayer(); ctx.restore();
      nameTag(ctx, g.profile.first || 'You', ppx, ppy - 62, '#c2410c');
      if (picked && scene.props.includes(picked)) {
        const poly = silhouette(picked); const pulse = 0.6 + Math.sin(now / 160) * 0.4;
        ctx.save(); ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(250,204,21,0.9)'; ctx.shadowBlur = 18 * pulse;
        ctx.strokeStyle = `rgba(255,236,140,${0.7 + pulse * 0.3})`; ctx.lineWidth = 4 / z; ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = `rgba(255,236,140,${0.08 + pulse * 0.06})`; ctx.fill(); ctx.restore();
        const el = document.getElementById('tapmenu');
        if (el) { const top = poly[1]; const cxw = (poly[0][0] + poly[2][0]) / 2; const ex = (cxw - cam.x) * z + vw / 2, ey = (top[1] - cam.y) * z + vh / 2; el.style.transform = `translate(${Math.round(ex)}px, ${Math.round(Math.max(vw < 640 ? 230 : 150, ey))}px)`; }
      }

      // floating world UI: job bubbles over stations, progress over the player, collect bubbles over pay
      const shiftJob = shiftNow.shift && !shiftNow.shift.done ? shiftNow.shift.jobId : null;
      for (const pad of scene.pads) {
        const c = centre(pad); const px0 = sx(c.x, c.y), py0 = sy(c.x, c.y);
        if (pad.kind === 'cash') { const n = shiftNow.cash[pad.id] ?? 0; if (n) collectBubble(ctx, '+' + n, px0, py0 - 46, now); continue; }
        if (pad.kind !== 'station' || !pad.station || pad.station.job !== shiftJob) continue;
        if (padId === pad.id) continue;
        const waiting = queues[pad.id]?.filter(w => w.state === 'wait').length ?? 0;
        jobBubble(ctx, pad.icon, px0, py0 - 40, now, waiting);
      }
      const myPad = padId ? scene.pads.find(q => q.id === padId) : null;
      if (myPad && !player.moving && (myPad.kind === 'station' || myPad.kind === 'drop' || myPad.kind === 'rest' || myPad.kind === 'social' || myPad.kind === 'buy') && padTick > 0.05) {
        const every = myPad.kind === 'drop' ? 0.35 : myPad.station?.type === 'queue' ? 1.3 : myPad.kind === 'social' ? 1 : 1.6;
        progressRing(ctx, sx(player.x, player.y) + 22, sy(player.x, player.y) - 64, Math.min(1, padTick / every), myPad.icon);
      }
      // ambient moods over people
      if (now > moodAt) { moodAt = now + 3500 + Math.random() * 3000; const cand = npcs.filter(n => !n.bubble || n.bubble.until < now); const n = cand[Math.floor(Math.random() * cand.length)]; if (n) n.bubble = { text: (n.busy ? ['💻', '📈', '😤', '☕', '💡'] : n.sit ? ['😄', '☕', '😂', '📚', '🎧'] : ['🙂', '👋', '🤔', '😅', '🎵'])[Math.floor(Math.random() * 5)], until: now + 2400 }; }

      // the question bubble (drawn on top of everything in the world)
      const chd = shiftNow.choice; const apos = askerPos();
      if (chd && !chd.result && !chd.open && apos) {
        const bx = sx(apos.x, apos.y), by = sy(apos.x, apos.y);
        if (chd.src === 'board') { marker(ctx, bx, by - 70, now, '#0f766e'); askBubble(ctx, chd.role.toUpperCase(), '📋 New task pinned. Come and read it!', bx, by - 100, now, '#0f766e'); }
        else if (askReady) askBubble(ctx, (chd.who?.name ?? chd.role).toUpperCase(), chd.sit.text, bx, by - (chd.src === 'seat' ? 60 : 78), now, '#c2410c');
        else bubble(ctx, '❗', bx, by - 74);
      }
      // waypoint marker (tutorial / "show me the way")
      const wp = h.waypoint;
      const wpHere = wp && (!wp.scene || wp.scene === scene.id);
      if (wpHere) { pointer(ctx, sx(wp!.x, wp!.y), sy(wp!.x, wp!.y), now, wp!.label); if (Math.hypot(wp!.x - player.x, wp!.y - player.y) < 1.2) h.setWaypoint(null); }
      // mission place marker on the city door
      if (scene.id === 'city' && mission?.place) { const door = scene.pads.find(p => p.id === 'door_' + mission.place); if (door) { const c = centre(door); marker(ctx, sx(c.x, c.y), sy(c.x, c.y) - 34, now); } }
      // overview labels when zoomed out
      if (z < 0.8 && scene.id === 'city') for (const pr of scene.props) if (pr.building) { const c = { x: pr.x + pr.w! / 2, y: pr.y + pr.d! / 2 }; const lx = sx(c.x, c.y), ly = sy(c.x, c.y) - pr.h! - 30; ctx.font = `800 ${14 / z}px Figtree, system-ui`; const tw = ctx.measureText(pr.building.name).width + 20 / z; ctx.fillStyle = 'rgba(30,20,50,0.8)'; ctx.beginPath(); ctx.roundRect(lx - tw / 2, ly - 12 / z, tw, 24 / z, 12 / z); ctx.fill(); text(ctx, pr.building.name, lx, ly, `800 ${14 / z}px Figtree, system-ui`, '#fff'); }
      // floaters
      for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; const age = (now - f.born) / 1000; if (age > 1.6) { floaters.splice(i, 1); continue; } ctx.globalAlpha = Math.min(1, 2 - age * 1.2); text(ctx, f.text, sx(f.x, f.y), sy(f.x, f.y) - 70 - age * 26, '800 13px Figtree, system-ui', f.color, 'center', '#fff'); ctx.globalAlpha = 1; }
      ctx.restore();

      // off-screen waypoint arrow + coins flying to the HUD
      if (wp && wpHere) { const ex = (sx(wp.x, wp.y) - cam.x) * z + vw / 2, ey = (sy(wp.x, wp.y) - cam.y) * z + vh / 2; if (ex < 0 || ey < 0 || ex > vw || ey > vh) edgeArrow(ctx, ex, ey, vw, vh, wp.label); }
      else if (wp && wp.scene && wp.scene !== scene.id && scene.id !== 'city') { /* inside another building: the tutorial card explains */ }
      const coinEl = document.querySelector('[data-tour="coins"]')?.getBoundingClientRect();
      for (let i = coinFx.length - 1; i >= 0; i--) {
        const c = coinFx[i];
        const fx0 = (sx(c.x, c.y) - cam.x) * z + vw / 2, fy0 = (sy(c.x, c.y) - 30 - cam.y) * z + vh / 2;
        const burst = Math.min(1, (now - c.born) / 260); const eb = 1 - (1 - burst) * (1 - burst);
        const bx = fx0 + c.bx * eb, by = fy0 + c.by * eb - Math.sin(burst * Math.PI) * 14;
        const age = (now - c.born - c.delay) / 520;
        if (age >= 1) { coinFx.splice(i, 1); sfx.coin(c.i); window.dispatchEvent(new CustomEvent('arena:land', { detail: 'coins' })); continue; }
        const tx = coinEl ? coinEl.left + 16 : vw - 60, ty = coinEl ? coinEl.top + coinEl.height / 2 : 30;
        const e = age < 0 ? 0 : age * age; const x = bx + (tx - bx) * e, y = by + (ty - by) * e - (age > 0 ? Math.sin(age * Math.PI) * 50 : 0);
        const spin = Math.abs(Math.cos(now / 90 + c.i)); const r = 7 * (1 - e * 0.3);
        ctx.save(); ctx.translate(x, y); ctx.scale(0.35 + spin * 0.65, 1);
        ctx.fillStyle = '#f7c948'; ctx.strokeStyle = '#a86b00'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffe9a3'; ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.3, r * 0.35, 0, 7); ctx.fill();
        ctx.restore();
      }

      if (now > saveAt) { saveAt = now + 2000; if (!switching) useGame.setState({ pos: { x: +player.x.toFixed(2), y: +player.y.toFixed(2) } }); g.tick(); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); window.removeEventListener('arena:teleport', onTeleport); window.removeEventListener('arena:tapmenu', onTapMenu);
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp); canvas.removeEventListener('wheel', onWheel);
      if (!switching) useGame.setState({ pos: { x: +player.x.toFixed(2), y: +player.y.toFixed(2) } });
    };
  }, []);

  return <canvas ref={ref} className="world-canvas" aria-label="Career Arena world" />;
}

function cashStack(ctx: CanvasRenderingContext2D, x: number, y: number, n: number) {
  const cx = sx(x, y), cy = sy(x, y); const k = Math.min(12, Math.ceil(n / 8));
  for (let i = 0; i < k; i++) { const ox = ((i % 3) - 1) * 9, oy = (Math.floor(i / 3) % 2) * 5 - (Math.floor(i / 6)) * 7; ctx.fillStyle = '#1f9d63'; ctx.fillRect(cx + ox - 7, cy + oy - 6, 14, 6); ctx.fillStyle = '#4ade80'; ctx.fillRect(cx + ox - 7, cy + oy - 9, 14, 4); ctx.strokeStyle = 'rgba(0,60,20,0.4)'; ctx.strokeRect(cx + ox - 7, cy + oy - 9, 14, 9); }
}
function nameTag(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, color: string) {
  ctx.font = '800 10px Figtree, system-ui'; const w = ctx.measureText(t).width + 10;
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 7.5, w, 15, 7); ctx.fill();
  text(ctx, t, x, y, '800 10px Figtree, system-ui', color);
}
function bubble(ctx: CanvasRenderingContext2D, t: string, x: number, y: number) {
  ctx.font = '700 12px Figtree, system-ui'; const w = Math.max(28, ctx.measureText(t).width + 16);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 13, w, 24, 12); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 5, y + 10); ctx.lineTo(x, y + 17); ctx.lineTo(x + 5, y + 10); ctx.fill();
  text(ctx, t, x, y - 1, '700 12px Figtree, system-ui', '#2a1838');
}
function wrapLines(ctx: CanvasRenderingContext2D, t: string, maxW: number, maxLines: number) {
  const words = t.split(' '); const lines: string[] = []; let cur = '';
  for (const w of words) { const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
  return lines;
}
function askBubble(ctx: CanvasRenderingContext2D, head: string, body: string, x: number, y: number, t: number, accent: string) {
  const b = Math.sin(t / 260) * 2.5; y += b;
  ctx.font = '700 12px Figtree, system-ui'; const lines = wrapLines(ctx, body, 176, 3);
  const w = Math.max(...lines.map(l => ctx.measureText(l).width), 90) + 24, hgt = 26 + lines.length * 15;
  const top = y - hgt;
  ctx.save(); ctx.shadowColor = 'rgba(30,20,50,0.28)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - w / 2, top, w, hgt, 14); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 7, y - 1); ctx.lineTo(x, y + 9); ctx.lineTo(x + 7, y - 1); ctx.fill(); ctx.restore();
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - w / 2, top, w, hgt, 14); ctx.stroke();
  text(ctx, head, x - w / 2 + 12, top + 12, '900 9px Figtree, system-ui', accent, 'left');
  lines.forEach((l, i) => text(ctx, l, x - w / 2 + 12, top + 27 + i * 15, '700 12px Figtree, system-ui', '#2a1838', 'left'));
  const pr = 9 + Math.sin(t / 150) * 1.5; ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + w / 2 - 4, top + 2, pr, 0, 7); ctx.fill(); ctx.stroke();
  text(ctx, '!', x + w / 2 - 4, top + 2, '900 12px Figtree, system-ui', '#7c2d12');
}
function marker(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, color = '#f29200') {
  const b = Math.sin(t / 220) * 4;
  ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y + 12 + b); ctx.lineTo(x - 10, y - 3 + b); ctx.arc(x, y - 6 + b, 10, Math.PI * 0.85, Math.PI * 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
  text(ctx, '!', x, y - 6 + b, '900 13px Figtree, system-ui', '#fff');
}
function edgeArrow(ctx: CanvasRenderingContext2D, ex0: number, ey0: number, vw: number, vh: number, label: string) {
  const ang = Math.atan2(ey0 - vh / 2, ex0 - vw / 2); const m = 50;
  const ex = Math.max(m, Math.min(vw - m, ex0)), ey = Math.max(m + 90, Math.min(vh - m - 60, ey0));
  ctx.save(); ctx.translate(ex, ey); ctx.fillStyle = 'rgba(11,164,219,0.95)'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.fill(); ctx.rotate(ang); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-5, -7); ctx.lineTo(-5, 7); ctx.closePath(); ctx.fill(); ctx.restore();
  text(ctx, label, ex, ey + 31, '800 11px Figtree, system-ui', '#fff', 'center', 'rgba(0,0,0,0.55)');
}

/** Whiteout-style pointer: pulsing ring on the ground, a bouncing hand above, and a label. */
function pointer(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, label: string) {
  const p = (t % 1100) / 1100;
  ctx.save();
  for (const k of [0, 0.5]) { const q = (p + k) % 1; ctx.strokeStyle = `rgba(11,164,219,${0.85 * (1 - q)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, 10 + q * 26, (10 + q * 26) / 2, 0, 0, 7); ctx.stroke(); }
  ctx.fillStyle = 'rgba(11,164,219,0.25)'; ctx.beginPath(); ctx.ellipse(x, y, 14, 7, 0, 0, 7); ctx.fill();
  const b = Math.abs(Math.sin(t / 260)) * 12;
  ctx.shadowColor = 'rgba(20,10,40,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.font = '34px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText('👇', x, y - 18 - b);
  ctx.restore();
  ctx.font = '800 11px Figtree, system-ui'; const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = '#0b84b8'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 80 - b, w, 20, 10); ctx.fill();
  text(ctx, label, x, y - 70 - b, '800 11px Figtree, system-ui', '#fff');
}
/** Round icon bubble over a job station, bobbing; a red count when people are waiting. */
function jobBubble(ctx: CanvasRenderingContext2D, icon: string, x: number, y: number, t: number, waiting: number) {
  const b = Math.sin(t / 300 + x) * 3; y += b;
  ctx.save(); ctx.shadowColor = 'rgba(30,20,50,0.3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 5, y + 13); ctx.lineTo(x, y + 21); ctx.lineTo(x + 5, y + 13); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#f29200'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.stroke();
  text(ctx, icon, x, y + 1, '16px system-ui', '#000');
  if (waiting > 0) { ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(x + 12, y - 11, 8, 0, 7); ctx.fill(); text(ctx, String(waiting), x + 12, y - 11, '900 10px Figtree, system-ui', '#fff'); }
}
/** Green "collect" bubble over earned pay, pulsing so it reads as tappable. */
function collectBubble(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, t: number) {
  const s = 1 + Math.sin(t / 180) * 0.06; const b = Math.sin(t / 320) * 3;
  ctx.save(); ctx.translate(x, y + b); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(10,60,30,0.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.font = '900 12px Figtree, system-ui'; const w = ctx.measureText(label).width + 40;
  const gr = ctx.createLinearGradient(0, -14, 0, 14); gr.addColorStop(0, '#4ade80'); gr.addColorStop(1, '#16a34a');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(-w / 2, -14, w, 28, 14); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-5, 12); ctx.lineTo(0, 20); ctx.lineTo(5, 12); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#f7c948'; ctx.strokeStyle = '#a86b00'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(-w / 2 + 14, 0, 7, 0, 7); ctx.fill(); ctx.stroke();
  text(ctx, label, 6, 0, '900 12px Figtree, system-ui', '#fff');
  ctx.restore();
}
/** Circular progress ring with the task icon, shown over the player while a task fills. */
function progressRing(ctx: CanvasRenderingContext2D, x: number, y: number, f: number, icon: string) {
  ctx.save(); ctx.shadowColor = 'rgba(30,20,50,0.3)'; ctx.shadowBlur = 6;
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#22c55e'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, 14, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke(); ctx.lineCap = 'butt';
  text(ctx, icon, x, y + 1, '13px system-ui', '#000');
}
/** Emoji mood bubble that pops in, wobbles, and shrinks away. */
function emote(ctx: CanvasRenderingContext2D, e: string, x: number, y: number, t: number, until: number) {
  const life = 2400, age = life - (until - t);
  const pin = Math.min(1, age / 180), pout = Math.min(1, (until - t) / 200);
  const s = Math.min(pin < 1 ? 0.3 + pin * 0.9 - Math.max(0, pin - 0.8) * 1 : 1, pout);
  const wob = Math.sin(t / 140) * 0.08;
  ctx.save(); ctx.translate(x, y - Math.min(1, age / 300) * 6); ctx.scale(s, s); ctx.rotate(wob);
  ctx.shadowColor = 'rgba(30,20,50,0.25)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-4, 11); ctx.lineTo(-1, 18); ctx.lineTo(4, 12); ctx.fill();
  ctx.shadowColor = 'transparent';
  text(ctx, e, 0, 1, '16px system-ui', '#000');
  ctx.restore();
}
