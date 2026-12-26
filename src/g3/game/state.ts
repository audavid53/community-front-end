import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { TypeId, Action } from '../../game/types';
import { fitFor, FIT_COST } from '../../game/data/careerTypes';
import { sfx } from '../../game/sfx';
import { engine } from '../core/engine';

/** Where the story is. Each chapter can be resumed from its start. */
export type Chapter = 'film1' | 'feed' | 'event' | 'film2' | 'school' | 'job' | 'work';
export type SkillId = 'teach' | 'make' | 'systems' | 'people' | 'hands';
export type ToolId = 'laptop' | 'printer' | 'tray' | 'chairs' | 'coffee' | 'board' | 'room' | 'hire';

export interface G {
  created: boolean; name: string; look: number; chapter: Chapter; step: number;
  energy: number; money: number; rep: number; food: number; car: 'none' | 'lent' | 'own';
  fed: number; fixed: string[]; trained: number; ownGood: number; ended: boolean;
  type: TypeId | null; shadow: TypeId | null; scores: Partial<Record<TypeId, number>>; sentence: string;
  bond: Record<string, number>; group: string[]; recommended: string[]; helper: string | null;
  role: string | null; skills: Record<SkillId, number>; points: number; tools: Partial<Record<ToolId, number>>;
  trust: number; served: number; stars: Record<number, number>; cover: string[];
  addEnergy: (n: number, quiet?: boolean) => void; addMoney: (n: number, quiet?: boolean) => void; pay: (n: number) => boolean; addRep: (n: number, quiet?: boolean) => void; reset: () => void;
}
const fresh = () => ({
  created: false, name: '', look: 0, chapter: 'film1' as Chapter, step: 0, energy: 34, money: 200, rep: 0, food: 0, car: 'none' as G['car'],
  fed: 0, fixed: [] as string[], trained: 0, ownGood: 0, ended: false, type: null, shadow: null, scores: {}, sentence: '', bond: {}, group: [] as string[], recommended: [] as string[], helper: null,
  role: null, skills: { teach: 0, make: 0, systems: 0, people: 0, hands: 0 }, points: 0, tools: {}, trust: 50, served: 0, stars: {}, cover: [] as string[],
});
export const naira = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG');
/** Reputation is counted in people helped. Every level needs more people than the one before. */
export const LEVELS = [0, 4, 34, 90, 180, 320, 520, 800, 1200, 2000];
export const levelOf = (rep: number) => { let i = 0; while (i < LEVELS.length - 1 && rep >= LEVELS[i + 1]) i++; return i + 1; };
export const LEVEL_NAMES = ['New in town', 'Good neighbour', 'Helper', 'Known name', 'Community builder', 'Mobiliser', 'Pillar', 'Changemaker', 'City builder', 'Legend'];

/** Saves at most twice a second. Energy changes every frame, and writing to the phone's storage that often is slow. */
const waiting = new Map<string, string>(); let timer = 0; const flush = () => { timer = 0; waiting.forEach((v, k) => { try { localStorage.setItem(k, v); } catch { /* storage is full or blocked */ } }); waiting.clear(); };
const lazyStore = { getItem: (k: string) => waiting.get(k) ?? localStorage.getItem(k), setItem: (k: string, v: string) => { waiting.set(k, v); timer ||= window.setTimeout(flush, 500); }, removeItem: (k: string) => { waiting.delete(k); localStorage.removeItem(k); } };
window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

export const useG = create<G>()(persist((set, get) => ({
  ...fresh(),
  addEnergy: (n, quiet) => { const e = Math.max(0, Math.min(100, get().energy + n)); set({ energy: e }); if (!quiet && Math.abs(n) >= 1) engine.popPlayer(`${n > 0 ? '+' : '−'}${Math.abs(Math.round(n))} energy`, n > 0 ? 'energy' : 'bad'); },
  addMoney: (n, quiet) => { set({ money: Math.max(0, get().money + n) }); if (!quiet) { engine.popPlayer(`${n > 0 ? '+' : '−'}${naira(Math.abs(n))}`, n > 0 ? 'gold' : 'bad'); if (n > 0) sfx.coin(); } },
  pay: n => { if (get().money < n) return false; get().addMoney(-n); return true; },
  addRep: (n, quiet) => { const a = levelOf(get().rep); const rep = Math.max(0, get().rep + n); set({ rep }); const b = levelOf(rep); if (b > a && !quiet) { sfx.levelUp(); useUI.getState().banner(`Level ${b}: ${LEVEL_NAMES[b - 1]}`, 'People in town know you a little better.'); } },
  reset: () => { useG.persist.clearStorage(); set(fresh()); flush(); location.reload(); },
}), { name: 'arena3d:v2', version: 1, storage: createJSONStorage(() => lazyStore) }));

export interface Line { who: string; text: string; face?: string; choices?: string[]; pick?: (i: number) => void; next?: () => void }
export interface Banner { id: number; title: string; sub?: string }
export interface Goal { title: string; items: { text: string; done?: number; of?: number }[] }
export type Sheet = { kind: 'peer'; id: string } | { kind: 'food' } | { kind: 'home' } | { kind: 'branch' } | { kind: 'board' } | { kind: 'jobs' } | { kind: 'chain' } | { kind: 'finder' } | { kind: 'puzzle'; q: string; opts: string[]; done: (i: number) => void } | { kind: 'report' } | { kind: 'help' } | { kind: 'level'; lv: number; title: string; text: string; btn: string; done: () => void } | null;
interface UI {
  line: Line | null; goal: Goal | null; prompt: { label: string; act: () => void } | null; banners: Banner[]; sheet: Sheet; fade: string | null; scene: string; compass: number | null;
  hold: { label: string; t: number; bad?: boolean } | null; /** Shows how to walk. */ hint: boolean; clock: number | null; /** Money already laid on a floor marker but not yet taken. */ spending: number;
  banner: (title: string, sub?: string) => void; open: (s: Sheet) => void;
}
let bid = 1;
export const useUI = create<UI>()((set, get) => ({
  line: null, goal: null, prompt: null, banners: [], sheet: null, fade: null, scene: '', compass: null, hold: null, hint: false, clock: null, spending: 0,
  banner: (title, sub) => { const id = bid++; set({ banners: [...get().banners, { id, title, sub }].slice(-2) }); setTimeout(() => set({ banners: get().banners.filter(b => b.id !== id) }), 3600); },
  open: sheet => { engine.frozen = !!sheet; if (sheet) sfx.open(); else sfx.close(); set({ sheet }); },
}));

// ---------- the energy rule taught in the course: work that fits you costs less ----------
export const ACTION_SKILL: Record<Action, SkillId> = { care: 'teach', lead: 'teach', create: 'make', organise: 'systems', analyse: 'systems', persuade: 'people', connect: 'people', fix: 'hands' };
export const fitOf = (a: Action) => { const g = useG.getState(); return g.type ? fitFor(a, g.type, g.shadow ?? g.type) : 'neutral'; };
export const energyCost = (a: Action, base: number) => base * FIT_COST[fitOf(a)] * (1 - 0.1 * useG.getState().skills[ACTION_SKILL[a]]);
/** Tired people move and work slowly. */
export const pace = () => { const e = useG.getState().energy; return e <= 1 ? 0.45 : e < 25 ? 0.7 : e < 45 ? 0.87 : 1; };
