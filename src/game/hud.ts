import { create } from 'zustand';

/** Transient, non-persisted UI state shared between the canvas engine and React. */
export interface Near { id: string; label: string; kind: 'npc' | 'spot' }
export interface PadCard { id: string; title: string; body?: string; lines?: string[]; tone?: 'info' | 'work' | 'buy' | 'lock' | 'good'; progress?: number }
interface Hud {
  near: Near | null;
  card: PadCard | null;
  waypoint: { x: number; y: number; label: string; scene?: string } | null;
  input: { jx: number; jy: number };
  interactRequest: number;
  zoom: number;
  zoomed: boolean;
  jump: { x: number; y: number } | null;
  fade: number;
  tapMenu: { name: string; scene: string; inside: string[] } | null;
  setNear: (n: Near | null) => void;
  setCard: (c: PadCard | null) => void;
  setWaypoint: (w: Hud['waypoint']) => void;
  requestInteract: () => void;
  setZoom: (z: number) => void;
}
const sameCard = (a: PadCard | null, b: PadCard | null) => a === b || (!!a && !!b && a.id === b.id && a.title === b.title && a.body === b.body && a.progress === b.progress && (a.lines?.length ?? 0) === (b.lines?.length ?? 0));
export const useHud = create<Hud>(set => ({
  near: null, card: null, waypoint: null, input: { jx: 0, jy: 0 }, interactRequest: 0, zoom: 0, zoomed: false, jump: null, fade: 0, tapMenu: null,
  setNear: near => set(s => (s.near?.id === near?.id && s.near?.label === near?.label ? s : { near })),
  setCard: card => set(s => (sameCard(s.card, card) ? s : { card })),
  setWaypoint: waypoint => set({ waypoint }),
  requestInteract: () => set(s => ({ interactRequest: s.interactRequest + 1 })),
  setZoom: z => set(s => ({ zoom: Math.max(0.45, Math.min(2.4, z)), zoomed: s.zoom !== 0 ? true : s.zoomed })),
}));
