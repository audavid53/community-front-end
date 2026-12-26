import * as THREE from 'three';
import { sfx } from '../../game/sfx';
import { engine, Mover, type Spot } from '../core/engine';
import { cash, Pad, v3 } from '../core/juice';
import type { Pt } from '../core/nav';
import { createTown, HUNGRY, PLACES, REPAIRS, type Town } from '../world/town';
import { icon } from '../ui/icons';
import { CAST, PEERS, PLAYERS, passer } from './cast';
import { above, ask, bubble, doing, fade, say, sleep } from './script';
import { energyCost, levelOf, naira, pace, useG, useUI } from './state';

// Life in town: feed people, repair things, host events, and spend time with other players.
export let town: Town; const G = () => useG.getState();
/** The town is open to explore once the opening is over. */ const free = () => ['school', 'job', 'work'].includes(G().chapter);
const HOST = { cost: 15000, energy: 18, people: 3 };
/** true: repairs and events are priced markers you stand on. false: the earlier buttons (tap the sign, then confirm). */
const FLOOR_MARKERS = true;
interface Peer { id: string; m: Mover; home: Pt }
export const peers: Peer[] = []; let hungry: { i: number; m: Mover; bub: ReturnType<typeof bubble> }[] = []; let built = false; let riding: string | null = null; let served: number[] = [];
const PEER_AT: Pt[] = [{ x: -11, z: -1.5 }, { x: 16.5, z: 8.4 }, { x: 43.2, z: 9 }];
export const peerById = (id: string) => peers.find(p => p.id === id)!;

export function getTown() { if (!town) town = createTown(); return town; }

/** Put the player in town with everything that should be there right now. */
export function enterTown(at: Pt, heading = Math.PI / 4) {
  getTown(); if (engine.vehicle) getOut(); engine.setLevel(town, at, heading); useUI.setState({ scene: 'town' }); town.spots = []; hungry.forEach(h => { h.bub.off(); town.root.remove(h.m.p.group); }); town.people = town.people.filter(p => !hungry.some(h => h.m === p)); hungry = [];
  engine.playerSpeed = () => 5.4 * pace(); const g = G();
  if (!built) {
    built = true;
    PEERS.filter(p => p.id !== PLAYERS[g.look].name).slice(0, 3).forEach((p, i) => { const m = new Mover(PLAYERS.find(x => x.name === p.id)!.look, PEER_AT[i], town.nav); m.id = p.id; m.idleClip = i === 1 ? 'talk' : 'idle'; m.p.heading = i * 2; town.root.add(m.p.group); town.people.push(m); peers.push({ id: p.id, m, home: PEER_AT[i] }); });
  }
  for (const p of peers) { bubble(`<b>${p.id}</b><small>practice player</small>`, () => (p.m.p.group.visible ? above(p.m.at, 2.05) : null), 'g3-name'); }
  town.car.visible = g.car !== 'none'; if (g.car !== 'none' && town.car.userData.placed !== true) { town.car.position.set(18.5, 0, -22.3); town.car.rotation.y = Math.PI / 2; town.car.userData.placed = true; }
  for (const r of REPAIRS) town.fixVisual(r.id, g.fixed.includes(r.id));
  town.spots.push(...peers.map<Spot>(p => ({ id: 'peer' + p.id, pos: () => p.m.at, r: 1.9, label: `Talk to ${p.id}`, on: () => free() && riding !== p.id && !useG.getState().group.includes(p.id) || (G().group.includes(p.id) && !engine.vehicle && !riding), act: () => { p.m.stop(); p.m.p.face(engine.playerAt().x, engine.playerAt().z); engine.player.p.face(p.m.at.x, p.m.at.z); useUI.getState().open({ kind: 'peer', id: p.id }); } })));
  town.spots.push(
    { id: 'buka', pos: () => PLACES.buka, r: 2, label: 'Order food', on: () => free() && !engine.vehicle, act: () => useUI.getState().open({ kind: 'food' }) },
    { id: 'home', pos: () => PLACES.home, r: 1.8, label: 'Go home and rest', on: () => free() && !engine.vehicle, act: () => engine.run(() => rest()) },
    { id: 'board', pos: () => PLACES.board, r: 1.8, label: 'Community board', on: () => free() && !engine.vehicle, act: () => useUI.getState().open({ kind: 'board' }) },
    ...(FLOOR_MARKERS ? [] : [{ id: 'host', pos: () => PLACES.stage, r: 1.6, label: () => `Host a free training (${naira(HOST.cost)})`, on: () => free() && !engine.vehicle, act: () => engine.run(() => host()) }]),
    { id: 'car', pos: () => ({ x: town.car.position.x, z: town.car.position.z }), r: 3, label: 'Drive', on: () => G().car !== 'none' && !engine.vehicle && town.car.visible, act: getIn },
  );
  for (const r of REPAIRS) if (!g.fixed.includes(r.id)) {
    const b = bubble(`${icon(r.icon, 28)}`, () => (free() && !G().fixed.includes(r.id) ? above(r.at, 2.6) : null), 'g3-bub', () => engine.moveTo(FLOOR_MARKERS ? markAt(r) : r.at, town.spots.find(s => s.id === r.id) ?? null));
    void b; if (!FLOOR_MARKERS) town.spots.push({ id: r.id, pos: () => r.at, r: 2.4, label: `${r.name} (${naira(r.cost)})`, on: () => free() && !G().fixed.includes(r.id) && !engine.vehicle, act: () => engine.run(() => repair(r.id)) });
  }
  if (FLOOR_MARKERS) layMarkers(); if (free()) spawnHungry(3);
}

