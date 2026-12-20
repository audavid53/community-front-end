import { sfx } from './sfx';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Look, Profile, TypeId, PlaceId } from './types';
import { MISSIONS, SIDE, RANKS } from './data/missions';
import { CITY } from './scenes/city';
import type { SceneId } from './scenes/types';
import { STREAK_COINS } from './data/shop';

export type Panel =
  | { kind: 'place'; place: PlaceId }
  | { kind: 'board' } | { kind: 'directory' } | { kind: 'jobboard' }
  | { kind: 'rest'; spot: string } | { kind: 'trivia' } | { kind: 'bus' }
  | { kind: 'npc'; id: string }
  | { kind: 'job'; jobId: string }
  | { kind: 'report' } | { kind: 'lesson'; lessonId: string } | { kind: 'vacancies'; company: 'bank' | 'tech' }
  | { kind: 'phone' } | { kind: 'missions' } | { kind: 'map' } | { kind: 'checkin' } | { kind: 'settings' } | { kind: 'profile' }
  | null;

export interface Message { from: string; text: string; t: number; mine?: boolean }
export interface Toast { id: number; text: string; tone?: 'good' | 'warn' | 'info' }

const today = () => new Date().toLocaleDateString('en-CA');
const ENERGY_PER_MS = 1 / (6 * 60 * 1000); // 1 point every 6 minutes

interface Daily { date: string; meals: number; drinks: Record<string, number>; rest: number; social: number; trivia: boolean; gifts: string[] }
const freshDaily = (): Daily => ({ date: today(), meals: 0, drinks: {}, rest: 0, social: 0, trivia: false, gifts: [] });

export interface State {
  created: boolean; prologueSeen: boolean;
  profile: Profile; look: Look; outfit: string; typeMain: TypeId; typeShadow: TypeId;
  energy: number; lastTick: number; coins: number; xp: number; reputation: number;
  streak: number; lastCheckin: string; daily: Daily;
  inventory: string[]; phoneNumber: string; contacts: string[]; messages: Message[]; unread: number;
  flags: Record<string, boolean>; shifts: Record<string, number>; lastReport: Record<string, { spent: number; perf: number; pay: number }>;
  lessons: string[]; courses: string[]; admittedPreview: boolean; previewSpeed: number;
  pos: { x: number; y: number }; scene: SceneId; paying: Record<string, number>; tutorial: number; wearing: string;
  panel: Panel; toasts: Toast[]; nearbyChat: Message[];
  // actions
  setPanel: (p: Panel) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  dropToast: (id: number) => void;
  tick: () => void;
  ensureDay: () => void;
  maxEnergy: () => number;
  addEnergy: (n: number) => number;
  spendEnergy: (n: number) => void;
  addCoins: (n: number, why?: string) => void;
  spendCoins: (n: number) => boolean;
  addXp: (n: number) => void;
  flag: (f: string) => void;
  admitted: () => boolean;
  rank: () => { name: string; index: number; next?: { name: string; xp: number; needs: string } };
  checkIn: () => number;
  message: (m: Omit<Message, 't'>) => void;
  say: (m: Omit<Message, 't'>) => void;
  reset: () => void;
}

const defaultProfile: Profile = { first: '', last: '', ageGroup: 'unknown', route: '', priority: '', skills: [], admission: 'under_review', fromOnboarding: false };

const initial = () => ({
  created: false, prologueSeen: false,
  profile: defaultProfile, look: { skin: 3, hair: 0, hairColor: 0, outfit: 'tee_purple', body: 'a' } as Look, outfit: 'tee_purple',
  typeMain: 'brain' as TypeId, typeShadow: 'organized' as TypeId,
  energy: 100, lastTick: Date.now(), coins: 200, xp: 0, reputation: 50,
  streak: 0, lastCheckin: '', daily: freshDaily(),
  inventory: [] as string[], phoneNumber: '', contacts: [] as string[], messages: [] as Message[], unread: 0,
  flags: {} as Record<string, boolean>, shifts: {} as Record<string, number>, lastReport: {} as State['lastReport'],
  lessons: [] as string[], courses: [] as string[], admittedPreview: false, previewSpeed: 1,
  pos: { ...CITY.spawn }, scene: 'city' as SceneId, paying: {} as Record<string, number>, tutorial: 0, wearing: '',
  panel: null as Panel, toasts: [] as Toast[], nearbyChat: [] as Message[],
});

