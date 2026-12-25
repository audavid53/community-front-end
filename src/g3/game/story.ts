import * as THREE from 'three';
import { sfx } from '../../game/sfx';
import { typeById } from '../../game/data/careerTypes';
import { engine, Mover, type Spot } from '../core/engine';
import { model } from '../core/models';
import { guideTo } from '../core/guide';
import { PLACES } from '../world/town';
import { createBranch, createSchool, slide, type Branch, type School } from '../world/interiors';
import { CAST, child, PLAYERS } from './cast';
import { CHAIN, KINDS, SHIFTS, type Kind } from './education';
import { above, ask, bubble, doing, fade, goal, say, sleep, until } from './script';
import { bond, blessDone, blessGoal, blessGuide, enterTown, followers, getOut, getTown, lifeTick, town } from './life';
import { runShift, unlocked } from './shift';
import { naira, pace, useG, useUI, type Chapter } from './state';

const G = () => useG.getState(); const set = useG.setState;
let bello: Mover | null = null; let branch: Branch | null = null; let school: School | null = null; let started = false;
const at = (x: number, z: number) => ({ x, z });

export function startStory() {
  if (started) return; started = true; engine.player = new Mover(PLAYERS[G().look].look, { x: 0, z: 0 }, getTown().nav); engine.onFrame.push(lifeTick);
  engine.onNear = s => useUI.setState({ prompt: s && s.label ? { label: typeof s.label === 'function' ? s.label() : s.label, act: s.act } : null });
  const c = G().chapter; ({ drain: chDrain, bless: chBless, school: chSchool, job: chJob, work: chWork } as Record<Chapter, () => Promise<void>>)[c]();
}
function placeBello(p = PLACES.mentor) { if (!bello) { bello = new Mover(CAST.bello.look, p, town.nav); bello.id = 'bello'; } if (!bello.p.group.parent) { town.root.add(bello.p.group); town.people.push(bello); } bello.put(p, Math.PI * 0.1); bubble('<b>Mrs Bello</b><small>your mentor</small>', () => (bello?.p.group.visible ? above(bello.at, 2.15) : null), 'g3-name'); return bello; }
const talkSpot = (label: string, act: () => void, on: () => boolean = () => true): Spot => ({ id: 'bello', pos: () => bello!.at, r: 2.2, label, on, act });

