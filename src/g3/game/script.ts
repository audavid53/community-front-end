import * as THREE from 'three';
import { engine, type Mover } from '../core/engine';
import type { Pt } from '../core/nav';
import { useUI, useG } from './state';
import { CAST, PLAYERS } from './cast';
import { sfx } from '../../game/sfx';

// Small helpers so the story reads like a script: await say('bello', '...').
export const sleep = (s: number) => new Promise<void>(res => { let t = 0; const f = (dt: number) => { t += dt; if (t >= s) { engine.onFrame = engine.onFrame.filter(x => x !== f); res(); } }; engine.onFrame.push(f); });
export const until = (ok: () => boolean) => new Promise<void>(res => { const f = () => { if (ok()) { engine.onFrame = engine.onFrame.filter(x => x !== f); res(); } }; engine.onFrame.push(f); });

export const me = () => { const g = useG.getState(); return { name: g.name || PLAYERS[g.look].name, look: PLAYERS[g.look].look }; };
export function whoIs(id: string) { if (id === 'you') return me(); if (CAST[id]) return CAST[id]; const p = PLAYERS.find(x => x.name === id); if (p) return { name: p.name, look: p.look };
  const m = engine.level?.people.find(x => x.id === id); return m ? { name: m.name || 'Neighbour', look: m.p.look } : null; }

/** One line of dialogue. Keeps the world still until the player taps on. */
export function say(who: string, text: string, freeze = true) {
  const w = whoIs(who); if (freeze) { engine.frozen = true; engine.player.stop(); }
  return new Promise<void>(res => useUI.setState({ line: { who: w?.name ?? who, face: w ? engine.portrait(w.look) : undefined, text, next: () => { sfx.tap(); useUI.setState({ line: null }); if (freeze) engine.frozen = false; res(); } } }));
}
export function ask(who: string, text: string, choices: string[]) {
  const w = whoIs(who); engine.frozen = true; engine.player.stop();
  return new Promise<number>(res => useUI.setState({ line: { who: w?.name ?? who, face: w ? engine.portrait(w.look) : undefined, text, choices, pick: i => { sfx.tap(); useUI.setState({ line: null }); engine.frozen = false; res(i); } } }));
}
export async function fade(text: string, mid: () => void | Promise<void>, hold = 1.1) { engine.frozen = true; useUI.setState({ fade: text }); await sleep(0.45); await mid(); await sleep(hold); useUI.setState({ fade: null }); engine.frozen = false; await sleep(0.35); }
export const goal = (title: string, items: { text: string; done?: number; of?: number }[] = []) => useUI.setState({ goal: { title, items } });

/** Stand and do something for a moment, with a filling ring. Tired people take longer. */
export async function doing(label: string, secs: number, clip: Parameters<Mover['p']['play']>[0], at?: Pt) {
  const pl = engine.player; engine.frozen = true; pl.stop(); if (at) pl.p.face(at.x, at.z); pl.locked = true; pl.p.play(clip); let t = 0; let beat = 0;
  await new Promise<void>(res => { const f = (dt: number) => { t += dt; beat += dt; if (beat > 0.45) { beat = 0; sfx.work(); } useUI.setState({ hold: { label, t: Math.min(1, t / secs) } }); if (t >= secs) { engine.onFrame = engine.onFrame.filter(x => x !== f); res(); } }; engine.onFrame.push(f); });
  useUI.setState({ hold: null }); pl.locked = false; engine.frozen = false; pl.p.play(pl.idleClip);
}
export const above = (p: Pt, y = 2.1) => new THREE.Vector3(p.x, y, p.z);
export function bubble(html: string, pos: () => THREE.Vector3 | null, cls = 'g3-bub', onTap?: () => void, edge = false) { const el = document.createElement('div'); el.innerHTML = `<div class="${cls}">${html}</div>`; if (onTap) { el.style.pointerEvents = 'auto'; el.onclick = e => { e.stopPropagation(); onTap(); }; } const off = engine.label(el, pos, edge ? 90 : 46, edge); return { el: el.firstElementChild as HTMLElement, off }; }
