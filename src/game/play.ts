import { sfx } from './sfx';
import { useGame } from './store';
import { useShift, type AskSrc, SHIFT_GOAL, type Report } from './shift';
import { jobById, payMultiplier } from './data/jobs';
import { fitFor, FIT_COST } from './data/careerTypes';
import { FOODS, ITEMS, MEALS_PER_DAY } from './data/shop';
import type { Pad } from './scenes/types';
import type { Action } from './types';

export interface Fx { float: (text: string, x: number, y: number, color?: string) => void; coins: (fromX: number, fromY: number, n: number) => void }

/** Energy per unit of work at a neutral fit is about 3.1; a 12-unit shift costs ~27 (perfect) to ~54 (stretch). */
const UNIT_ENERGY = 3;
export const unitCost = (action: Action) => {
  const g = useGame.getState(); const fit = fitFor(action, g.typeMain, g.typeShadow);
  return { fit, cost: Math.round(UNIT_ENERGY * FIT_COST[fit] * 10) / 10 };
};
export const isHired = (job: string) => useGame.getState().shifts[job] !== undefined;
export const payPerUnit = (job: string) => Math.round((jobById(job).salary * 0.7) / SHIFT_GOAL);

export function hire(job: string, fx: Fx, at: Pad) {
  const g = useGame.getState();
  if (isHired(job)) return;
  useGame.setState(s => ({ shifts: { ...s.shifts, [job]: 0 } }));
  g.flag('took_job');
  g.toast(`Hired: ${jobById(job).title}! Step on a yellow work pad to start.`, 'good');
  fx.float('Hired!', at.x + 0.6, at.y + 0.6, '#16a34a');
}

const UNIFORM: Record<string, string> = { security: 'security', teacher: 'teacher' };

/** Returns false if the player can't work this station right now (and says why). */
export function ensureShift(job: string, fx: Fx, x: number, y: number): boolean {
  const g = useGame.getState(); const st = useShift.getState();
  if (!isHired(job)) { fx.float(`Apply first: ${jobById(job).title}`, x, y, '#b45309'); return false; }
  if (st.shift && st.shift.jobId !== job) { fx.float(`Clock out of ${jobById(st.shift.jobId).title} first`, x, y, '#b45309'); return false; }
  if (st.shift?.done) { fx.float('Shift done! Collect pay and clock out', x, y, '#6d28d9'); return false; }
  if (!st.shift) {
    useShift.getState().set({ shift: { jobId: job, units: 0, goal: SHIFT_GOAL, qualities: [], logs: [], paid: 0, byStation: {}, done: false, stars: 0, streak: 0 } });
    if (UNIFORM[job]) useGame.setState({ wearing: g.outfit, outfit: UNIFORM[job] });
    g.toast(`Shift started: ${jobById(job).title}. ${SHIFT_GOAL} pieces of work to finish.`, 'info');
  }
  return true;
}

/** One unit of work done at a station. Returns false if too tired. */
export function workUnit(stationId: string, job: string, task: string, fx: Fx, x: number, y: number): boolean {
  sfx.work();
  const j = jobById(job); const t = j.tasks.find(t => t.id === task)!;
  const { fit, cost } = unitCost(t.action);
  const g = useGame.getState();
  if (g.energy < cost) { fx.float('Too tired! Eat or rest first', x, y, '#dc2626'); return false; }
  g.spendEnergy(cost);
  const s = useShift.getState(); const sh = s.shift!;
  const pay = payPerUnit(job);
  const byStation = { ...sh.byStation, [stationId]: (sh.byStation[stationId] ?? 0) + 1 };
  const units = sh.units + 1;
  const cashPad = cashPadFor(job);
  s.set({ shift: { ...sh, units, byStation, paid: sh.paid + pay, logs: [...sh.logs, { action: t.action, spent: cost, fit }], done: units >= sh.goal }, cash: { ...s.cash, [cashPad]: (s.cash[cashPad] ?? 0) + pay } });
  fx.float(`-⚡${cost}`, x, y, fit === 'perfect' ? '#16a34a' : fit === 'stretch' ? '#dc2626' : '#b45309');
  // every 3rd piece of work at a station, something happens that needs a decision
  if (byStation[stationId] % 3 === 0 && units < sh.goal + 1) {
    const sit = t.pool[Math.floor(Math.random() * t.pool.length)];
    const [src, role] = (ASK[task] ?? 'walkup:Visitor').split(':') as [AskSrc, string];
    s.set({ choice: { station: stationId, task, sit, src, role: role ?? '', open: false, born: performance.now() } });
  }
  if (units >= sh.goal) { g.toast('Shift complete! Grab your pay from the green tray and clock out.', 'good'); }
  return true;
}