// ---------- 1. a job that drains you ----------
async function chDrain() {
  enterTown(at(-51, 37)); set({ energy: 34, money: 200, food: 0, car: 'none' }); const t = town; const boss = new Mover(CAST.boss.look, at(-48.5, 34.2), t.nav); boss.id = 'boss'; boss.p.heading = 0.6;  t.root.add(boss.p.group); t.people.push(boss);
  engine.playerSpeed = () => 3.6 * (0.45 + 0.55 * Math.min(1, G().energy / 34)); goal('Get through your shift', [{ text: 'Carry crates to the store', done: 0, of: 4 }]); await sleep(0.8);
  await say('boss', 'You are late again. Four crates, from the truck to the store. ₦300 each. Move!'); let moved = 0, holding = false;
  guideTo(() => (holding ? PLACES.yardStore : PLACES.yardTruck));
  t.spots.push({ id: 'pick', pos: () => PLACES.yardTruck, r: 1.7, label: 'Lift a crate', on: () => !holding && moved < 3, act: () => { holding = true; t.crates[3 - moved].visible = false; engine.player.p.hold(model('crate', 0.5)); sfx.work(); G().addEnergy(-4); } },
    { id: 'drop', pos: () => PLACES.yardStore, r: 1.7, label: 'Drop it in the store', on: () => holding, act: () => { holding = false; moved++; engine.player.p.hold(null); sfx.work(); G().addEnergy(-6); G().addMoney(300, true); engine.pop('+₦300', above(PLACES.yardStore, 2.6), 'gold'); goal('Get through your shift', [{ text: 'Carry crates to the store', done: moved, of: 4 }]); } });
  await until(() => moved === 1); await sleep(0.5); void say('you', 'My back... And there is another one tomorrow. And the day after.', false); await until(() => moved === 3); guideTo(null); useUI.setState({ line: null }); await sleep(0.6);
  await say('you', 'I can hardly stand. Three crates, ₦900. No certificate, no plan. Is this all there is?'); await say('boss', 'Who told you to stop? One more!');
  // Mrs Bello arrives
  sfx.pop(); const car = t.car; car.visible = true; car.userData.placed = true; car.position.set(-6, 0, 46); car.rotation.y = -Math.PI / 2; await drivePath(car, [at(-42, 46)], 13, () => new THREE.Vector3(Math.max(-48, car.position.x), 1, 42)); const b = placeBello(at(-42, 43.6)); b.speed = 2; await b.goAsync(at(engine.player.at.x + 1.6, engine.player.at.z + 0.6)); engine.focus = null; b.p.face(engine.player.at.x, engine.player.at.z); engine.player.p.face(b.at.x, b.at.z);
  await say('bello', 'I have been watching you from the road. You are strong, but you look empty.'); const a = await ask('you', 'Who is this woman?', ['I am just tired, ma.', 'It is only a job, ma.', 'Do you know me, ma?']); await say('bello', a === 2 ? 'I am Mrs Bello. I came to this town with nothing too. Somebody gave me one good day, and it changed what I looked for.' : 'I am Mrs Bello. I was tired like that once. Somebody gave me one good day, and it changed what I looked for.');
  await say('bello', 'Leave the last crate. Get in. I want to show you something.'); await say('boss', 'If you go, don\'t come back!');
  await fade('', () => { b.p.group.userData.hidden = true; engine.player.p.group.visible = false; boss.p.group.userData.hidden = true; }, 0.2); await ride(car);
}
/** The first drive: Mrs Bello talks while the town goes by. */
async function ride(car: THREE.Group) {
  engine.frozen = true; engine.focusDist = 30; car.rotation.y = Math.PI / 2; const done = drivePath(car, [at(-2, 46), at(2, 40), at(2, 24), at(2, 0), at(2, -16), at(8, -18), at(18.5, -18)], 8.5, () => new THREE.Vector3(car.position.x, 1, car.position.z));
  goal('Ride with Mrs Bello'); const say2 = async (w: string, t: string) => { await say(w, t, false); };
  await say2('bello', 'Look out of the window. That borehole has been broken for two months. Children walk far for water.'); await say2('bello', 'That street light? Dead. And the woman there has not eaten today. Everybody sees it. Nobody has the time, or the money, or the strength.');
  await say2('you', 'I want to help, ma. But I have ₦1,100 and I can hardly stand.'); await say2('bello', 'I know. So for today, you will have what I have.'); await done; engine.frozen = false;
  await fade('Outside the Bello Foundation', () => { car.position.set(18.5, 0, -22.3); car.rotation.y = Math.PI / 2; placeBello(); bello!.p.group.userData.hidden = false; engine.focus = null; engine.focusDist = null; engine.player.p.group.visible = true; engine.player.put(at(15.6, -23.8), Math.PI * 1.1); bello!.p.face(15.6, -23.8); }, 0.5);
  await say('bello', 'Eat first. Nobody pours from an empty cup.'); await doing('Eating', 1.6, 'eat'); set({ energy: 60 }); G().addEnergy(40); sfx.success(); await sleep(0.7);
  await say('bello', 'Now. Take my car.'); set({ car: 'lent' }); engine.popPlayer('Car', 'gold'); sfx.coin(); await say('bello', 'Take this money. Drive around. Feed people. Repair what is broken. Host a free training.'); G().addMoney(60000); set({ food: 6 }); await sleep(0.6); await say('bello', 'Spend it all if you must. Then come and tell me what you learned. And don\'t do it alone. Being around good people gives you strength.');
  set({ chapter: 'bless' }); await chBless(true);
}
async function drivePath(car: THREE.Object3D, pts: { x: number; z: number }[], speed: number, focus?: () => THREE.Vector3) {
  if (focus) engine.focus = focus; const list = [...pts]; await new Promise<void>(res => { const f = (dt: number) => { const p = list[0]; if (!p) { engine.onFrame = engine.onFrame.filter(x => x !== f); res(); return; } const dx = p.x - car.position.x, dz = p.z - car.position.z, d = Math.hypot(dx, dz); let dh = Math.atan2(dx, dz) - car.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); car.rotation.y += dh * Math.min(1, dt * 5); const s = Math.min(d, speed * dt * (list.length === 1 ? Math.min(1, 0.25 + d / 9) : 1)); car.position.x += (dx / (d || 1)) * s; car.position.z += (dz / (d || 1)) * s; if (d < 0.3) list.shift(); }; engine.onFrame.push(f); });
}

