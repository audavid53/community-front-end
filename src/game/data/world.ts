import type { PlaceId } from '../types';

export const TILE = 32;
export const WORLD_W = 2048;
export const WORLD_H = 1472;
export const SPAWN = { x: 1020, y: 860 };

export interface Rect { x: number; y: number; w: number; h: number }

export interface Building extends Rect {
  id: PlaceId;
  name: string;
  short: string;
  height: number;          // facade height drawn above the footprint's bottom edge
  wall: string;
  roof: string;
  trim: string;
  sign: string;
  door: { x: number; y: number };
  asset: string;           // manifest key, e.g. "building.cafe"
  kind: 'learning' | 'employer' | 'company' | 'social' | 'shop';
}

/** Footprints are the solid base. The facade is drawn as the bottom `height` px of the footprint; the rest is roof. */
export const BUILDINGS: Building[] = [
  { id: 'university', name: 'Compass University', short: 'University', x: 760, y: 110, w: 520, h: 270, height: 150, wall: '#f3ead8', roof: '#6225e6', trim: '#3d1499', sign: 'COMPASS UNIVERSITY', door: { x: 1020, y: 380 }, asset: 'building.university', kind: 'learning' },
  { id: 'school', name: 'Lagoonview College', short: 'School', x: 170, y: 290, w: 400, h: 230, height: 130, wall: '#fff3d6', roof: '#c2410c', trim: '#7c2d12', sign: 'LAGOONVIEW COLLEGE', door: { x: 370, y: 520 }, asset: 'building.school', kind: 'employer' },
  { id: 'bank', name: 'Oakline Bank', short: 'Bank', x: 1480, y: 190, w: 300, h: 210, height: 140, wall: '#e8f1f8', roof: '#14532d', trim: '#0f3d22', sign: 'OAKLINE BANK', door: { x: 1630, y: 400 }, asset: 'building.bank', kind: 'company' },
  { id: 'tech', name: 'Bytehive Labs', short: 'Tech company', x: 1500, y: 590, w: 320, h: 200, height: 130, wall: '#eef0ff', roof: '#1e293b', trim: '#0f172a', sign: 'BYTEHIVE LABS', door: { x: 1660, y: 790 }, asset: 'building.tech', kind: 'company' },
  { id: 'mall', name: 'Eko Shopping Plaza', short: 'Shopping Plaza', x: 1440, y: 1040, w: 430, h: 240, height: 140, wall: '#fff7ed', roof: '#f29200', trim: '#9a5b00', sign: 'EKO SHOPPING PLAZA', door: { x: 1655, y: 1280 }, asset: 'building.mall', kind: 'shop' },
  { id: 'cafe', name: 'Brew & Buka Cafe', short: 'Cafe', x: 200, y: 720, w: 320, h: 200, height: 120, wall: '#fdf0e1', roof: '#7c3f1d', trim: '#4a2410', sign: 'BREW & BUKA', door: { x: 360, y: 920 }, asset: 'building.cafe', kind: 'social' },
];

export const PLAZA: Rect = { x: 700, y: 520, w: 650, h: 470 };
export const PARK: Rect = { x: 170, y: 1060, w: 980, h: 370 };
export const ROAD: Rect = { x: 1910, y: 0, w: 90, h: WORLD_H };

/** Paved walkways drawn on the grass (no collision). */
export const PATHS: Rect[] = [
  { x: 985, y: 380, w: 70, h: 140 },      // plaza → university
  { x: 340, y: 520, w: 60, h: 110 },      // school door stub
  { x: 340, y: 590, w: 360, h: 60 },      // → plaza west
  { x: 520, y: 800, w: 180, h: 60 },      // cafe side → plaza
  { x: 330, y: 920, w: 60, h: 140 },      // cafe door → park
  { x: 1600, y: 400, w: 60, h: 230 },     // bank door down
  { x: 1350, y: 590, w: 310, h: 50 },     // → plaza east (north)
  { x: 1350, y: 860, w: 120, h: 50 },     // plaza east → tech/mall connector
  { x: 1420, y: 790, w: 270, h: 50 },     // tech door
  { x: 1420, y: 790, w: 50, h: 540 },     // down to mall front
  { x: 1420, y: 1280, w: 270, h: 60 },    // mall door
  { x: 610, y: 990, w: 70, h: 80 },       // plaza → park gate
  { x: 1870, y: 640, w: 50, h: 60 },      // bus stop pad
  { x: 1690, y: 640, w: 190, h: 50 },     // to bus stop
];

