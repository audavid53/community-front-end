import { useEffect, useRef } from 'react';
import type { Dir } from '../types';
import { BUILDINGS, PROPS, SOLIDS, INTERACTABLES, WORLD_W, WORLD_H, type Rect, type Interactable } from '../data/world';
import { NPCS } from '../data/npcs';
import { MISSIONS } from '../data/missions';
import { useGame } from '../store';
import { useHud } from '../hud';
import { drawGround, drawBuilding, drawProp, drawTraffic } from './render';
import { drawCharacter } from './character';

const SPEED = 150;
const FEET = { w: 18, h: 10 };

interface Actor { x: number; y: number; dir: Dir; phase: number; moving: boolean }
interface NpcActor extends Actor { id: string; hx: number; hy: number; tx: number; ty: number; wait: number }

function blocked(x: number, y: number) {
  const fx = x - FEET.w / 2, fy = y - FEET.h;
  for (const s of SOLIDS) if (fx < s.x + s.w && fx + FEET.w > s.x && fy < s.y + s.h && fy + FEET.h > s.y) return true;
  return x < 0 || y < 0 || x > WORLD_W || y > WORLD_H;
}

function openSpot(it: Interactable) {
  const g = useGame.getState();
  const k = it.kind;
  if (k.type === 'place') g.setPanel({ kind: 'place', place: k.place });
  else if (k.type === 'rest') g.setPanel({ kind: 'rest', spot: k.spot });
  else g.setPanel({ kind: k.type } as never);
}