// ---------- 2. be a blessing ----------
async function chBless(go = false) {
  if (!go) { enterTown(at(15.6, -23.8)); } else { enterTown(engine.player.at, engine.player.p.heading); } placeBello(); blessGoal(); blessGuide(); const off = useG.subscribe(blessGoal);
  town.spots.push(talkSpot('Talk to Mrs Bello', () => { if (blessDone()) engine.run(() => takeBack(off)); else void say('bello', G().energy < 25 ? 'You look tired. Eat with somebody, or go home and rest. Then continue.' : 'Go on. The town is waiting. Your friends can help you, if you ask them.'); }, () => G().chapter === 'bless' && !engine.vehicle));
  await sleep(1); if (go) await say('you', 'A car. Money. Energy. Let me start with the people who are hungry.');
  await until(blessDone); await sleep(1.5); useUI.getState().banner('The town feels different', 'Go back and tell Mrs Bello what you learned.');
}
async function takeBack(off: () => void) {
  off(); guideTo(null); const g = G(); await say('bello', `I heard. ${g.fed} people fed, ${g.fixed.length} things repaired, and a free training. People are saying your name.`);
  const a = await ask('bello', 'So, what did you learn?', ['Helping people gives me energy.', 'Good work needs money.', 'I could do this every day!']); await say('bello', a === 1 ? 'Yes. Kindness moves people. Money moves cement.' : 'Good. Remember that feeling. But look at what paid for it.');
  await say('bello', 'Now I will take back what is mine.'); await sleep(0.2); engine.popPlayer(`−${naira(G().money)}`, 'bad'); set({ money: 0 }); sfx.fail(); await sleep(0.8); engine.popPlayer('Food packs returned', 'bad'); set({ food: 0 }); await sleep(0.8); engine.popPlayer('Car returned', 'bad'); set({ car: 'none' }); town.car.visible = false; sfx.door(); followers().forEach(f => f.m.stop()); await sleep(0.8); set({ energy: 40 });
  // someone asks for help, and there is nothing to give
  const kid = new Mover(child(3), at(12, -21.5), town.nav); kid.id = 'kid'; kid.name = 'A schoolgirl'; town.root.add(kid.p.group); town.people.push(kid); kid.speed = 2.6; await kid.goAsync(at(engine.player.at.x - 1.2, engine.player.at.z + 0.8)); kid.p.face(engine.player.at.x, engine.player.at.z); engine.player.p.face(kid.at.x, kid.at.z);
  await say('kid', 'They said you are the one who helps people. Please, my school fees...'); await ask('you', 'I check my pocket.', ['I have nothing. I am sorry.']); await say('kid', 'Oh. Okay. Thank you.'); kid.speed = 1.2; kid.go(at(2, -14)); await sleep(1.6);
  engine.player.p.face(bello!.at.x, bello!.at.z); await say('bello', 'That feeling is the lesson. You cannot give what you do not have.'); await say('bello', 'To help people for years, you need two things: money of your own, and work that does not empty you.'); await say('bello', 'That loading job paid you ₦300 a crate and took everything. There is work out there that would give you energy. But which one?');
  await say('bello', 'Go to Compass University. Learn how work is organised. In Nigeria I have met eight kinds of people. Find out which one you are. Then come back, and I will help you get a job.'); set({ chapter: 'school', step: 0 }); sfx.levelUp(); goal('Go to Compass University', [{ text: 'Find out how work works, and who you are' }]); await chSchool(true);
}