export type PropKind = 'palm' | 'tree' | 'bush' | 'lamp' | 'bench' | 'flowers' | 'fountain' | 'board' | 'kiosk' | 'jobboard' | 'chess' | 'pond' | 'busstop' | 'umbrella' | 'bin';

export interface Prop { kind: PropKind; x: number; y: number; solid?: Rect; label?: string; flip?: boolean }

const solid = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

export const PROPS: Prop[] = [
  // Plaza
  { kind: 'fountain', x: 1025, y: 760, solid: solid(975, 725, 100, 60) },
  { kind: 'board', x: 880, y: 640, solid: solid(856, 628, 48, 14), label: 'Information board' },
  { kind: 'kiosk', x: 1170, y: 640, solid: solid(1150, 628, 40, 14), label: 'Directory' },
  { kind: 'jobboard', x: 1020, y: 935, solid: solid(990, 925, 60, 12), label: 'Job board' },
  { kind: 'bench', x: 820, y: 860 }, { kind: 'bench', x: 1230, y: 860 },
  { kind: 'flowers', x: 760, y: 560 }, { kind: 'flowers', x: 1290, y: 560 }, { kind: 'flowers', x: 760, y: 950 }, { kind: 'flowers', x: 1290, y: 950 },
  { kind: 'lamp', x: 720, y: 540 }, { kind: 'lamp', x: 1330, y: 540 }, { kind: 'lamp', x: 720, y: 970 }, { kind: 'lamp', x: 1330, y: 970 },
  { kind: 'umbrella', x: 1250, y: 720 }, { kind: 'umbrella', x: 800, y: 720 },
  // University lawn
  { kind: 'palm', x: 740, y: 420, solid: solid(732, 412, 16, 10) }, { kind: 'palm', x: 1300, y: 420, solid: solid(1292, 412, 16, 10) },
  { kind: 'palm', x: 940, y: 470, solid: solid(932, 462, 16, 10) }, { kind: 'palm', x: 1100, y: 470, solid: solid(1092, 462, 16, 10), flip: true },
  { kind: 'flowers', x: 900, y: 410 }, { kind: 'flowers', x: 1140, y: 410 },
  // School yard
  { kind: 'tree', x: 130, y: 600, solid: solid(120, 592, 20, 12) }, { kind: 'tree', x: 600, y: 520, solid: solid(590, 512, 20, 12) },
  { kind: 'bush', x: 220, y: 560 }, { kind: 'bush', x: 520, y: 560 },
  // Cafe front
  { kind: 'umbrella', x: 470, y: 980 }, { kind: 'umbrella', x: 250, y: 980 },
  { kind: 'palm', x: 160, y: 900, solid: solid(152, 892, 16, 10) },
  // East side
  { kind: 'palm', x: 1440, y: 440, solid: solid(1432, 432, 16, 10) }, { kind: 'palm', x: 1830, y: 470, solid: solid(1822, 462, 16, 10), flip: true },
  { kind: 'tree', x: 1460, y: 900, solid: solid(1450, 892, 20, 12) }, { kind: 'bush', x: 1760, y: 840 },
  { kind: 'lamp', x: 1700, y: 620 }, { kind: 'busstop', x: 1890, y: 660, solid: solid(1866, 650, 50, 12), label: 'Bus stop' },
  { kind: 'palm', x: 1380, y: 1210, solid: solid(1372, 1202, 16, 10) }, { kind: 'bin', x: 1720, y: 1330 },
  // Park
  { kind: 'tree', x: 260, y: 1150, solid: solid(250, 1142, 20, 12) }, { kind: 'tree', x: 420, y: 1300, solid: solid(410, 1292, 20, 12) },
  { kind: 'tree', x: 780, y: 1140, solid: solid(770, 1132, 20, 12) }, { kind: 'tree', x: 1080, y: 1260, solid: solid(1070, 1252, 20, 12) },
  { kind: 'palm', x: 960, y: 1380, solid: solid(952, 1372, 16, 10) }, { kind: 'palm', x: 230, y: 1390, solid: solid(222, 1382, 16, 10) },
  { kind: 'pond', x: 600, y: 1300, solid: solid(510, 1265, 180, 70) },
  { kind: 'bench', x: 360, y: 1200 }, { kind: 'bench', x: 880, y: 1220 }, { kind: 'bench', x: 700, y: 1400 },
  { kind: 'chess', x: 980, y: 1140, solid: solid(964, 1132, 32, 14), label: 'Chess and trivia table' },
  { kind: 'bush', x: 520, y: 1110 }, { kind: 'bush', x: 1100, y: 1380 }, { kind: 'flowers', x: 300, y: 1260 }, { kind: 'flowers', x: 820, y: 1330 },
];