/** Who brings each kind of decision. queue = next person in line, walkup = someone walks over, seat = a seated person raises a hand, board = a notice appears on the duty board. */
export const ASK: Record<string, string> = {
  gate: 'queue:Visitor', register: 'board:Duty board', patrol: 'walkup:Student',
  plan: 'board:Staff notice board', class: 'seat:Student', questions: 'queue:Student', grade: 'board:Staff notice board',
  restock: 'board:Manager\'s board', till: 'queue:Customer', greet: 'walkup:Shopper', display: 'board:Manager\'s board',
};
export const boardPadFor = (job: string) => 'board_' + jobById(job).place;
export const starsFor = (q: number) => (q >= 0.9 ? 3 : q >= 0.6 ? 2 : 1);

export function openChoice() { const s = useShift.getState(); if (s.choice && !s.choice.open) s.set({ choice: { ...s.choice, open: true } }); }

export function answerChoice(i: number) {
  const s = useShift.getState(); const c = s.choice; if (!c || !s.shift || c.result) return;
  const ch = c.sit.choices[i];
  const t = jobById(s.shift.jobId).tasks.find(t => t.id === c.task)!;
  const { fit } = unitCost(t.action);
  const extra = Math.round(ch.energy * 0.5 * FIT_COST[fit] * 10) / 10;
  const g = useGame.getState();
  g.spendEnergy(extra);
  const stars = starsFor(ch.quality);
  if (stars === 3) sfx.success(); else if (stars === 1) sfx.fail(); else sfx.pop();
  const streak = stars === 3 ? s.shift.streak + 1 : 0;
  const xp = stars * 2 + (streak >= 3 ? 2 : 0);
  g.addXp(xp);
  const best = c.sit.choices.reduce((b, x, k) => (x.quality > c.sit.choices[b].quality ? k : b), 0);
  const note = ch.note ?? (stars === 3 ? 'Good call. That\'s how a pro handles it.' : stars === 2 ? 'That works, but there was a better option.' : 'That could cause problems later.');
  const cashPad = cashPadFor(s.shift.jobId);
  s.set({
    choice: { ...c, result: { picked: i, best, stars, xp, extra, note, streak } },
    shift: { ...s.shift, stars: s.shift.stars + stars, streak, qualities: [...s.shift.qualities, ch.quality], logs: extra ? [...s.shift.logs, { action: t.action, spent: extra, fit }] : s.shift.logs },
    cash: ch.coins ? { ...s.cash, [cashPad]: (s.cash[cashPad] ?? 0) + ch.coins } : s.cash,
  });
}

/** Close the decision overlay after the result has been shown. */
export function finishChoice() { useShift.getState().set({ choice: null }); }

export const cashPadFor = (job: string) => (jobById(job).place === 'mall' ? 'cash_mall' : 'cash_school');

export function collectCash(padId: string, fx: Fx, x: number, y: number) {
  const s = useShift.getState(); const n = s.cash[padId] ?? 0; if (!n) return;
  s.set({ cash: { ...s.cash, [padId]: 0 } });
  useGame.getState().addCoins(n);
  fx.coins(x, y, n); fx.float(`+${n} coins`, x, y, '#16a34a');
}