// ---------- 3. school: industries, value chains, and knowing yourself ----------
async function chSchool(inTown = false) {
  if (!inTown) enterTown(at(12, -23.8)); placeBello(); goal('Go to Compass University', [{ text: 'Walk in through the front door' }]); guideTo(PLACES.school);
  town.spots.push({ id: 'school', pos: () => PLACES.school, r: 2.2, label: 'Enter Compass University', on: () => G().chapter === 'school', act: () => engine.run(() => inSchool()) }, talkSpot('Talk to Mrs Bello', () => void say('bello', 'Compass University is just across the road, on your right as you leave. Go.'), () => G().chapter === 'school'));
}
async function inSchool() {
  await fade('Compass University', () => {
    school ??= createSchool(); engine.setLevel(school, school.spawn, Math.PI); useUI.setState({ scene: 'school' }); engine.playerSpeed = () => 3.4;
    if (!school.people.length) { const a = new Mover(CAST.ada.look, school.ada, school.nav); a.id = 'ada'; a.p.heading = 0.4; school.root.add(a.p.group); school.people.push(a); school.class.forEach((c, i) => { if (i === 7 || i % 3 === 2) return; const m = new Mover(child(i + 9), c, school!.nav); m.put(c, Math.PI); m.locked = true; m.p.play('sit'); school!.root.add(m.p.group); school!.people.push(m); }); }
  });
  const s = school!, ada = s.people[0]; bubble('<b>Dr Ada</b><small>lecturer</small>', () => above(ada.at, 2.15), 'g3-name'); const step = G().step;
  s.spots = [{ id: 'exit', pos: () => at(6, 13.2), r: 1, label: 'Leave', act: () => void fade('', () => { enterTown(at(-17.5, -22.6), 0); void (G().chapter === 'school' ? chSchool(true) : chJob(true)); }, 0.2) }];
  if (step < 1) { s.screen.redraw(slide('How does work work?', 'Industries and value chains')); goal('The Market, a first look', [{ text: 'Take your seat' }]); guideTo(at(s.seat.x, s.seat.z + 0.9)); s.spots.push({ id: 'seat', pos: () => at(s.seat.x, s.seat.z + 0.9), r: 1, label: 'Sit down', on: () => G().step < 1, act: () => engine.run(() => lecture()) }); }
  else theWell();
}
async function lecture() {
  const s = school!, ada = s.people[0], pl = engine.player; guideTo(null); pl.stop(); pl.put(s.seat, Math.PI); pl.locked = true; pl.p.play('sit'); engine.focus = () => s.hallView; engine.focusDist = 15; ada.idleClip = 'talk'; const show = (...a: Parameters<typeof slide>) => s.screen.redraw(slide(...a)); const A = (t: string) => say('ada', t);
  show('A truck of tomatoes', 'From a farm in Benue to Mile 12, Lagos'); await A('A farmer in Benue harvests a truckload of tomatoes. By the time it reaches Mile 12 market in Lagos, almost half of it has rotted on the road.');
  const p = await puzzle('Where is the career opportunity in this story?', ['Farming: grow more tomatoes to cover the loss', 'Everywhere the tomatoes went bad: storage, transport, processing, packaging', 'Nowhere. It is just bad luck']); await A(p === 1 ? 'Yes. Every rotten tomato is a problem somebody could be paid to solve.' : 'Most people say that. But look again: every rotten tomato is a problem somebody could be paid to solve. Cold rooms. Faster trucks. A crate that does not crush them.');
  show('Value', 'What someone will pay for, rely on, or miss when it is gone'); await A('Value is what someone will pay for, rely on, or miss when it is gone. And value hides inside problems.');
  show('A value chain', 'Every step a product takes to reach the person who pays for it', ['Grow', 'Mill', 'Package', 'Store', 'Transport', 'Sell']); await A('A value chain is every step a product takes to reach the person who pays for it. Take rice. The farmer is just one link. Every other link is a job.'); show('Your turn', 'Put the chain in order'); await new Promise<void>(r => { chainDone = r; useUI.getState().open({ kind: 'chain' }); }); await A('That is how you read any industry.');
  show('Zoom in to find your place', 'Education, for someone who loves making ideas simple', ['Sector', 'Value chain', 'Function', 'Role', 'Task', 'Skill'], 3); await A('Now zoom in: sector, value chain, function, role, task, skill. Education. Learning content. Content development. Educational content creator. Making revision videos. Research and writing.');
  show('14 industries', 'Each one has its own value chain, and every link needs people'); await A('In this city there are fourteen industries, and each one is a chain like that. Hundreds of roles.'); await A('So with that many options, how do you find the right one? Not by asking which one is hot. You start with yourself.');
  set({ step: 1 }); pl.locked = false; pl.put(at(s.seat.x, s.seat.z + 0.9), 0); engine.focus = null; engine.focusDist = null; ada.idleClip = 'idle'; sfx.success(); ada.go(s.adaWell, () => ada.p.face(18, 9)); theWell();
}
export let chainDone: () => void = () => {};
const puzzle = (q: string, opts: string[]) => new Promise<number>(r => useUI.getState().open({ kind: 'puzzle', q, opts, done: i => { useUI.getState().open(null); r(i); } }));
function theWell() {
  const s = school!, ada = s.people[0]; if (!ada.path.length && Math.hypot(ada.at.x - s.adaWell.x, ada.at.z - s.adaWell.z) > 1) ada.put(s.adaWell, 1); goal('The Well: know yourself', [{ text: 'Follow Dr Ada to the Well' }]); guideTo(s.wellSeat);
  s.spots = s.spots.filter(x => x.id === 'exit'); s.spots.push({ id: 'well', pos: () => s.wellSeat, r: 1.3, label: G().step < 2 ? 'Listen at the Well' : 'Take the Energiser Finder', on: () => G().step >= 1 && G().step < 3, act: () => engine.run(() => (G().step < 2 ? wellTalk() : finder())) });
}
async function wellTalk() {
  const s = school!, ada = s.people[0], pl = engine.player; guideTo(null); pl.stop(); pl.put(at(17.2, 8.6), Math.PI * 1.25); ada.stop(); ada.put(s.adaWell, 0.6); ada.idleClip = 'talk'; engine.focus = () => s.wellView; engine.focusDist = 14; const A = (t: string) => say('ada', t);
  await A('We are told anyone can build a great career with enough passion and hard work. But then how do you explain Magnus Carlsen?'); await A('Five world chess titles. He also loved football, and once ranked number one in the world at Fantasy Premier League. But chess was the one game he could never put down.');
  await A('Closer to home, Chimamanda Ngozi Adichie studied medicine at Nsukka. After a year and a half she left, and became one of the most celebrated writers in the world. Falz was called to the bar in 2012. Music was the hobby that stayed.'); await A('Each of them was talented at many things. Talent got them started. Energy kept them going.');
  await A('Now, an island. A group of hungry men. Vic goes out every day with a rod and catches one fish. Sam spends days repairing an old net. It catches nothing. He tries again. Still nothing.'); const p = await puzzle('Who was more valuable to the group: Vic or Sam?', ['Vic, one fish every day', 'Sam, repairing the net']); await A(`You chose ${p ? 'Sam' : 'Vic'}. Hold on to that answer. You will find out at the Bridge if you were right.`);
  await A('What matters now is what kept each of them going when nobody was clapping. We call it your natural energiser: the kind of work that gives you back more energy than it takes.'); await A('You had two jobs this week. The crates emptied you. Helping this town filled you, even though it was hard. Same you. Different work.'); await A('In Nigeria we use eight types to describe this. Answer from your energy, not your ability. If every job paid the same, what would you still choose?');
  set({ step: 2 }); ada.idleClip = 'idle'; await finder();
}
export let finderDone: () => void = () => {};
async function finder() {
  engine.focus = null; engine.focusDist = null; await new Promise<void>(r => { finderDone = r; useUI.getState().open({ kind: 'finder' }); }); const g = G(); const t = typeById(g.type!), sh = typeById(g.shadow!); set({ step: 3, chapter: 'job', energy: Math.max(60, g.energy) }); sfx.levelUp();
  await say('ada', `${t.name}, with some ${sh.name}. Your energiser is to ${t.actionLabel.toLowerCase()}. Work built around that will cost you less. This is a starting guess, not a label. The next two weeks of real days will confirm it or change it.`); await say('ada', 'Now go back to the person who sent you. And remember: knowing yourself gets you to the door. It does not open it.');
  goal('Go back to Mrs Bello', [{ text: 'Leave the university' }]); guideTo(at(6, 13));
}