export type InteractionKind =
  | { type: 'place'; place: PlaceId }
  | { type: 'board' } | { type: 'directory' } | { type: 'jobboard' }
  | { type: 'rest'; spot: string } | { type: 'trivia' } | { type: 'bus' };

export interface Interactable { id: string; x: number; y: number; r: number; label: string; kind: InteractionKind }

export const INTERACTABLES: Interactable[] = [
  ...BUILDINGS.map(b => ({ id: 'door_' + b.id, x: b.door.x, y: b.door.y + 14, r: 46, label: b.kind === 'company' ? `Visit ${b.name}` : `Enter ${b.name}`, kind: { type: 'place', place: b.id } as InteractionKind })),
  { id: 'board', x: 880, y: 660, r: 44, label: 'Read the information board', kind: { type: 'board' } },
  { id: 'directory', x: 1170, y: 660, r: 44, label: 'Open the organisation directory', kind: { type: 'directory' } },
  { id: 'jobboard', x: 1020, y: 955, r: 46, label: 'Check the job board', kind: { type: 'jobboard' } },
  { id: 'bench1', x: 360, y: 1215, r: 40, label: 'Sit and rest', kind: { type: 'rest', spot: 'Park bench' } },
  { id: 'bench2', x: 880, y: 1235, r: 40, label: 'Sit and rest', kind: { type: 'rest', spot: 'Park bench' } },
  { id: 'bench3', x: 700, y: 1415, r: 40, label: 'Sit and rest', kind: { type: 'rest', spot: 'Park bench' } },
  { id: 'chess', x: 980, y: 1160, r: 44, label: 'Play a quick trivia round', kind: { type: 'trivia' } },
  { id: 'bus', x: 1890, y: 680, r: 44, label: 'Bus stop (more districts soon)', kind: { type: 'bus' } },
];

export const SOLIDS: Rect[] = [
  ...BUILDINGS.map(b => ({ x: b.x, y: b.y, w: b.w, h: b.h - 6 })),
  ...PROPS.filter(p => p.solid).map(p => p.solid!),
  { x: 0, y: 0, w: WORLD_W, h: 40 },
  { x: 0, y: 0, w: 40, h: WORLD_H },
  { x: 0, y: WORLD_H - 30, w: WORLD_W, h: 30 },
  { x: ROAD.x - 4, y: 0, w: WORLD_W - ROAD.x + 4, h: WORLD_H },
];

export const PLACE_INFO: Record<PlaceId, { name: string; blurb: string; x: number; y: number }> = {
  plaza: { name: 'Career Plaza', blurb: 'Town square: information board, directory and job board.', x: 1020, y: 860 },
  university: { name: 'Compass University', blurb: 'Learning. The Well, the Market, the Workshop and the Bridge.', x: 1020, y: 420 },
  school: { name: 'Lagoonview College', blurb: 'A secondary school hiring entry-level staff.', x: 370, y: 560 },
  cafe: { name: 'Brew & Buka Cafe', blurb: 'Eat, meet people and recharge.', x: 360, y: 960 },
  park: { name: 'Unity Park', blurb: 'Rest on a bench, play trivia, relax.', x: 640, y: 1180 },
  mall: { name: 'Eko Shopping Plaza', blurb: 'Food court, phones, fashion and more.', x: 1655, y: 1320 },
  bank: { name: 'Oakline Bank', blurb: 'Explore banking careers.', x: 1630, y: 440 },
  tech: { name: 'Bytehive Labs', blurb: 'Explore tech careers.', x: 1660, y: 830 },
};