export function clockOut(fx: Fx, x: number, y: number) {
  const s = useShift.getState(); const sh = s.shift;
  const g = useGame.getState();
  if (!sh) { fx.float('No shift running', x, y, '#6b7280'); return; }
  const job = jobById(sh.jobId);
  // any coins still on the tray go into your pocket
  const tray = cashPadFor(sh.jobId); const left = s.cash[tray] ?? 0;
  const perf = sh.qualities.length ? sh.qualities.reduce((a, b) => a + b, 0) / sh.qualities.length : 1;
  const salary = g.flags['promo_' + sh.jobId] ? job.promotion.salary : job.salary;
  const bonus = sh.done ? Math.max(0, Math.round(salary * payMultiplier(perf) - sh.paid)) : 0;
  g.addCoins(left + bonus);
  g.addXp(Math.round((30 + perf * 50) * (sh.units / sh.goal)));
  const shifts = { ...g.shifts, [sh.jobId]: (g.shifts[sh.jobId] ?? 0) + (sh.units > 0 ? 1 : 0) };
  const spent = sh.logs.reduce((a, l) => a + l.spent, 0);
  useGame.setState({ shifts, lastReport: { ...g.lastReport, [sh.jobId]: { spent, perf, pay: sh.paid + bonus } }, reputation: Math.max(0, Math.min(100, g.reputation + (perf >= 0.8 ? 2 : perf < 0.5 ? -2 : 0))), ...(g.wearing ? { outfit: g.wearing, wearing: '' } : {}) });
  if (sh.units > 0) g.flag('first_shift');
  if (Object.values(shifts).filter(n => n > 0).length >= 2) g.flag('second_job');
  const byAction: Report['byAction'] = {};
  for (const l of sh.logs) { const a = byAction[l.action] ?? { spent: 0, fit: l.fit }; a.spent += l.spent; byAction[l.action] = a; }
  s.set({ shift: null, carry: null, route: null, choice: null, cash: { ...s.cash, [tray]: 0 }, report: { jobId: sh.jobId, title: g.flags['promo_' + sh.jobId] ? job.promotion.title : job.title, perf, base: sh.paid, bonus, spent, byAction, early: !sh.done } });
  if (left + bonus > 0) fx.coins(x, y, left + bonus);
  g.setPanel({ kind: 'report' });
}

/* ------------- shop, food, recharge ------------- */
export function eat(foodId: string, fx: Fx, x: number, y: number) {
  const s = useGame.getState(); s.ensureDay();
  const f = FOODS.find(f => f.id === foodId)!;
  const d = useGame.getState().daily;
  if (!f.drink && d.meals >= MEALS_PER_DAY) { fx.float(`${MEALS_PER_DAY} meals today. Rest instead.`, x, y, '#b45309'); return; }
  if (f.cap && (d.drinks[f.id] ?? 0) >= f.cap) { fx.float(`Max ${f.cap} a day`, x, y, '#b45309'); return; }
  if (s.energy >= s.maxEnergy()) { fx.float('Energy already full', x, y, '#6b7280'); return; }
  if (!s.spendCoins(f.price)) { fx.float(`Need ${f.price} coins`, x, y, '#dc2626'); return; }
  const got = s.addEnergy(f.energy);
  useGame.setState(st => ({ daily: { ...st.daily, meals: st.daily.meals + (f.drink ? 0 : 1), drinks: f.drink ? { ...st.daily.drinks, [f.id]: (st.daily.drinks[f.id] ?? 0) + 1 } : st.daily.drinks } }));
  fx.float(`${f.name.split(' (')[0]} +⚡${Math.round(got)}`, x, y, '#16a34a');
  s.flag('ate');
}

export function grantItem(id: string) {
  const s = useGame.getState(); const it = ITEMS.find(i => i.id === id)!;
  const patch: Partial<ReturnType<typeof useGame.getState>> = { inventory: [...s.inventory, id] };
  if ((id === 'phone' || id === 'phone_pro') && !s.phoneNumber) patch.phoneNumber = '0' + (800 + Math.floor(Math.random() * 99)) + ' ' + String(Math.floor(1000000 + Math.random() * 8999999)).replace(/(\d{3})(\d{4})/, '$1 $2');
  useGame.setState(patch);
  s.toast(`Bought: ${it.name}!`, 'good');
  if (id === 'phone' || id === 'phone_pro') {
    s.flag('phone');
    s.message({ from: 'Tobi', text: 'Omo, you got a phone! Now you can save people\'s numbers and follow up. Talk to anyone and tap "Save number".' });
    s.message({ from: 'Compass University', text: 'Your application is still under review. We\'ll notify you here.' });
  }
  if (it.outfit) useGame.setState({ outfit: it.outfit, wearing: '' });
}

/** Pay a chunk toward a pad's price. Returns true when fully paid this step. */
export function payStep(padId: string, price: number, fx: Fx, x: number, y: number): boolean {
  const g = useGame.getState();
  const paid = g.paying[padId] ?? 0;
  if (paid >= price) return true;
  if (g.coins <= 0) { fx.float('Out of coins', x, y, '#dc2626'); return false; }
  const chunk = Math.min(price - paid, Math.max(1, Math.ceil(price / 45)), g.coins);
  useGame.setState(s => ({ coins: s.coins - chunk, paying: { ...s.paying, [padId]: paid + chunk } }));
  return paid + chunk >= price;
}