// ---------- floor markers: stand still on one to pay for it ----------
interface Marker { id: string; pad: Pad; energy: () => number; go: () => Promise<unknown>; show: () => boolean; /** Why it can't start yet, if it can't. */ block?: () => string | null; left: boolean }
let markers: Marker[] = []; let stood: Pt = { x: 0, z: 0 }, still = 0, note = 0;
const MARK: Record<string, { name: string; at?: Pt }> = { borehole: { name: 'Borehole', at: { x: -15.9, z: 8.1 } }, lamp: { name: 'Street light' }, pothole: { name: 'Pothole' }, bench: { name: 'Bus stop' }, drain: { name: 'Drain' } };
const markAt = (r: { id: string; at: Pt }) => MARK[r.id].at ?? r.at;
function layMarkers() {
  markers.forEach(m => m.pad.off()); useUI.setState({ spending: 0 }); still = 0;
  markers = REPAIRS.filter(r => !G().fixed.includes(r.id)).map<Marker>(r => ({ id: r.id, pad: new Pad(markAt(r), MARK[r.id].name, icon(r.icon, 96), r.cost), energy: () => energyCost('fix', r.energy) * (G().group.length ? 0.55 : 1), go: () => repair(r.id), show: () => !G().fixed.includes(r.id), left: true }));
  markers.push({ id: 'host', pad: new Pad({ x: 53, z: 10.6 }, 'Free training', icon('people', 96), HOST.cost), energy: () => HOST.energy, go: () => host(), show: () => true, block: () => { const n = HOST.people - 1 - followers().length; return n > 0 ? `Invite ${n} more to your group first` : null; }, left: true });
}
/** The money is only taken when the marker is full, so stepping off early costs nothing. */
function tickMarkers(dt: number) {
  const on = engine.level === town && free(), p = engine.playerAt(); still = Math.hypot(p.x - stood.x, p.z - stood.z) < 0.01 && !engine.vehicle ? still + dt : 0; stood = { x: p.x, z: p.z }; note -= dt; let spending = 0;
  for (const m of markers) {
    const d = m.pad; d.o.visible = on && m.show(); if (!d.o.visible) continue; const here = !engine.vehicle && d.inside(p); if (!here) { m.left = true; d.paid = 0; } d.hot = here && m.left; d.tick(dt);
    if (!d.hot || engine.acting || engine.frozen || still < 0.3) continue;
    if (!d.paid) { const g = G(), why = m.block?.() ?? (g.money < d.cost ? `You need ${naira(d.cost - g.money)} more` : g.energy < m.energy() ? 'Too tired. Eat or rest first' : null); if (why) { m.left = false; sfx.fail(); engine.popPlayer(why, 'bad'); continue; } }
    d.paid = Math.min(d.cost, d.paid + (dt * d.cost) / 1.2); spending = d.paid; if (note <= 0) { note = 0.1; void cash(() => v3(engine.playerAt(), 1.25), () => v3(d.at, 0.2), 1, undefined, 0); }
    if (d.paid >= d.cost) { m.left = false; d.paid = 0; spending = 0; engine.run(m.go); }
  }
  if (useUI.getState().spending !== spending) useUI.setState({ spending });
}

