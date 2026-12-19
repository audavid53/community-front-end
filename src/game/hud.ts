import { create } from 'zustand';

/** Transient, non-persisted UI state shared between the canvas engine and React. */
export interface Near { id: string; label: string; kind: 'npc' | 'spot' }
interface Hud {
  near: Near | null;
  waypoint: { x: number; y: number; label: string } | null;
  input: { jx: number; jy: number };
  interactRequest: number;
  setNear: (n: Near | null) => void;
  setWaypoint: (w: Hud['waypoint']) => void;
  requestInteract: () => void;
}
export const useHud = create<Hud>(set => ({
  near: null, waypoint: null, input: { jx: 0, jy: 0 }, interactRequest: 0,
  setNear: near => set(s => (s.near?.id === near?.id ? s : { near })),
  setWaypoint: waypoint => set({ waypoint }),
  requestInteract: () => set(s => ({ interactRequest: s.interactRequest + 1 })),
}));
