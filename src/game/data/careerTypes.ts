import type { Action, Fit, TypeId } from '../types';

export interface CareerType {
  id: TypeId;
  name: string;
  riasec: string[];        // letters, first is primary
  action: Action;
  actionLabel: string;
  superpower: string;
  pick: string;            // quick energy check wording
  color: string;
}

export const CAREER_TYPES: CareerType[] = [
  { id: 'main', name: 'Main Character', riasec: ['E'], action: 'lead', actionLabel: 'Lead', superpower: 'Leads and inspires', pick: 'Taking charge of a group project and getting everyone moving', color: '#f29200' },
  { id: 'sweet', name: 'Sweet Mouth', riasec: ['E'], action: 'persuade', actionLabel: 'Persuade', superpower: 'Persuades and wins trust', pick: 'Talking a market trader down to a fair price', color: '#e2457a' },
  { id: 'plug', name: 'The Plug', riasec: ['E', 'S'], action: 'connect', actionLabel: 'Connect', superpower: 'Connects people and opens doors', pick: 'Introducing two friends who should know each other', color: '#0ba4db' },
  { id: 'creative', name: 'Creative Director', riasec: ['A'], action: 'create', actionLabel: 'Create', superpower: 'Creates original work', pick: 'Designing a flyer or video for an event', color: '#a64ce0' },
  { id: 'brain', name: 'Big Brain', riasec: ['I'], action: 'analyse', actionLabel: 'Analyse', superpower: 'Solves hard problems', pick: 'Figuring out why something keeps going wrong', color: '#2f6bff' },
  { id: 'organized', name: 'Mr./Ms. Organized', riasec: ['C'], action: 'organise', actionLabel: 'Organise', superpower: 'Builds reliable systems', pick: 'Planning an owambe budget down to the last naira', color: '#1f8a70' },
  { id: 'carer', name: 'The Carer', riasec: ['S'], action: 'care', actionLabel: 'Look after and grow', superpower: 'Grows and looks after people', pick: 'Helping a younger cousin finally understand maths', color: '#e46a3c' },
  { id: 'fixer', name: 'The Fixer', riasec: ['R'], action: 'fix', actionLabel: 'Fix and build', superpower: 'Makes things work with tools and hands', pick: 'Getting a dead generator running again', color: '#7a5a2e' },
];

export const typeById = (id: TypeId) => CAREER_TYPES.find(t => t.id === id)!;
export const typeByAction = (a: Action) => CAREER_TYPES.find(t => t.action === a)!;

const OPPOSITE: Record<string, string> = { R: 'S', S: 'R', I: 'E', E: 'I', A: 'C', C: 'A' };

/** How well a task's energiser action fits the player's career type and shadow type. */
export function fitFor(action: Action, main: TypeId, shadow: TypeId): Fit {
  const t = typeByAction(action);
  if (t.id === main) return 'perfect';
  if (t.id === shadow) return 'good';
  const primary = typeById(main).riasec[0];
  if (t.riasec.some(l => OPPOSITE[l] === primary)) return 'stretch';
  return 'neutral';
}

export const FIT_COST: Record<Fit, number> = { perfect: 0.75, good: 1, neutral: 1.25, stretch: 1.5 };
export const FIT_FEEL: Record<Fit, string> = {
  perfect: 'Felt light',
  good: 'Felt fine',
  neutral: 'Felt heavy',
  stretch: 'Felt draining',
};
