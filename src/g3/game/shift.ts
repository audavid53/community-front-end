import * as THREE from 'three';
import { create } from 'zustand';
import type { Action } from '../../game/types';
import { sfx } from '../../game/sfx';
import { engine, Mover, type Spot } from '../core/engine';
import { Kit } from '../core/kit';
import { STATIONS, type Branch, type StationId } from '../world/interiors';
import { icon } from '../ui/icons';
import { CAST, child, passer } from './cast';
import { KINDS, SHIFTS, type Item, type Kind, type Shift } from './education';
import { bubble } from './script';
import { ACTION_SKILL, energyCost, fitOf, pace, useG, useUI } from './state';

export interface Report { shift: Shift; stars: number; served: number; lost: number; pay: number; rep: number; trust: number; drains: { action: Action; energy: number }[]; failed: boolean; why: string; first: boolean }
interface S { on: Shift | null; t: number; total: number; served: number; lost: number; points: number; max: number; tray: Item[]; slots: number; coffees: number; left: number; burnt: boolean; report: Report | null; quit: () => void; /** A snapshot of who is waiting for what, for tests and hints. */ peek: () => { seat: number; want: Kind; left: number; given: boolean; by: string | null }[]; todo: () => number }
export const useShift3 = create<S>()(() => ({ on: null, t: 0, total: 1, served: 0, lost: 0, points: 0, max: 1, tray: [], slots: 3, coffees: 3, left: 0, burnt: false, report: null, quit: () => {}, peek: () => [], todo: () => 0 }));
export const STAR_AT = [0.45, 0.65, 0.82];
export const MAX_LOST = 3;

interface Guest { m: Mover; seat: number; wants: Kind[]; hearts: number; max: number; state: 'in' | 'wait' | 'out'; given: boolean; by: string | null; bub: ReturnType<typeof bubble> | null; drawn: string; got: number; asked?: number }
type Job = { st: StationId } | { guest: Guest };
const ITEM_COLOR: Record<Item, string> = { form: '#ffffff', book: '#2f7dd1', draft: '#ffe08a', notes: '#cfe8ff', script: '#e9e6df', marked: '#bfe8cf', broken: '#5b5a66', tablet: '#6fd0ef' };
const MADE: Partial<Record<Kind, Item>> = { enrol: 'form', book: 'book', pack: 'notes', grade: 'marked', tablet: 'tablet' };

function stack(items: Item[]) { const k = new Kit(); k.box(0, 0, 0, 0.44, 0.03, 0.34, '#7a4a2a'); items.forEach((it, i) => k.box(((i * 7) % 3 - 1) * 0.02, 0.03 + i * 0.08, 0, 0.34, 0.075, 0.26, ITEM_COLOR[it], { ry: ((i * 5) % 3 - 1) * 0.12 })); return k.build(); }