export default function World() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!; const ctx = canvas.getContext('2d')!;
    const start = useGame.getState().pos;
    const player: Actor = { x: start.x, y: start.y, dir: 'down', phase: 0, moving: false };
    const npcs: NpcActor[] = NPCS.map(n => ({ id: n.id, x: n.x, y: n.y, hx: n.x, hy: n.y, tx: n.x, ty: n.y, dir: 'down', phase: 0, moving: false, wait: Math.random() * 3 }));
    const keys = new Set<string>();
    let target: { x: number; y: number } | null = null;
    let pending: { kind: 'npc' | 'spot'; id: string } | null = null;
    let cam = { x: 0, y: 0, z: 1 };
    let raf = 0, last = performance.now(), saveAt = 0, lastInteract = useHud.getState().interactRequest;
    let vw = 0, vh = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      vw = canvas.clientWidth; vh = canvas.clientHeight;
      canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(canvas);

    const nearest = () => {
      let best: { kind: 'npc' | 'spot'; id: string; label: string; d: number } | null = null;
      for (const n of npcs) { const d = Math.hypot(n.x - player.x, n.y - player.y); const def = NPCS.find(q => q.id === n.id)!; if (d < 48 && (!best || d < best.d)) best = { kind: 'npc', id: n.id, label: `Talk to ${def.name}`, d }; }
      for (const it of INTERACTABLES) { const d = Math.hypot(it.x - player.x, it.y - player.y); if (d < it.r && (!best || d < best.d)) best = { kind: 'spot', id: it.id, label: it.label, d }; }
      return best;
    };
    const interact = (n: { kind: 'npc' | 'spot'; id: string }) => {
      target = null; pending = null; keys.clear();
      if (n.kind === 'npc') useGame.getState().setPanel({ kind: 'npc', id: n.id });
      else { const it = INTERACTABLES.find(i => i.id === n.id); if (it) openSpot(it); }
    };

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (useGame.getState().panel) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { keys.add(k); target = null; pending = null; e.preventDefault(); }
      if ((k === 'e' || k === ' ' || k === 'enter') && !e.repeat) { const n = nearest(); if (n) { interact(n); e.preventDefault(); } }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onBlur = () => keys.clear();
    const toWorld = (cx: number, cy: number) => { const r = canvas.getBoundingClientRect(); return { x: (cx - r.left) / cam.z + cam.x, y: (cy - r.top) / cam.z + cam.y }; };
    const onPointer = (e: PointerEvent) => {
      if (useGame.getState().panel) return;
      const p = toWorld(e.clientX, e.clientY);
      // clicked an NPC or a spot? walk there and interact on arrival
      const npc = npcs.find(n => Math.abs(n.x - p.x) < 18 && p.y < n.y + 6 && p.y > n.y - 52);
      const spot = !npc && INTERACTABLES.find(i => Math.hypot(i.x - p.x, i.y - p.y) < 34);
      const bld = !npc && !spot && BUILDINGS.find(b => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h);
      if (npc) { target = { x: npc.x, y: npc.y + 22 }; pending = { kind: 'npc', id: npc.id }; }
      else if (spot) { target = { x: spot.x, y: spot.y }; pending = { kind: 'spot', id: spot.id }; }
      else if (bld) { target = { x: bld.door.x, y: bld.door.y + 16 }; pending = { kind: 'spot', id: 'door_' + bld.id }; }
      else { target = p; pending = null; }
    };
    const onTeleport = (e: Event) => { const d = (e as CustomEvent<{ x: number; y: number }>).detail; player.x = d.x; player.y = d.y; target = null; };
    window.addEventListener('arena:teleport', onTeleport);
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKeyUp); window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointerdown', onPointer);

    const moveActor = (a: Actor, dx: number, dy: number, dt: number, speed: number, collide = true) => {
      const len = Math.hypot(dx, dy);
      if (len < 0.01) { a.moving = false; return false; }
      const sx = (dx / len) * speed * dt, sy = (dy / len) * speed * dt;
      let moved = false;
      if (!collide || !blocked(a.x + sx, a.y)) { a.x += sx; moved = true; }
      if (!collide || !blocked(a.x, a.y + sy)) { a.y += sy; moved = true; }
      a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      a.moving = moved; if (moved) a.phase += dt * speed / 9;
      return moved;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const g = useGame.getState(); const hud = useHud.getState();
      const paused = !!g.panel;

      // --- player movement ---
      if (!paused) {
        let dx = 0, dy = 0;
        if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
        if (keys.has('arrowright') || keys.has('d')) dx += 1;
        if (keys.has('arrowup') || keys.has('w')) dy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) dy += 1;
        if (hud.input.jx || hud.input.jy) { dx = hud.input.jx; dy = hud.input.jy; target = null; pending = null; }
        if (dx || dy) moveActor(player, dx, dy, dt, SPEED);
        else if (target) {
          const tx = target.x - player.x, ty = target.y - player.y; const d = Math.hypot(tx, ty);
          if (pending) { const n = nearest(); if (n && n.id === pending.id) { interact(pending); } }
          if (target && d < 4) { target = null; player.moving = false; }
          else if (target && !moveActor(player, tx, ty, dt, SPEED)) { target = null; }
        } else player.moving = false;
      } else player.moving = false;

      if (hud.interactRequest !== lastInteract) { lastInteract = hud.interactRequest; const n = nearest(); if (n && !paused) interact(n); }
      const n = paused ? null : nearest();
      hud.setNear(n ? { id: n.id, label: n.label, kind: n.kind } : null);

      // --- NPCs ---
      for (const a of npcs) {
        const def = NPCS.find(q => q.id === a.id)!;
        const dp = Math.hypot(player.x - a.x, player.y - a.y);
        if (dp < 70) { a.moving = false; const dx = player.x - a.x, dy = player.y - a.y; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); continue; }
        if (a.wait > 0) { a.wait -= dt; a.moving = false; continue; }
        const dx = a.tx - a.x, dy = a.ty - a.y;
        if (Math.hypot(dx, dy) < 3 || !moveActor(a, dx, dy, dt, 40)) {
          const ang = Math.random() * Math.PI * 2, r = Math.random() * def.radius;
          a.tx = a.hx + Math.cos(ang) * r; a.ty = a.hy + Math.sin(ang) * r * 0.7; a.wait = 1.5 + Math.random() * 4;
        }
      }

      // --- camera ---
      const z = Math.max(0.75, Math.min(2, Math.max(vw / 1050, vh / 700)));
      cam.z = z;
      const viewW = vw / z, viewH = vh / z;
      cam.x = Math.max(0, Math.min(WORLD_W - viewW, player.x - viewW / 2));
      cam.y = Math.max(0, Math.min(WORLD_H - viewH, player.y - 20 - viewH / 2));
      if (viewW > WORLD_W) cam.x = (WORLD_W - viewW) / 2;
      if (viewH > WORLD_H) cam.y = (WORLD_H - viewH) / 2;
      const view: Rect = { x: cam.x, y: cam.y, w: viewW, h: viewH };

      // --- draw ---
      ctx.save();
      ctx.fillStyle = '#7fbf5b'; ctx.fillRect(0, 0, vw, vh);
      ctx.scale(z, z); ctx.translate(-Math.round(cam.x * z) / z, -Math.round(cam.y * z) / z);
      drawGround(ctx, view, now);
      drawTraffic(ctx, now);

      // mission marker target
      const mission = MISSIONS.find(m => !g.flags[m.flag]);
      const missionNpc = mission?.npc;

      type D = { y: number; draw: () => void };
      const list: D[] = [];
      const highlightDoor = n && n.kind === 'spot' && n.id.startsWith('door_') ? n.id.slice(5) : '';
      for (const b of BUILDINGS) if (b.x < view.x + view.w + 40 && b.x + b.w > view.x - 40 && b.y - 60 < view.y + view.h && b.y + b.h > view.y) list.push({ y: b.y + b.h, draw: () => drawBuilding(ctx, b, highlightDoor === b.id) });
      for (const p of PROPS) if (p.x > view.x - 120 && p.x < view.x + view.w + 120 && p.y > view.y - 20 && p.y < view.y + view.h + 140) list.push({ y: p.kind === 'pond' ? p.y - 40 : p.y, draw: () => drawProp(ctx, p, now) });
      for (const a of npcs) {
        const def = NPCS.find(q => q.id === a.id)!;
        list.push({ y: a.y, draw: () => {
          drawCharacter(ctx, def.look, a.x, a.y, a.dir, a.phase, a.moving, def.id);
          nameTag(ctx, def.name, a.x, a.y - 54, '#3d1499');
          if (missionNpc === def.id) marker(ctx, a.x, a.y - 74, now);
        } });
      }
      list.push({ y: player.y, draw: () => {
        drawCharacter(ctx, { ...g.look, outfit: g.outfit }, player.x, player.y, player.dir, player.phase, player.moving, 'player');
        nameTag(ctx, g.profile.first || 'You', player.x, player.y - 54, '#f29200');
      } });
      list.sort((a, b) => a.y - b.y);
      for (const d of list) d.draw();

      // target ring
      if (target) { ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(target.x, target.y, 10 + Math.sin(now / 150) * 2, 5, 0, 0, 7); ctx.stroke(); }
      // place marker for mission or chosen waypoint
      const wp = hud.waypoint;
      if (wp) marker(ctx, wp.x, wp.y - 40, now, '#0ba4db');
      ctx.restore();

      // off-screen waypoint arrow
      if (wp) {
        const sx = (wp.x - cam.x) * z, sy = (wp.y - cam.y) * z;
        if (sx < 0 || sy < 0 || sx > vw || sy > vh) edgeArrow(ctx, sx, sy, vw, vh, wp.label);
        if (Math.hypot(wp.x - player.x, wp.y - player.y) < 60) hud.setWaypoint(null);
      }

      // persist position every 2s
      if (now > saveAt) { saveAt = now + 2000; useGame.setState({ pos: { x: Math.round(player.x), y: Math.round(player.y) } }); g.tick(); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('arena:teleport', onTeleport);
      window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointer);
      useGame.setState({ pos: { x: Math.round(player.x), y: Math.round(player.y) } });
    };
  }, []);

  return <canvas ref={ref} className="world-canvas" aria-label="Career Arena world" />;
}

function nameTag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string) {
  ctx.font = '700 10px "Trebuchet MS", system-ui, sans-serif';
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 8, w, 15, 7); ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y);
}
function marker(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, color = '#f29200') {
  const b = Math.sin(t / 220) * 3;
  ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + 10 + b); ctx.lineTo(x - 9, y - 4 + b); ctx.arc(x, y - 6 + b, 9, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, y - 6 + b);
}
function edgeArrow(ctx: CanvasRenderingContext2D, sx: number, sy: number, vw: number, vh: number, label: string) {
  const cx = vw / 2, cy = vh / 2; const ang = Math.atan2(sy - cy, sx - cx);
  const m = 46; const ex = Math.max(m, Math.min(vw - m, sx)), ey = Math.max(m + 70, Math.min(vh - m - 40, sy));
  ctx.save(); ctx.translate(ex, ey);
  ctx.fillStyle = 'rgba(11,164,219,0.95)'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.fill();
  ctx.rotate(ang); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-5, -7); ctx.lineTo(-5, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = '700 11px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3;
  ctx.strokeText(label, ex, ey + 30); ctx.fillText(label, ex, ey + 30);
}