function spawnHungry(n: number) {
  for (let k = 0, i = 0; k < n && i < HUNGRY.length; i++) {
    if (served.includes(i) || hungry.some(h => h.i === i)) continue; k++; const m = new Mover(passer(i * 5 + 3), HUNGRY[i], town.nav); m.idleClip = 'idle'; m.p.heading = i; m.id = 'hungry' + i; town.root.add(m.p.group); town.people.push(m);
    const spot: Spot = { id: m.id, pos: () => m.at, r: 1.9, label: () => (G().food ? 'Give a food pack' : 'You have no food packs'), on: () => !engine.vehicle, act: () => engine.run(() => feed(i)) };
    const bub = bubble(icon('food', 30), () => above(m.at, 2.25), 'g3-bub', () => engine.moveTo(m.at, spot)); hungry.push({ i, m, bub }); town.spots.push(spot);
  }
}
const THANKS = ['God bless you. I have not eaten since yesterday.', 'Thank you! I can go back to work now.', 'You remembered us. Thank you.', 'My children will eat tonight.', 'May you never lack.', 'I was about to sell my phone for food. Thank you.'];
async function feed(i: number) {
  const h = hungry.find(x => x.i === i); if (!h) return; const g = G();
  if (!g.food) { await say('you', 'I have nothing to give. Iya Basira sells food packs at the buka.'); return; } if (g.energy < 4) { tired(); return; }
  h.m.p.face(engine.player.at.x, engine.player.at.z); await doing('Sharing food', 0.9, 'interact', h.m.at); useG.setState({ food: g.food - 1, fed: g.fed + 1 }); g.addEnergy(-3); h.bub.off(); h.m.p.play('eat'); h.m.idleClip = 'eat'; sfx.success(); engine.pop('+1 person helped', above(h.m.at, 2.4), 'good'); G().addRep(1); own();
  town.spots = town.spots.filter(s => s.id !== h.m.id); hungry = hungry.filter(x => x !== h); served.push(i); if (served.length > 5) served = served.slice(-3); await say(h.m.id, THANKS[g.fed % THANKS.length], false); setTimeout(() => { h.m.idleClip = 'wave'; }, 4000); void sleep(16).then(() => { town.root.remove(h.m.p.group); town.people = town.people.filter(p => p !== h.m); if (engine.level === town && hungry.length < 2) spawnHungry(2); });
}
async function repair(id: string) {
  const r = REPAIRS.find(x => x.id === id)!; const g = G(); const help = g.group.length; const cost = energyCost('fix', r.energy) * (help ? 0.55 : 1);
  if (g.money < r.cost) { await say('you', `The materials cost ${naira(r.cost)}. I have ${naira(g.money)}.`); return; } if (g.energy < cost) { tired(); return; }
  g.pay(r.cost); followers().forEach((p, i) => { p.m.go({ x: r.at.x + (i ? 1.1 : -1.1), z: r.at.z + 0.6 }, () => { p.m.p.face(r.at.x, r.at.z); p.m.idleClip = 'interact'; }); });
  await doing(help ? 'Working together' : 'Repairing', (help ? 2.6 : 4.2) / pace(), 'fix', { x: r.at.x, z: r.at.z - 1 }); followers().forEach(p => (p.m.idleClip = 'idle')); town.fixVisual(id, true); useG.setState({ fixed: [...G().fixed, id] }); g.addEnergy(-cost); sfx.levelUp(); engine.pop(`+${r.rep} people helped`, above(r.at, 2.6), 'good'); G().addRep(r.rep); own(); await say(town.walkers[0].id, r.thanks);
}
const own = () => { if (G().chapter === 'work') useG.setState({ ownGood: G().ownGood + 1 }); };
const tired = () => { sfx.fail(); void say('you', 'I am too tired for this. I need food, rest, or good company.'); };

