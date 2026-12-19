import type { Scene, SceneId } from './types';
import { CITY } from './city';
import { SCHOOL, MALL, CAFE, UNIVERSITY, BANK, TECH } from './interiors';
export const SCENES: Record<SceneId, Scene> = { city: CITY, school: SCHOOL, mall: MALL, cafe: CAFE, university: UNIVERSITY, bank: BANK, tech: TECH };
export * from './types';