let toastId = 1;

export const useGame = create<State>()(persist((set, get) => ({
  ...initial(),
  setPanel: panel => { const had = !!get().panel; if (panel && !had) sfx.open(); else if (!panel && had) sfx.close(); set({ panel }); },
  toast: (text, tone = 'info') => { const id = toastId++; set(s => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] })); setTimeout(() => get().dropToast(id), 3600); },
  dropToast: id => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })),
  ensureDay: () => { if (get().daily.date !== today()) set({ daily: freshDaily() }); },
  maxEnergy: () => 100 + (get().lastCheckin === today() ? 10 : 0),
  tick: () => {
    const s = get(); const now = Date.now(); s.ensureDay();
    const gained = (now - s.lastTick) * ENERGY_PER_MS * s.previewSpeed;
    set({ energy: Math.min(s.maxEnergy(), s.energy + gained), lastTick: now });
  },
  addEnergy: n => { const s = get(); const before = s.energy; const e = Math.min(s.maxEnergy(), before + n); set({ energy: e }); return e - before; },
  spendEnergy: n => set(s => ({ energy: Math.max(0, s.energy - n) })),
  addCoins: (n, why) => { set(s => ({ coins: s.coins + n })); if (why) get().toast(`+${n} coins · ${why}`, 'good'); },
  spendCoins: n => { if (get().coins < n) return false; set(s => ({ coins: s.coins - n })); return true; },
  addXp: n => { const before = get().rank().name; set(s => ({ xp: s.xp + n })); const after = get().rank().name; if (after !== before) { get().toast(`Rank up! You are now ${after}.`, 'good'); sfx.levelUp(); } },
  flag: f => {
    const s = get(); if (s.flags[f]) return;
    set({ flags: { ...s.flags, [f]: true } });
    const m = [...MISSIONS, ...SIDE].find(m => m.flag === f);
    if (m) { s.toast(`Mission complete: ${m.title}`, 'good'); if (m.xp) s.addXp(m.xp); if (m.coins) s.addCoins(m.coins); }
  },
  admitted: () => get().profile.admission === 'admitted' || get().admittedPreview,
  rank: () => {
    const s = get(); let index = 0;
    for (let i = 1; i < RANKS.length; i++) {
      const r = RANKS[i];
      const gateOk = i === 1 || (i === 2 ? s.admitted() && s.lessons.length >= 4 : false);
      if (s.xp >= r.xp && gateOk) index = i; else break;
    }
    const nxt = RANKS[index + 1];
    return { name: RANKS[index].name, index, next: nxt ? { name: nxt.name, xp: nxt.xp, needs: nxt.needs } : undefined };
  },
  checkIn: () => {
    const s = get(); const d = today(); if (s.lastCheckin === d) return 0;
    const y = new Date(Date.now() - 864e5).toLocaleDateString('en-CA');
    const streak = s.lastCheckin === y ? s.streak + 1 : 1;
    const coins = STREAK_COINS(streak);
    set({ streak, lastCheckin: d, coins: s.coins + coins });
    s.flag('checkin');
    return coins;
  },
  message: m => set(s => ({ messages: [...s.messages, { ...m, t: Date.now() }].slice(-80), unread: s.unread + (m.mine ? 0 : 1) })),
  say: m => set(s => ({ nearbyChat: [...s.nearbyChat, { ...m, t: Date.now() }].slice(-30) })),
  reset: () => { localStorage.removeItem('career-arena:v2'); set({ ...initial(), lastTick: Date.now() }); },
}), {
  name: 'career-arena:v2',
  partialize: s => { const { panel, toasts, nearbyChat, ...rest } = s; void panel; void toasts; void nearbyChat; return rest as unknown as State; },
}));

export function readOnboarding(): Partial<Profile> | null {
  try {
    const raw = localStorage.getItem('iplace:onboarding:v1'); if (!raw) return null;
    const p = JSON.parse(raw);
    return { first: p.first || '', last: p.last || '', ageGroup: p.ageGroup || 'unknown', route: p.route || '', priority: p.priority || '', skills: Array.isArray(p.skills) ? p.skills : [], admission: p.admission === 'admitted' ? 'admitted' : 'under_review', fromOnboarding: true };
  } catch { return null; }
}