// ---------- a free training at the community hall ----------
async function host() {
  const g = G(); const f = followers(); if (f.length < HOST.people - 1) { await say('you', `One person can't host this alone. I should invite ${HOST.people - 1 - f.length} more to my group first. Talk to the other players.`); return; }
  if (g.money < HOST.cost) { await say('you', `Chairs, sound and snacks cost ${naira(HOST.cost)}. I have ${naira(g.money)}.`); return; } if (g.energy < HOST.energy) { tired(); return; }
  g.pay(HOST.cost); let crowd = Math.min(8, 4 + levelOf(g.rep)); const pl = engine.player; const people: Mover[] = [];
  await fade('Word goes round town...', async () => { pl.put({ x: 48.7, z: 8.6 }, 0); for (let i = 0; i < crowd; i++) { const c = town.chairs[i], m = new Mover(passer(i + 60), c, town.nav); m.put(c, Math.PI); m.locked = true; m.p.play('sit'); town.root.add(m.p.group); town.people.push(m); people.push(m); } f.forEach((p, i) => { p.m.stop(); p.m.put({ x: 45.4 + i * 6.6, z: 9.3 }, i ? -0.6 : 0.6); }); engine.focus = () => new THREE.Vector3(48.6, 1, 10); engine.focusDist = 19; });
  pl.locked = true; pl.p.play('talk'); let mood = 0; const react = (good: boolean) => { mood += good ? 1 : 0; people.forEach((m, i) => { if (good && i % 2 === 0) engine.pop('♥', above(m.at, 2), 'good'); if (!good && i % 3 === 0) engine.pop('...', above(m.at, 2), 'bad'); }); (good ? sfx.success : sfx.fail)(); };
  const a = await ask(town.walkers[2].id, 'We came because it is free. But what will we learn that helps us this week?', ['How to price what you sell so you stop losing money', 'My life story, from the beginning', 'A long list of rules for success']); react(a === 0); pl.p.play('talk'); await sleep(0.8);
  const b = await ask(town.walkers[3].id, 'I am at the back. I did not understand that part.', ['Say it again, louder', 'Use her own stall as the example and work it out together', 'Tell her to ask a friend later']); react(b === 1); pl.p.play('talk'); await sleep(0.8);
  const c = await ask(town.walkers[4].id, 'So what happens after today?', ['Nothing, that is all', 'Everyone pairs up and checks on each other next week', 'You can pay me for part two']); react(c === 1); g.addEnergy(-HOST.energy); const rep = crowd + mood * 4; engine.popPlayer(`+${rep} people helped`, 'good'); G().addRep(rep); useG.setState({ trained: G().trained + 1 }); own(); people.forEach(m => m.p.play('sittalk')); await sleep(1.4); pl.locked = false; engine.focus = null; engine.focusDist = null;
  await say('you', mood === 3 ? `${crowd} people came, and every one of them left with something to use.` : mood ? `${crowd} people came. Some of them will use this. Next time I'll start with their problem, not mine.` : 'They came, but I talked past them. Next time, start with what they need.');
  await fade('', () => { people.forEach(m => { town.root.remove(m.p.group); }); town.people = town.people.filter(p => !people.includes(p)); }, 0.3);
}