// ---------- 4. getting a job is difficult ----------
async function chJob(inTown = false) {
  if (!inTown) enterTown(at(12, -23.8)); placeBello(); const met = () => G().step >= 4; const refresh = () => { const g = G(); if (!met()) { goal('Go back to Mrs Bello', [{ text: 'She said she would help you get a job' }]); guideTo(PLACES.mentor); } else { goal('Get hired at BrightPath Learning', [{ text: 'Get a recommendation from another player', done: Math.min(1, g.recommended.length), of: 1 }, { text: 'Pass the interview', done: 0, of: 1 }]); guideTo(g.recommended.length ? PLACES.branch : () => { const p = engine.level?.people.filter(m => m.id && PLAYERS.some(x => x.name === m.id)) ?? []; const a = engine.playerAt(); return p.sort((m, n) => Math.hypot(m.at.x - a.x, m.at.z - a.z) - Math.hypot(n.at.x - a.x, n.at.z - a.z))[0]?.at ?? PLACES.branch; }); } };
  refresh(); const off = useG.subscribe((n, o) => { if (n.chapter !== 'job') off(); else if (n.recommended !== o.recommended || n.step !== o.step) refresh(); });
  town.spots.push(talkSpot('Talk to Mrs Bello', () => engine.run(() => (met() ? say('bello', 'Ask someone who knows you to speak for you. Then go in and tell them the truth about yourself.') : meet())), () => G().chapter === 'job'), { id: 'branch', pos: () => PLACES.branch, r: 2.2, label: 'Go in for the interview', on: () => G().chapter === 'job' && met(), act: () => engine.run(() => interview()) });
  async function meet() {
    const g = G(), t = typeById(g.type!); await say('bello', `${t.name}! I should have guessed. ${t.superpower}. That matters more than you think.`); await say('bello', 'These are the fourteen industries in this city. Look at them properly.'); await new Promise<void>(r => { jobsDone = r; useUI.getState().open({ kind: 'jobs' }); });
    await say('bello', 'BrightPath, the learning company across the road, is hiring. Education has work for every type: people who write, teach, sell, repair, organise and check.'); await say('bello', 'I will not beg them for you. Eighty people applied. Do what most of them won\'t: get somebody who has seen your work to recommend you, then go in prepared.'); G().addMoney(5000); await say('bello', 'Transport and food. That one is a gift.'); set({ step: 4 });
  }
}
export let jobsDone: () => void = () => {};
async function loadBranch(text: string) {
  await fade(text, () => { if (engine.vehicle) getOut(); branch ??= createBranch(); engine.setLevel(branch, branch.spawn, Math.PI); useUI.setState({ scene: 'branch' }); engine.playerSpeed = () => 4.6 * pace();
    if (!branch.people.length) { const b = new Mover(CAST.okafor.look, branch.boss, branch.nav); b.id = 'okafor'; b.put(branch.boss, Math.PI / 2); branch.root.add(b.p.group); branch.people.push(b); } branch.people[0].put(branch.boss, Math.PI / 2); branch.extra.visible = !!G().tools.room; }); bubble('<b>Mrs Okafor</b><small>head of branch</small>', () => (engine.level === branch && !shiftOn ? above(branch!.people[0].at, 2.1) : null), 'g3-name');
}
let shiftOn = false;
const leaveBranch = (then: () => void): Spot => ({ id: 'exit', pos: () => at(3, 13.2), r: 1, label: 'Go out to town', act: () => void fade('', () => { enterTown(at(50, -22.6), 0); then(); }, 0.2) });
async function interview() {
  await loadBranch('BrightPath Learning'); const b = branch!; b.spots = [leaveBranch(() => void chJob(true))]; const g = G(), t = typeById(g.type!); goal('The interview', [{ text: 'Answer truthfully and specifically' }]); guideTo(null); await engine.player.goAsync(at(2.9, 5.8)); engine.player.p.face(0.6, 5.6); let score = 0; const O = (x: string) => say('okafor', x);
  const q = async (text: string, right: string, ...wrong: string[]) => { const list = [right, ...wrong].map((x, i) => ({ x, i, r: Math.random() })).sort((m, n) => m.r - n.r); const c = await ask('okafor', text, list.map(l => l.x)); const ok = list[c].i === 0; if (ok) score++; (ok ? sfx.success : sfx.fail)(); return ok; };
  await O(g.recommended.length ? `${g.recommended[0]} spoke to me about you. That is why you are in this room.` : 'You came without anybody\'s word. So your answers have to carry you.');
  let ok = await q('Tell me about yourself.', g.sentence || `I come alive when I ${t.action}.`, 'I am hardworking and I can do anything.', 'I really need this job. Any job.'); await O(ok ? 'Good. That tells me where to put you.' : 'Everybody says that. It does not tell me where to put you.');
  ok = await q('A parent has waited twenty minutes and the printer is still running. What do you do?', 'Greet them, say how long it will take, and serve someone quick while it prints.', 'Wait by the printer so it finishes faster.', 'Tell them to come back tomorrow.'); await O(ok ? 'Yes. They can forgive a wait. They do not forgive being ignored.' : 'We would lose that parent.');
  ok = await q('Where does this branch sit in the education value chain?', 'All along it: we make content, supply it, enrol, teach, run the tools and assess.', 'We are a school, so we teach. That is all.', 'I am not sure what a value chain is.'); await O(ok ? 'You did your homework.' : 'Find out how a business works before you ask it for a salary.');
  const need = g.recommended.length ? 2 : 3; if (score < need) { await O(`I am sorry. Not today. You had ${score} strong ${score === 1 ? 'answer' : 'answers'}, and ${need} was the bar.`); await say('you', g.recommended.length ? 'I can prepare better and try again.' : 'A recommendation would have helped. Let me ask someone who knows me.'); G().addEnergy(-8); await fade('', () => { enterTown(at(50, -22.6), 0); void chJob(true); }, 0.2); return; }
  await O('You are hired, on trial. The branch has six kinds of work. Where do you want to start?'); const fit = (await import('./state')).fitOf; const pretty = { perfect: 'gives you energy', good: 'suits you', neutral: 'takes some energy', stretch: 'drains you' }; const picks = CHAIN.map((l, i) => ({ l, i, f: Math.min(...l.kinds.map(k => ['perfect', 'good', 'neutral', 'stretch'].indexOf(fit(KINDS[k].action)))) })).sort((m, n) => m.f - n.f).slice(0, 4); const c = await ask('okafor', 'These look closest to how you described yourself.', picks.map(p => `${p.l.role} · ${pretty[(['perfect', 'good', 'neutral', 'stretch'] as const)[p.f]]}`)); const l = picks[c].l; const sk = { pack: 'make', book: 'systems', enrol: 'people', pitch: 'people', question: 'teach', class: 'teach', tablet: 'hands', grade: 'systems' } as const; const id = sk[l.kinds[0]]; set({ role: l.role, chapter: 'work', step: 0, skills: { ...g.skills, [id]: g.skills[id] + 1 }, energy: Math.max(80, G().energy) }); sfx.levelUp(); useUI.getState().banner(`Hired: ${l.role}`, 'BrightPath Learning, education');
  await O('In a small branch everybody touches everything. Serve people well and we grow. Serve them badly and we both feel it.'); await inBranch();
}

