import * as THREE from 'three';
import { sfx } from '../../game/sfx';
import { engine, Mover } from '../core/engine';
import { guideTo } from '../core/guide';
import { bundle, cash, Crowd, fly, HeadBar, pack, Pad, pile, v3 } from '../core/juice';
import { Kit } from '../core/kit';
import type { Pt } from '../core/nav';
import { PLACES } from '../world/town';
import { icon } from '../ui/icons';
import { CAST, CREW, passer, PLAYERS } from './cast';
import { enterTown, peers, town } from './life';
import { bubble, above, fade, goal, say, sleep, until } from './script';
import { LEVELS, useG, useUI } from './state';

// The first two minutes. Two short lessons in how to play, and in why it is worth playing:
// feed four tired people with borrowed money, then help thirty at once.

const G = () => useG.getState(), set = useG.setState; const at = (x: number, z: number): Pt => ({ x, z });
export const GIFT = 50000, PACK = 2500;
const CREW_AT: [number, number, number][] = [[-51.6, 42.2, 2.2], [-54.6, 40.6, 1.4], [-57.4, 38.4, 1.1], [-54.2, 36.4, 0.6]];
const levelCard = (lv: number, title: string, text: string, btn: string) => new Promise<void>(done => useUI.getState().open({ kind: 'level', lv, title, text, btn, done: () => { useUI.getState().open(null); done(); } }));
/** The bar over the player's head while they are helping: how close the next level is. */
const myBar = () => new HeadBar(() => v3(engine.playerAt(), 2.5), 0, 1.5, '#8f5bff');
const toNext = () => { const r = G().rep, i = LEVELS.findIndex(l => l > r); return (r - LEVELS[i - 1]) / (LEVELS[i] - LEVELS[i - 1]); };
const each = (f: (dt: number) => void) => { engine.onFrame.push(f); return () => { engine.onFrame = engine.onFrame.filter(x => x !== f); }; };
const stage = (p: Pt, h: number) => { enterTown(p, h); town.spots = []; engine.clearLabels(); peers.forEach(q => { q.m.p.group.userData.hidden = true; }); };
const hand = () => v3(engine.playerAt(), 1.25);

// ---------- 1. feed the crew ----------
export async function feedCrew() {
  stage(at(-50, 39.4), 0.4); set({ energy: 60, money: 200, food: 0, rep: 0, fed: 0, car: 'none' }); const cast: Mover[] = []; const add = (id: string, look: Mover['p']['look'], p: Pt, h: number) => { const m = new Mover(look, p, town.nav); m.id = id; m.name = id; m.put(p, h); town.root.add(m.p.group); town.people.push(m); cast.push(m); return m; };
  const dayo = add('dayo', CAST.dayo.look, at(-48, 38.2), -0.9); bubble('<b>Dayo</b><small>your friend</small>', () => above(dayo.at, 2.15), 'g3-name'); dayo.idleClip = 'talk'; town.car.visible = true; town.car.position.set(-47, 0, 46.4); town.car.rotation.y = Math.PI / 2;
  const crew = CREW.map((c, i) => { const m = add(c.id, c.look, at(CREW_AT[i][0], CREW_AT[i][1]), CREW_AT[i][2]); m.p.slump = 1; return { m, bar: new HeadBar(() => v3(m.at, 2.25), 0.08), fed: false, wait: false }; }); const mine = myBar(); const stopBars = each(dt => { mine.tick(dt); crew.forEach(c => c.bar.tick(dt)); });
  engine.focus = null; if (engine.camera.aspect < 0.8) engine.focusDist = 32; goal('Feed the crew'); engine.player.p.face(dayo.at.x, dayo.at.z); await sleep(0.5);
  engine.frozen = true; dayo.p.play('interact'); engine.player.p.hold(bundle()); await cash(() => v3(dayo.at, 1.3), hand, 14, i => set({ money: 200 + Math.round((GIFT * (i + 1)) / 14) }), 0.07); set({ money: GIFT }); engine.popPlayer('+₦50,000', 'gold'); sfx.success(); engine.frozen = false;
  await say('dayo', 'This is 50k. Go to that stand and buy food. Their energy is finished.');
  // stand by the food stand and the packs stack up in your arms
  const start = engine.playerAt(); useUI.setState({ hint: true }); const pad = new Pad(PLACES.foodStand, 'Food', icon('food', 96), PACK * 4); goal('Feed the crew', [{ text: 'Walk to the food stand' }]); guideTo(PLACES.foodStand); let stock = 0, flying = 0, t = 0, fed = 0; const arms = () => engine.player.p.hold(stock ? pile(pack, stock) : bundle());
  const stand = () => v3({ x: PLACES.foodStand.x + 1.6, z: PLACES.foodStand.z - 0.2 }, 1.2);
  const stopWalk = each(() => { const p = engine.playerAt(); if (Math.hypot(p.x - start.x, p.z - start.z) > 1) useUI.setState({ hint: false }); });
  const stopBuy = each(dt => { pad.hot = pad.inside(engine.playerAt()); pad.tick(dt); t -= dt; if (!pad.hot || t > 0 || stock + flying >= 4) return; t = 0.32; flying++; set({ money: G().money - PACK }); pad.paid += PACK; for (let i = 0; i < 3; i++) void cash(hand, stand, 1, undefined, 0); fly(pack(), stand, () => v3(engine.playerAt(), 1.2 + stock * 0.27), 0.45, () => { flying--; stock++; sfx.pop(); arms(); set({ food: stock }); }, 0.12); });
  await until(() => stock >= 4); stopBuy(); stopWalk(); useUI.setState({ hint: false }); await sleep(0.25); pad.off(); dayo.p.face(-54, 39); dayo.idleClip = 'idle';
  // walk up to somebody and the food passes over by itself
  const left = () => crew.filter(c => !c.wait); const progress = () => goal('Feed the crew', [{ text: 'Walk up to each worker', done: fed, of: 4 }]); progress(); guideTo(() => { const p = engine.playerAt(); return left().sort((a, b) => Math.hypot(a.m.at.x - p.x, a.m.at.z - p.z) - Math.hypot(b.m.at.x - p.x, b.m.at.z - p.z))[0]?.m.at ?? p; });
  const words = ['God bless you!', 'I can stand again!', 'Thank you, my friend!', 'You remembered us!'];
  const stopFeed = each(() => { const p = engine.playerAt(); for (const c of left()) { if (Math.hypot(c.m.at.x - p.x, c.m.at.z - p.z) > 2.1 || !stock) continue; c.wait = true; stock--; if (stock) arms(); else engine.player.p.hold(null); set({ food: stock }); c.m.p.face(p.x, p.z);
    fly(pack(), hand, () => v3(c.m.at, 1.2), 0.45, () => { c.fed = true; fed++; c.m.p.slump = 0; c.m.idleClip = 'eat'; c.bar.set(1); sfx.success(); engine.pop(words[fed - 1], v3(c.m.at, 2.7), 'good'); G().addRep(1, true); set({ fed: G().fed + 1 }); G().addEnergy(8, true); mine.set(fed / 4); progress(); void sleep(1.6).then(() => { c.m.idleClip = 'wave'; }); }); } });
  await until(() => fed >= 4); stopFeed(); guideTo(null); engine.player.p.hold(null); engine.player.stop(); await sleep(1.3); sfx.levelUp();
  await levelCard(2, 'You fed four people', 'Their energy is back, and yours went up too. Now let\'s meet a friend and organise an event. More people, more impact.', 'Let\'s go');
  stopBars(); mine.off(); crew.forEach(c => c.bar.off()); cast.forEach(m => town.root.remove(m.p.group)); town.people = town.people.filter(p => !cast.includes(p)); set({ chapter: 'event' }); await holdEvent();
}