// ---------- food, rest and company ----------
export async function eat(kind: 'snack' | 'meal' | 'packs', withId?: string) {
  const cost = kind === 'snack' ? 600 : kind === 'meal' ? 1500 : 6000; if (!G().pay(cost)) { sfx.fail(); return; } useUI.getState().open(null);
  if (kind === 'packs') { useG.setState({ food: G().food + 4 }); sfx.coin(); return; }
  await fade('', () => { engine.player.put({ x: 10.5, z: 5.8 }, Math.PI / 2); engine.player.locked = true; engine.player.p.play('sit', 0); if (withId) { const p = peerById(withId); p.m.stop(); p.m.put({ x: 12.5, z: 5.8 }, -Math.PI / 2); p.m.locked = true; p.m.p.play('sittalk', 0); } }, 0.2); await sleep(2.4); G().addEnergy((kind === 'snack' ? 14 : 30) * (withId ? 1.5 : 1)); sfx.success(); await sleep(1);
  engine.player.locked = false; engine.player.put({ x: 9.8, z: 7.6 }, 0); if (withId) { const p = peerById(withId); p.m.locked = false; p.m.put({ x: 12.6, z: 7.6 }, 0); bond(withId, 18); await say(withId, 'Food tastes better with company. I feel lighter already.'); }
}
export async function rest(withId?: string) {
  useUI.getState().open(null); await fade(withId ? `You and ${withId} talk until late, then sleep well.` : 'You sleep until morning.', () => { useG.setState({ energy: withId ? 100 : Math.max(85, G().energy) }); if (engine.vehicle) getOut(); engine.player.put({ x: PLACES.home.x + 0.6, z: PLACES.home.z + 1.4 }, 0); if (withId) { bond(withId, 15); peerById(withId).m.put({ x: PLACES.home.x + 2, z: PLACES.home.z + 1.6 }, 0); } }, 1.4);
}
export const bond = (id: string, n: number) => useG.setState({ bond: { ...G().bond, [id]: Math.min(100, (G().bond[id] ?? 10) + n) } });
export const followers = () => peers.filter(p => G().group.includes(p.id));