// ---------- 5. work, and what work makes possible ----------
async function chWork() { enterTown(at(50, -22.6), 0); workTown(); }
function workTown() {
  placeBello(); const g = G(); town.spots.push({ id: 'branch', pos: () => PLACES.branch, r: 2.2, label: 'Go to work', on: () => G().chapter === 'work', act: () => engine.run(() => loadBranch('BrightPath Learning').then(inBranch)) }, talkSpot('Talk to Mrs Bello', () => engine.run(belloLater), () => !engine.vehicle)); workGoal(); guideTo(G().energy < 40 ? PLACES.home : PLACES.branch); const off = useG.subscribe((n, o) => { if (engine.level !== town) { off(); return; } if (n.energy !== o.energy && Math.floor(n.energy / 5) === Math.floor(o.energy / 5) && n.money === o.money && n.ownGood === o.ownGood) return; workGoal(); if (engine.level === town) guideTo(n.energy < 30 ? PLACES.home : ready() ? PLACES.mentor : PLACES.branch); }); void g;
}
const CAR = 80000; const ready = () => !G().ended && G().car === 'own' && G().ownGood >= 3 && Object.values(G().stars).filter(s => s > 0).length >= 5;
function workGoal() { const g = G(); goal(g.ended ? 'Keep serving, at work and in town' : 'Build a life you can give from', [{ text: 'Shifts passed', done: Object.values(g.stars).filter(s => s > 0).length, of: g.ended ? SHIFTS.length : 5 }, { text: `Buy your own car (${naira(CAR)})`, done: g.car === 'own' ? 1 : 0, of: 1 }, { text: 'Help the town with your own money', done: Math.min(3, g.ownGood), of: 3 }]); }
export const carPrice = CAR;
export function buyCar() { const g = G(); if (g.car === 'own' || !g.pay(CAR)) return false; set({ car: 'own' }); sfx.levelUp(); if (town) { town.car.visible = true; town.car.position.set(44.5, 0, -22.3); town.car.rotation.y = Math.PI / 2; town.car.userData.placed = true; } return true; }
async function belloLater() {
  const g = G(); if (!ready()) { await say('bello', g.energy < 30 ? 'You look like the day I found you. Rest, then ask yourself which part of the work is emptying you.' : g.car === 'own' ? 'Your own car. Now do for this town what we did that first day, with your own money.' : 'How is the work? Notice which tasks fill you and which ones drain you. Hand over the second kind.'); if (g.car !== 'own' && g.money >= CAR) { const c = await ask('bello', `You have ${naira(g.money)}. I know someone selling a good car for ${naira(CAR)}.`, ['Buy it', 'Not yet']); if (c === 0 && buyCar()) await say('bello', 'It is parked outside BrightPath. This one, nobody will take back.'); } return; }
  await say('bello', `${g.served} people served at BrightPath. Your own car. Your own money in this town. And look at you. You are not tired.`); await say('bello', 'That first day I gave you everything and it finished in one evening. This one will last, because it comes from work that fits you.'); await say('bello', 'So here is the question I ask everybody: what problem are you willing to solve, and where in the chain do you fit?'); set({ ended: true }); G().addRep(60); useUI.getState().banner('Chapter one complete', 'The town, and thirteen more industries, are still ahead.'); sfx.levelUp(); workGoal();
}
export async function inBranch() {
  const b = branch!; const idle = () => { shiftOn = false; const g = G(); goal('BrightPath Learning', [{ text: 'Shifts passed', done: Object.values(g.stars).filter(s => s > 0).length, of: SHIFTS.length }, { text: 'People served', done: g.served }]); guideTo(at(2.7, 5.6)); };
  b.spots = [leaveBranch(workTown), { id: 'boss', pos: () => at(2.7, 5.6), r: 1.5, label: 'Plan your next shift', act: () => useUI.getState().open({ kind: 'branch' }) }]; idle(); if (!Object.keys(G().stars).length) { await sleep(0.4); await say('okafor', 'Come to the desk when you are ready for your first shift.'); }
}
/** Starts a shift from the planning sheet. `cover` is the work each colleague takes. */
export async function beginShift(id: number, cover: (Kind | null)[]) {
  const sh = SHIFTS[id - 1], b = branch!; useUI.getState().open(null); guideTo(null); if (id > unlocked()) return; shiftOn = true; const before = Object.keys(G().stars).length; goal(sh.title, [{ text: sh.brief }]); useUI.getState().banner(`Shift ${id}: ${sh.title}`, sh.brief); engine.player.stop(); engine.player.put(at(9.5, 3.2), 0.6); const boss = b.people[0]; boss.p.group.userData.hidden = true;
  const r = await runShift(b, sh, cover); boss.p.group.userData.hidden = false; set({ helper: null }); await until(() => useUI.getState().sheet === null); engine.frozen = false; await inBranch();
  if (r.failed) await say('okafor', G().trust < 25 ? 'Parents are talking. If this continues, we may have to close this branch.' : 'We disappointed people today. Look at what slowed you down: energy, skills, tools, or who was doing what.'); else if (before === 0) await say('okafor', 'Not bad for a first day. Your pay is in. Upgrade what slowed you down, and go and live a little before the next shift.'); else if (id === 10 && r.first) { await say('okafor', 'The inspector passed us with praise. Head office is opening a second branch, and they want people like you in it.'); }
}
export { bond };