// ---------- 2. help thirty people at once ----------
export async function holdEvent() {
  const zee = PLAYERS[G().look].name === 'Zainab' ? 'Amara' : 'Zainab'; let friend!: Mover; const props: THREE.Object3D[] = [];
  await fade('At the community hall', () => { stage(at(46.2, 13.4), 2.6); if (engine.camera.aspect < 0.8) engine.focusDist = 31; goal('Set up the event'); set({ money: GIFT - PACK * 4, food: 0, rep: Math.max(LEVELS[1], G().rep), energy: Math.max(80, G().energy) }); town.canopy.visible = false; town.seats.visible = false; friend = new Mover(PLAYERS.find(p => p.name === zee)!.look, at(48.7, 9), town.nav); friend.id = zee; friend.name = zee; friend.put(friend.at, -0.5); friend.idleClip = 'talk'; town.root.add(friend.p.group); town.people.push(friend); }, 0.5);
  bubble(`<b>${zee}</b><small>your friend</small>`, () => above(friend.at, 2.1), 'g3-name'); const mine = myBar(); mine.set(toNext()); engine.player.p.hold(bundle());
  await say(zee, 'Thirty people are coming, and we have 30 seconds. Stand on each marker to pay for it. Go!');
  const jobs: { pad: Pad; make: (k: Kit) => void }[] = [
    { pad: new Pad(at(44.4, 10), 'Sound', icon('sound', 96), 10000), make: k => { for (const x of [43.6, 53.6]) { k.box(x, 0.05, 8.2, 0.9, 1.7, 0.7, '#2b2b33'); k.cyl(x, 1.1, 8.56, 0.26, 0.26, 0.05, '#8d97a5', 14, { rx: Math.PI / 2 }); k.cyl(x, 0.55, 8.56, 0.32, 0.32, 0.05, '#6225e6', 14, { rx: Math.PI / 2 }); } } },
    { pad: new Pad(at(48.7, 12.4), 'Banner', icon('star', 96), 12000), make: k => { for (const x of [45, 52.4]) k.cyl(x, 0, 7.6, 0.07, 0.07, 4, '#7a5a3a', 8); k.box(48.7, 2.75, 7.6, 7.4, 1.15, 0.08, '#6225e6'); for (let i = 0; i < 9; i++) k.box(45.5 + i * 0.8, 2.5, 7.62, 0.4, 0.26, 0.05, ['#ffd34d', '#ff7a59', '#3fc98a'][i % 3], { rz: Math.PI / 4 }); } },
    { pad: new Pad(at(53, 10), 'Food', icon('food', 96), 18000), make: k => { k.box(55.6, 0, 10.4, 1.1, 0.85, 3.6, '#c98a4e'); k.box(55.6, 0.85, 10.4, 1.2, 0.06, 3.7, '#fff3dc'); for (let i = 0; i < 12; i++) k.box(55.4 + (i % 2) * 0.45, 0.91, 9 + Math.floor(i / 2) * 0.55, 0.36, 0.2, 0.3, i % 3 ? '#fff3dc' : '#ef6a3c'); } },
  ];
  let paid = 0, clock = 30, beat = 0; const show = () => goal('Set up the event', [{ text: 'Stand on the markers', done: paid, of: 3 }]); show(); guideTo(() => { const p = engine.playerAt(); return jobs.filter(j => j.pad.paid < j.pad.cost).sort((a, b) => Math.hypot(a.pad.at.x - p.x, a.pad.at.z - p.z) - Math.hypot(b.pad.at.x - p.x, b.pad.at.z - p.z))[0]?.pad.at ?? p; }); useUI.setState({ clock });
  const stopPay = each(dt => {
    mine.tick(dt); const p = engine.playerAt(); beat -= dt; const c = Math.max(0, clock - dt); if (Math.ceil(c) !== Math.ceil(clock)) useUI.setState({ clock: Math.ceil(c) }); clock = c;
    for (const j of jobs) { const d = j.pad; if (d.paid >= d.cost) continue; d.hot = d.inside(p); d.tick(dt); if (!d.hot) continue; const give = Math.min(d.cost - d.paid, dt * 11000); d.paid += give; set({ money: Math.max(0, G().money - give) }); if (beat <= 0) { beat = 0.09; void cash(hand, () => v3(d.at, 0.2), 1, undefined, 0); }
      if (d.paid >= d.cost - 1) { d.paid = d.cost; paid++; d.off(); const k = new Kit(); j.make(k); const o = k.build(); props.push(o); town.root.add(o); sfx.success(); engine.pop('Ready!', v3(d.at, 1.4), 'good'); o.scale.y = 0.01; const grow = each(q => { o.scale.y = Math.min(1, o.scale.y + q * 4); if (o.scale.y >= 1) grow(); }); show(); } }
  });
  await until(() => paid >= 3); stopPay(); const keep = each(dt => mine.tick(dt)); set({ money: 0 }); guideTo(null); useUI.setState({ clock: null }); engine.player.p.hold(null); engine.player.stop(); engine.frozen = true;
  // here they come
  goal('Thirty people helped'); await engine.player.goAsync(at(47.4, 9)); engine.player.p.face(48.4, 14); friend.p.face(49, 14); const spots = Array.from({ length: 30 }, (_, i) => at(42.4 + (i % 10) * 1.4 + (Math.floor(i / 10) % 2) * 0.6, 11.3 + Math.floor(i / 10) * 1.55));
  const crowd = new Crowd(Array.from({ length: 6 }, (_, i) => passer(i * 7 + 2)), spots, i => at(spots[i].x * 0.6 + 20 + ((i * 7) % 11), 24 + (i % 5)), at(48.6, 7.5)); engine.focus = () => new THREE.Vector3(48.6, 1, 11.4); engine.focusDist = 25; let was = 0; const rep0 = G().rep; engine.player.idleClip = friend.idleClip = 'wave';
  const stopCrowd = each(dt => { crowd.tick(dt); if (crowd.arrived > was) { for (let i = was; i < crowd.arrived; i += 2) engine.pop('♥', v3(spots[i], 2.2), 'good'); was = crowd.arrived; sfx.coin(was % 5); set({ rep: rep0 + was }); mine.set(rep0 + was >= LEVELS[2] ? 1 : toNext()); } });
  await until(() => crowd.arrived >= 30); engine.popPlayer('+30 people helped', 'good'); sfx.success(); G().addEnergy(20, true); await sleep(2.6); sfx.levelUp(); set({ trained: 1 });
  await levelCard(3, 'You helped 30 people at once', 'Alone you fed four. Together, with money and a plan, you reached thirty. Every new level needs more people than the last.', 'Continue');
  stopCrowd(); keep(); mine.off(); crowd.off(); props.forEach(o => town.root.remove(o)); town.root.remove(friend.p.group); town.people = town.people.filter(p => p !== friend); town.canopy.visible = true; town.seats.visible = true; engine.player.idleClip = 'idle'; peers.forEach(q => { q.m.p.group.userData.hidden = false; }); engine.focus = null; engine.focusDist = null; engine.frozen = false; useUI.setState({ goal: null }); set({ chapter: 'film2' });
}