/** What you can ask another player to do, and whether they say yes. */
export const INVITES: { id: string; label: string; icon: string; need: number; why: string; show?: () => boolean }[] = [
  { id: 'eat', label: 'Eat together', icon: 'food', need: 0, why: 'More energy than eating alone. You pay ₦3,000.' },
  { id: 'group', label: 'Join my group', icon: 'people', need: 20, why: 'They follow you. Repairs cost less energy together.' },
  { id: 'ride', label: 'Ride with me', icon: 'car', need: 15, why: 'You both recover energy while you drive.', show: () => G().car !== 'none' },
  { id: 'home', label: 'Come to my place', icon: 'home', need: 35, why: 'Rest fully and grow closer.' },
  { id: 'recommend', label: 'Recommend me for a job', icon: 'brief', need: 45, why: 'A recommendation counts in your application.', show: () => ['job', 'work'].includes(G().chapter) },
  { id: 'work', label: 'Help at my next shift', icon: 'tool', need: 50, why: 'They cover one kind of work for one shift.', show: () => G().chapter === 'work' },
];
export async function invite(id: string, what: string) {
  const g = G(), b = g.bond[id] ?? 10, inv = INVITES.find(x => x.id === what)!, p = peerById(id); useUI.getState().open(null);
  if (what === 'group' && g.group.includes(id)) { useG.setState({ group: g.group.filter(x => x !== id) }); p.m.go(p.home); await say(id, 'No problem. You know where to find me.'); return; }
  if (b < inv.need) { await say(id, ['We just met. Let us talk or eat together first.', 'Maybe when I know you better.', 'Ask me again another day.'][(b + inv.need) % 3]); return; }
  switch (what) {
    case 'eat': if (g.money < 3000) { await say(id, 'Ah, you want to eat on credit? When you have money, call me.'); return; } g.addMoney(-1500); void eat('meal', id); break;
    case 'group': useG.setState({ group: [...g.group, id] }); await say(id, 'I am in. Where are we going?'); break;
    case 'ride': if (engine.vehicle) break; riding = id; p.m.p.group.userData.hidden = true; await say(id, 'Nice ride! Drive, let us gist.'); getIn(); break;
    case 'home': void rest(id); break;
    case 'recommend': if (!g.recommended.includes(id)) useG.setState({ recommended: [...g.recommended, id] }); await say(id, 'I have seen how you treat people. I will tell BrightPath myself.'); break;
    case 'work': useG.setState({ helper: id }); await say(id, 'One shift. You owe me jollof after.'); break;
  }
}
export async function chat(id: string) { useUI.getState().open(null); const d = PEERS.find(p => p.id === id)!; await say(id, d.line); const c = await ask(id, 'And you? What work do you lose track of time doing?', ['Helping people directly', 'Making or fixing things', 'Honestly, I am still finding out']); bond(id, 14); G().addEnergy(5); await say(id, c === 2 ? 'That is an honest answer. Most people here are still finding out.' : 'Keep that in mind when you look for a job.'); }

// ---------- driving ----------
export function getIn() { const c = town.car; engine.vehicle = { obj: c, heading: c.rotation.y, v: 0 }; engine.player.stop(); engine.player.p.group.visible = false; engine.player.locked = false; sfx.door(); for (const f of followers()) f.m.p.group.userData.hidden = true; }
export function getOut() { if (!engine.vehicle) return; const c = town.car, h = c.rotation.y; engine.vehicle = null; engine.driveTo = null; const side = town.nav.slide({ x: c.position.x + Math.cos(h) * 1.7, z: c.position.z - Math.sin(h) * 1.7 }, 0, 0); engine.player.put(side, h); engine.player.p.group.visible = true; sfx.door(); const back = [...followers(), ...(riding ? [peerById(riding)] : [])]; back.forEach((f, i) => { f.m.p.group.userData.hidden = false; f.m.put(town.nav.slide({ x: side.x + 0.9 + i * 0.8, z: side.z + 0.8 }, 0, 0)); }); if (riding) { bond(riding, 14); riding = null; } }

/** Each frame in town: company gives energy back, groups follow, prompts stay right. */
export function lifeTick(dt: number) {
  tickMarkers(dt);
  if (engine.level !== town || !built) { if (useUI.getState().compass) useUI.setState({ compass: 0 }); return; } const g = G(); const at = engine.playerAt(); const near = peers.filter(p => p.m.p.group.visible && Math.hypot(p.m.p.pos.x - at.x, p.m.p.pos.z - at.z) < 4.2).length + (riding ? 2 : 0) + (engine.vehicle ? followers().length : 0);
  if (free() && near && g.energy < 100 && !engine.frozen) g.addEnergy(dt * 0.45 * Math.min(3, near), true); if (useUI.getState().compass !== near) useUI.setState({ compass: near });
  if (!engine.vehicle) followers().forEach((f, i) => { const d = Math.hypot(f.m.p.pos.x - at.x, f.m.p.pos.z - at.z); if (d > 3.2 + i && !f.m.locked && (!f.m.path.length || Math.random() < dt * 2)) { f.m.speed = d > 8 ? 6 : 4.8; f.m.go({ x: at.x + (i ? 1.3 : -1.3), z: at.z + 1.2 }); } else if (d < 2 && f.m.path.length) f.m.stop(); });
}
export { CAST };