/** One shift: people arrive, ask, wait and leave happy or angry. Resolves when it is over. */
export function runShift(level: Branch, shift: Shift, covers: (Kind | null)[]): Promise<Report> {
  const G = useG.getState; const g0 = G(); const tools = g0.tools; const pl = engine.player; const oldSpots = level.spots, oldDist = level.dist;
  const seats = level.seats.filter(s => !s.extra || tools.room); level.extra.visible = !!tools.room; level.dist = tools.room ? 29 : 27; level.tall = 1.7;
  const guests: Guest[] = []; const tray: Item[] = []; const slots = tools.tray ? 4 : 3; let spawned = 0, next = 1.5, t = 0, served = 0, lost = 0, points = 0, coffees = 3, over = false, busy: { left: number; total: number; end: () => void; at: THREE.Vector3; label: string } | null = null;
  const printer = { queue: 0, left: 0, ready: 0 }; const drains = new Map<Action, number>(); let jobs: Job[] = []; let burnt = false;
  const kinds = Object.keys(shift.kinds) as Kind[]; const bag = kinds.flatMap(k => Array(shift.kinds[k]!).fill(k) as Kind[]); const active = new Set<StationId>(['coffee']); for (const k of kinds) { const s = KINDS[k].station; if (s) active.add(s); if (k === 'pack') active.add('printer'); }
  let deck: Kind[] = []; const draw = () => { if (!deck.length) deck = [...bag].sort(() => Math.random() - 0.5); return deck.pop()!; };
  const push = () => useShift3.setState({ t, served, lost, points, tray: [...tray], coffees, left: shift.n - served - lost, burnt }); const setTray = () => { pl.p.hold(tray.length ? stack(tray) : null); push(); };
  const take = (i: Item) => { const n = tray.indexOf(i); if (n < 0) return false; tray.splice(n, 1); setTray(); return true; };

  const spend = (a: Action, base: number) => { const c = energyCost(a, base); drains.set(a, (drains.get(a) ?? 0) + c); G().addEnergy(-c, true); };
  const speedOf = (a: Action) => (1 - 0.12 * G().skills[ACTION_SKILL[a]]) / pace() * (fitOf(a) === 'stretch' ? 1.25 : fitOf(a) === 'perfect' ? 0.85 : 1);
  const work = (label: string, secs: number, a: Action | null, cost: number, at: THREE.Vector3, end: () => void) => { pl.stop(); if (a) spend(a, cost); const total = a ? secs * speedOf(a) : secs; busy = { left: total, total, at, label, end }; pl.locked = true; pl.p.play(a === 'care' || a === 'persuade' || a === 'lead' ? 'talk' : a === 'fix' ? 'interact' : 'work'); };

  // ---------- floating tags on stations ----------
  const tags = new Map<StationId, ReturnType<typeof bubble>>();
  for (const id of active) { const s = STATIONS[id]; const ic = { front: 'form', shelf: 'book', studio: 'draft', printer: 'notes', marking: 'marked', bench: 'tool', coffee: 'coffee', board: 'class' }[id]; tags.set(id, bubble(`${icon(ic, 26)}<b>${s.name}</b><i></i>`, () => new THREE.Vector3(s.tag.x, s.tagY, s.tag.z), 'g3-tag', () => queue({ st: id }))); }

  // ---------- what happens at each place ----------
  const full = () => { if (tray.length < slots) return false; engine.popPlayer('Hands full', 'bad'); sfx.fail(); return true; };
  const doStation = (id: StationId) => {
    const s = STATIONS[id], at = new THREE.Vector3(s.tag.x, s.tagY + 0.2, s.tag.z); pl.p.face(s.face.x, s.face.z);
    const get = (i: Item) => () => { tray.push(i); sfx.pop(); setTray(); };
    switch (id) {
      case 'front': if (!full()) work('Filling the form', 1.3, 'connect', 1.6, at, get('form')); break;
      case 'shelf': if (!full()) work('Finding the book', 0.9, 'organise', 1.3, at, get('book')); break;
      case 'studio': if (!full()) work('Writing notes', tools.laptop ? 1.8 : 2.6, 'create', 3, at, get('draft')); break;
      case 'printer': {
        let did = false; while (printer.ready && tray.length < slots) { printer.ready--; tray.push('notes'); did = true; } while (take('draft')) { printer.queue++; did = true; } if (did) { sfx.pop(); setTray(); } else engine.popPlayer(printer.queue ? 'Still printing' : printer.ready ? 'Hands full' : 'Needs a draft', 'bad'); break;
      }
      case 'marking': if (tray.includes('script')) work('Marking', 2.2, 'analyse', 2.8, at, () => { take('script'); tray.push('marked'); sfx.success(); setTray(); if (tray.includes('script')) jobs.unshift({ st: 'marking' }); }); else engine.popPlayer('Collect a script first', 'bad'); break;
      case 'bench': if (tray.includes('broken')) work('Repairing', 2.5, 'fix', 3, at, () => { take('broken'); tray.push('tablet'); sfx.success(); setTray(); if (tray.includes('broken')) jobs.unshift({ st: 'bench' }); }); else engine.popPlayer('Collect a tablet first', 'bad'); break;
      case 'coffee': if (coffees <= 0) engine.popPlayer('Coffee is finished', 'bad'); else { coffees--; push(); work('Coffee break', 2, null, 0, at, () => { burnt = false; G().addEnergy(tools.coffee ? 24 : 15); sfx.success(); push(); }); } break;
      case 'board': { const group = guests.filter(g => g.state === 'wait' && g.wants[0] === 'class' && !g.by); if (!group.length) { engine.popPlayer('Nobody is waiting for a class', 'bad'); break; } group.forEach(g => (g.by = 'you')); work(`Teaching ${group.length}`, tools.board ? 2.2 : 3.6, 'lead', 4.5, at, () => group.forEach(g => { g.by = null; fulfil(g, 'you'); })); }
    }
  };
  const doGuest = (g: Guest) => {
    if (g.state !== 'wait') return; const k = g.wants[0], at = new THREE.Vector3(g.m.p.pos.x, 2.1, g.m.p.pos.z); pl.p.face(g.m.p.pos.x, g.m.p.pos.z); if (!k) return;
    if (g.by && g.by !== 'you') { engine.popPlayer('Your colleague has this one', 'gold'); return; }
    if (k === 'question') return work('Explaining', 2.4, 'care', 2.6, at, () => fulfil(g, 'you')); if (k === 'pitch') return work('Talking it through', 2.8, 'persuade', 3, at, () => fulfil(g, 'you'));
    if (k === 'class') { engine.popPlayer('Teach from the board', 'gold'); return; }
    if ((k === 'grade' || k === 'tablet') && !g.given) { if (full()) return; g.given = true; tray.push(k === 'grade' ? 'script' : 'broken'); g.hearts = Math.min(g.max, g.hearts + g.max * 0.16); sfx.pop(); setTray(); return; }
    const need = MADE[k]!; if (take(need)) fulfil(g, 'you'); else { engine.popPlayer(`Needs: ${KINDS[k].how}`, 'bad'); }
  };
  const fulfil = (g: Guest, by: string) => {
    if (g.state !== 'wait') return; const h = Math.max(1, Math.ceil((g.hearts / g.max) * 5)); g.got += h; g.wants.shift(); g.given = false; g.by = null; const at = new THREE.Vector3(g.m.p.pos.x, 2.3, g.m.p.pos.z);
    if (g.wants.length) { g.hearts = Math.min(g.max, g.hearts + g.max * 0.35); sfx.pop(); engine.pop('Next...', at, 'gold'); return; }
    served++; points += Math.max(1, Math.round(g.got / (g.asked ?? 1))); sfx.coin(); engine.pop(h >= 4 ? 'Thank you!' : h >= 2 ? 'Thanks' : 'Finally...', at, h >= 2 ? 'good' : 'gold'); if (by !== 'you') engine.pop(CAST[by].name, at, 'gold'); leave(g, true); push();
  };
  const leave = (g: Guest, happy: boolean) => { g.state = 'out'; g.bub?.off(); g.bub = null; g.m.locked = false; g.m.p.group.position.y = 0; const s = seats[g.seat]; g.m.put(s.stand); g.m.idleClip = 'idle'; g.m.speed = happy ? 2 : 2.8; g.m.go(level.door, () => { level.root.remove(g.m.p.group); level.people = level.people.filter(p => p !== g.m); guests.splice(guests.indexOf(g), 1); }); };

  // ---------- the player's to-do queue ----------
  const queue = (j: Job) => { if (over || jobs.length > 5) return; sfx.tap(); jobs.push(j); marks(); };
  const marks = () => { tags.forEach((tg, id) => { const n = jobs.findIndex(j => 'st' in j && j.st === id); tg.el.querySelector('i')!.textContent = n >= 0 ? String(n + 1) : ''; }); };
  let current: Job | null = null;
  const placeOf = (j: Job) => ('st' in j ? STATIONS[j.st].at : seats[j.guest.seat].stand);
  const arrive = () => { const j = current!; current = null; if ('st' in j) doStation(j.st); else doGuest(j.guest); marks(); };
  const spots: Spot[] = [...active].map(id => ({ id, pos: () => STATIONS[id].at, r: 1, label: STATIONS[id].name, on: () => !busy && !over, act: () => { jobs = []; current = null; pl.stop(); doStation(id); } }));
  seats.forEach((s, i) => { const who = () => guests.find(g => g.seat === i && g.state === 'wait'); spots.push({ id: 'seat' + i, pos: () => s.stand, r: 1.1, label: () => { const g = who(); return g?.wants[0] ? KINDS[g.wants[0]].name : ''; }, on: () => !busy && !over && !!who(), act: () => { jobs = []; current = null; pl.stop(); doGuest(who()!); } }); });
  level.spots = spots;
  level.tap = p => {
    if (over) return true; let best: Job | null = null, bd = 1.45;
    for (const id of active) { const s = STATIONS[id]; for (const q of [s.at, s.tag, s.face]) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = { st: id }; } } }
    for (const g of guests) if (g.state === 'wait') { const q = seats[g.seat].at; const d = Math.min(Math.hypot(q.x - p.x, q.z - p.z), Math.hypot(q.x - p.x - 0.8, q.z - p.z - 0.8)); if (d < bd) { bd = d; best = { guest: g }; } }
    if (best) { queue(best); return true; } if (!busy) { jobs = []; current = null; marks(); } return !!busy;
  };

  // ---------- colleagues ----------
  interface Mate { id: string; m: Mover; kind: Kind | null; wait: number; g: Guest | null }
  const mates: Mate[] = (['uche', 'ngozi'] as const).slice(0, covers.length).map((id, i) => { const m = new Mover(CAST[id].look, level.colleague[i], level.nav); m.speed = 2.5; level.root.add(m.p.group); level.people.push(m); return { id, m, kind: covers[i], wait: 1, g: null }; });
  const mateWork = (x: Mate, secs: number) => new Promise<void>(r => { x.m.locked = true; x.m.p.play('work'); x.wait = secs; mateDone.set(x, r); }); const mateDone = new Map<Mate, () => void>();
  const mateRun = async (x: Mate) => {
    const g = x.g!, k = x.kind!; const bail = () => g.state !== 'wait' || over; const st = KINDS[k].station; const S = seats[g.seat].stand;
    const at = async (p: { x: number; z: number }, face: { x: number; z: number }) => { await x.m.goAsync(p); x.m.p.face(face.x, face.z); };
    if (k === 'grade' || k === 'tablet') { await at(S, g.m.at); await mateWork(x, 0.4); }
    if (!bail() && st) { await at(STATIONS[st].at, STATIONS[st].face); await mateWork(x, k === 'book' ? 1.4 : k === 'enrol' ? 2 : k === 'class' ? 5 : 3.6); }
    if (!bail() && k === 'pack') { await at(STATIONS.printer.at, STATIONS.printer.face); await mateWork(x, 2.4); }
    if (!bail() && k !== 'class') { x.m.p.hold(st ? stack([MADE[k] ?? 'form']) : null); await at(S, g.m.at); x.m.p.hold(null); await mateWork(x, st ? 0.3 : 3.6); }
    if (!bail()) { if (k === 'class') guests.filter(q => q.state === 'wait' && q.wants[0] === 'class').forEach(q => fulfil(q, x.id)); else fulfil(g, x.id); } if (g.by === x.id) g.by = null; x.g = null; x.wait = 0.8;
  };

  return new Promise<Report>(resolve => {
    const finish = (why: string) => {
      if (over) return; over = true; engine.frozen = true; busy = null; useUI.setState({ hold: null }); pl.locked = false; pl.stop(); pl.p.hold(null);
      const max = shift.n * 5, r = points / max; const failed = !!why || r < STAR_AT[0]; const stars = failed ? 0 : r >= STAR_AT[2] ? 3 : r >= STAR_AT[1] ? 2 : 1; const g = G(); const first = !g.stars[shift.id];
      const trustUp = failed ? -12 : stars * 4 - lost * 3; const pay = Math.round((served * (520 + shift.id * 70) * (failed ? 0.5 : 0.8 + stars * 0.2) * (0.75 + g.trust / 200)) / 50) * 50; const rep = failed ? -6 : stars * 6 - lost * 2;
      const gain = Math.max(0, stars - (g.stars[shift.id] ?? 0)); useG.setState({ stars: { ...g.stars, [shift.id]: Math.max(stars, g.stars[shift.id] ?? 0) }, points: g.points + gain, served: g.served + served, trust: Math.max(0, Math.min(100, g.trust + trustUp)), money: g.money + pay }); G().addRep(rep);
      const report: Report = { shift, stars, served, lost, pay, rep, trust: trustUp, failed, first, why: why || (failed ? 'Too many people waited too long.' : ''), drains: [...drains].map(([action, energy]) => ({ action, energy })).sort((a, b) => b.energy - a.energy) };
      if (failed) sfx.fail(); else sfx.success();
      useShift3.setState({ report }); useUI.getState().open({ kind: 'report' });
      // tidy up
      guests.forEach(q => { q.bub?.off(); level.root.remove(q.m.p.group); }); mates.forEach(x => level.root.remove(x.m.p.group)); level.people = level.people.filter(p => !guests.some(q => q.m === p) && !mates.some(x => x.m === p)); tags.forEach(x => x.off()); level.spots = oldSpots; level.tap = undefined; level.update = undefined; level.dist = oldDist; level.tall = undefined; useShift3.setState({ on: null, tray: [] }); resolve(report);
    };
    useShift3.setState({ on: shift, t: 0, total: shift.n * shift.gap + 25, served: 0, lost: 0, points: 0, max: shift.n * 5, tray: [], slots, coffees, left: shift.n, burnt: false, report: null, quit: () => finish('You left in the middle of the shift.'), peek: () => guests.filter(g => g.state === 'wait').map(g => ({ seat: g.seat, want: g.wants[0], left: g.hearts, given: g.given, by: g.by })), todo: () => jobs.length + (busy || current ? 1 : 0) });
    level.update = dt => {
      if (over || engine.frozen) return; t += dt; next -= dt;
      if (printer.queue) { printer.left += dt * (tools.printer ? 2 : 1); if (printer.left >= 4) { printer.left = 0; printer.queue--; printer.ready++; sfx.pop(); } }
      const pt = tags.get('printer'); if (pt) { pt.el.style.setProperty('--p', String(printer.queue ? printer.left / 4 : 0)); pt.el.classList.toggle('ready', printer.ready > 0); pt.el.classList.toggle('run', printer.queue > 0); }
      // arrivals
      const freeSeats = seats.map((_, i) => i).filter(i => !guests.some(g => g.seat === i));
      if (spawned < shift.n && next <= 0 && freeSeats.length) {
        const k = draw(); const wants: Kind[] = [k]; if (Math.random() < shift.double) wants.push(k === 'pitch' ? 'enrol' : draw()); const seat = freeSeats[(Math.random() * freeSeats.length) | 0]; const m = new Mover(KINDS[k].kid ? child(spawned + shift.id * 3) : passer(spawned * 3 + shift.id + 20), level.door, level.nav); m.speed = 2.3; level.root.add(m.p.group); level.people.push(m);
        const max = shift.patience * (tools.chairs ? 1.25 : 1) * (0.85 + G().trust / 333); const g: Guest = { m, seat, wants, hearts: max, max, state: 'in', given: false, by: null, bub: null, drawn: '', got: 0, asked: wants.length }; guests.push(g); spawned++; next = shift.gap * (0.75 + Math.random() * 0.5);
        m.go(seats[seat].stand, () => { m.put(seats[seat].at, seats[seat].face); m.locked = true; m.p.play('sit', 0.1); g.state = 'wait'; g.bub = bubble('', () => (g.state === 'wait' ? new THREE.Vector3(m.p.pos.x, 1.95, m.p.pos.z) : null), 'g3-ask', () => queue({ guest: g }), true); });
      } else if (spawned < shift.n && next < 0 && !guests.some(g => g.state !== 'out')) next = 0;
      // patience
      for (const g of [...guests]) if (g.state === 'wait') {
        if (!g.by) g.hearts -= dt; else g.hearts -= dt * 0.35; const f = g.hearts / g.max; const h = Math.max(0, Math.ceil(f * 5)); const n = jobs.findIndex(j => 'guest' in j && j.guest === g); const k = g.wants[0]; const ic = g.given ? (k === 'grade' ? 'marked' : 'tablet') : KINDS[k].icon;
        const key = `${ic}${h}${n}${g.by ?? ''}${g.wants.length}`; if (key !== g.drawn && g.bub) { g.drawn = key; g.bub.el.className = 'g3-ask' + (h <= 1 ? ' angry' : h <= 2 ? ' warn' : '') + (g.by && g.by !== 'you' ? ' taken' : ''); g.bub.el.innerHTML = `${icon(ic, 34)}${g.wants.length > 1 ? '<em>+1</em>' : ''}<span class="hearts">${[0, 1, 2, 3, 4].map(i => `<s class="${i < h ? 'on' : ''}"></s>`).join('')}</span>${n >= 0 ? `<i>${n + 1}</i>` : ''}`; }
        if (g.hearts <= 0) { lost++; sfx.fail(); engine.pop('I can\'t wait any longer!', new THREE.Vector3(g.m.p.pos.x, 2.3, g.m.p.pos.z), 'bad'); leave(g, false); push(); if (lost >= MAX_LOST) { setTimeout(() => finish(`${MAX_LOST} people left without being served, so Mrs Okafor stopped the shift.`), 600); } }
      }
      // player
      if (busy) { busy.left -= dt; useUI.setState({ hold: { label: busy.label, t: 1 - busy.left / busy.total } }); if (busy.left <= 0) { const e = busy.end; busy = null; pl.locked = false; useUI.setState({ hold: null }); e(); } }
      else if (!current && jobs.length) { current = jobs.shift()!; if ('guest' in current && current.guest.state !== 'wait') { current = null; marks(); } else { const p = placeOf(current); const a = pl.at; if (Math.hypot(a.x - p.x, a.z - p.z) < 0.35) arrive(); else pl.go(p, arrive); } }
      else if (current && !pl.path.length && !pl.onArrive) current = null;
      const e = G().energy; if (e <= 0.5 && !burnt) { burnt = true; push(); useUI.getState().banner('Burnt out', 'You can barely move. Get coffee, and hand over the work that drains you.'); sfx.fail(); } else if (burnt && e > 4) { burnt = false; push(); }
      // colleagues
      for (const x of mates) { if (mateDone.has(x)) { x.wait -= dt; if (x.wait <= 0) { const f = mateDone.get(x)!; mateDone.delete(x); x.m.locked = false; f(); } continue; } if (x.g || !x.kind) continue; x.wait -= dt; if (x.wait > 0) continue; const g = guests.filter(q => q.state === 'wait' && q.wants[0] === x.kind && !q.by && !q.given && !jobs.some(j => 'guest' in j && j.guest === q) && !(current && 'guest' in current && current.guest === q)).sort((a, b) => a.hearts - b.hearts)[0]; if (g) { g.by = x.id; x.g = g; void mateRun(x); } }
      if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) push();
      if (spawned >= shift.n && !guests.some(g => g.state !== 'out')) setTimeout(() => finish(''), 500);
    };
    setTray();
  });
}
/** Highest shift the player may take. */
export const unlocked = () => { const s = useG.getState().stars; let n = 1; while (n < SHIFTS.length && (s[n] ?? 0) > 0) n++; return n; };
