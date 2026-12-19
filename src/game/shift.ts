import { create } from 'zustand';
import type { Action, Fit } from './types';
import type { CarryKind } from './iso/person';
import type { Situation } from './data/jobs';

/** A shift in progress. Not persisted: leaving the page ends the shift. */
export interface ShiftLog { action: Action; spent: number; fit: Fit }
export interface Shift {
  jobId: string; units: number; goal: number; qualities: number[]; logs: ShiftLog[];
  paid: number; byStation: Record<string, number>; done: boolean;
}
export interface Report { jobId: string; title: string; perf: number; base: number; bonus: number; spent: number; byAction: Record<string, { spent: number; fit: Fit }>; early: boolean }

interface ShiftStore {
  shift: Shift | null;
  carry: { kind: CarryKind; n: number; station: string } | null;
  route: { station: string; idx: number } | null;
  choice: { station: string; task: string; sit: Situation } | null;
  cash: Record<string, number>;          // coins lying on pay-tray pads
  report: Report | null;
  watch: { company: 'bank' | 'tech'; idx: number } | null;
  feedback: string | null;
  set: (p: Partial<ShiftStore>) => void;
}
export const useShift = create<ShiftStore>(set => ({
  shift: null, carry: null, route: null, choice: null, cash: {}, report: null, watch: null, feedback: null,
  set: p => set(p),
}));
export const SHIFT_GOAL = 12;
