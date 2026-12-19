// Tile maps for the Career Arena and the team training rooms.
// One tile = one world unit. x runs east, y runs south (world z in 3D).
// Props reference Kenney CC0 models: 'f:' furniture kit, 'n:' nature kit,
// 'p:' procedural pieces drawn by the client (signs, boards, water…).

export type Floor = 'grass' | 'path' | 'plaza' | 'wood' | 'carpet' | 'tile' | 'office' | 'water' | 'mat';

export type ZoneKind = 'company' | 'jobboard' | 'cafe' | 'garden' | 'interview' | 'cowork' | 'station' | 'review' | 'lounge';

export interface Zone {
  id: string;
  name: string;
  kind: ZoneKind;
  x: number;
  y: number;
  w: number;
  h: number;
  floor: Floor;
  walls?: boolean;
  door?: { side: 'n' | 's' | 'e' | 'w'; at: number; width: number };
  companyId?: string;
  skillId?: string;
  color?: string;
}

export interface Prop {
  m: string; // model id, e.g. 'f:desk', 'n:tree_palmTall', 'p:board'
  x: number; // footprint top-left tile
  y: number;
  w?: number; // footprint in tiles (default 1)
  h?: number;
  r?: number; // quarter turns clockwise (0-3)
  e?: number; // elevation (e.g. a monitor on a desk)
  s?: number; // scale
  solid?: boolean;
  color?: string;
  label?: string;
}

export interface MapDef {
  id: string;
  name: string;
  w: number;
  h: number;
  base: Floor;
  decor: { x: number; y: number; w: number; h: number; floor: Floor }[];
  zones: Zone[];
  props: Prop[];
  spawn: { x: number; y: number };
}

// ---------- layout helpers ----------

/** Two desks side by side facing south, with monitors and chairs. */
function deskPod(x: number, y: number): Prop[] {
  return [
    { m: 'f:desk', x, y, solid: true },
    { m: 'f:desk', x: x + 1, y, solid: true },
    { m: 'f:computerScreen', x, y, e: 0.38, s: 0.9 },
    { m: 'f:laptop', x: x + 1, y, e: 0.38 },
    { m: 'f:chairDesk', x, y: y + 1, r: 2 },
    { m: 'f:chairDesk', x: x + 1, y: y + 1, r: 2 },
  ];
}

function roundTable(x: number, y: number): Prop[] {
  return [
    { m: 'f:tableRound', x, y, solid: true },
    { m: 'f:chair', x: x - 1, y, r: 1 },
    { m: 'f:chair', x: x + 1, y, r: 3 },
  ];
}

function companyInterior(z: Zone, color: string, label: string): Prop[] {
  const x0 = z.x;
  const y0 = z.y;
  const doorTop = z.door?.side === 'n';
  // Give each workspace a purpose, with fewer pods and a clear central circulation aisle.
  const podLayouts: Record<string, [number, number][]> = {
    paystack: [[3, 3], [12, 3], [3, 7]],
    flutterwave: [[2, 3], [6, 3], [12, 3], [2, 7]],
    moniepoint: [[3, 3], [12, 3], [12, 7]],
    andela: [[2, 3], [6, 3], [12, 3], [2, 7]],
  };
  const props: Prop[] = [
    { m: 'p:sign', x: x0 + 6, y: y0, w: 6, color, label },
    { m: 'f:bookcaseOpen', x: x0 + 1, y: y0 + 1, solid: true },
    { m: 'f:bookcaseOpen', x: x0 + 2, y: y0 + 1, solid: true },
    { m: 'f:pottedPlant', x: x0 + z.w - 2, y: y0 + 1, solid: true },
    { m: 'f:pottedPlant', x: x0 + 1, y: y0 + z.h - 2, solid: true },
    ...(podLayouts[z.id] ?? [[2, 3], [12, 3], [2, 7]]).flatMap(([x, y]) => deskPod(x0 + x, y0 + y)),
    // lounge corner
    { m: 'f:rugRectangle', x: x0 + 12, y: y0 + 9, w: 3, h: 2, color },
    { m: 'f:loungeSofa', x: x0 + 13, y: y0 + 10, r: 0, solid: true },
    { m: 'f:tableCoffee', x: x0 + 13, y: y0 + 9, solid: true },
    { m: 'f:lampSquareFloor', x: x0 + 15, y: y0 + 10, solid: true },
    // kitchenette and greenery along the walls
    { m: 'f:kitchenCabinet', x: x0 + 1, y: y0 + 5, r: 1, solid: true },
    { m: 'f:kitchenCoffeeMachine', x: x0 + 1, y: y0 + 5, r: 1, e: 0.42 },
    { m: 'f:kitchenFridgeSmall', x: x0 + 1, y: y0 + 6, r: 1, solid: true },
    { m: 'f:plantSmall2', x: x0 + 5, y: y0 + 1, s: 2 },
    { m: 'f:plantSmall3', x: x0 + 11, y: y0 + 1, s: 2 },
    { m: 'f:pottedPlant', x: x0 + 6, y: y0 + 5 },
    { m: 'f:pottedPlant', x: x0 + 11, y: y0 + 5 },
    { m: 'f:trashcan', x: x0 + 16, y: y0 + 6 },
    { m: 'f:cardboardBoxClosed', x: x0 + 16, y: y0 + 7 },
    // meeting table
    { m: 'f:tableCloth', x: x0 + 7, y: y0 + 7, solid: true },
    { m: 'f:chairCushion', x: x0 + 6, y: y0 + 7, r: 1 },
    { m: 'f:chairCushion', x: x0 + 8, y: y0 + 7, r: 3 },
  ];
  if (!doorTop) props.push({ m: 'f:pottedPlant', x: x0 + 15, y: y0 + 1, solid: true }, { m: 'f:televisionModern', x: x0 + 4, y: y0 + 1, s: 1.2 });
  else props.push({ m: 'f:televisionModern', x: x0 + 15, y: y0 + 1, s: 1.2 });
  return props;
}

function scatter(seed: number, kinds: string[], cells: [number, number][], every = 3): Prop[] {
  return cells.filter((_, i) => (i * 7 + seed) % every === 0).map(([x, y], i) => ({ m: kinds[(i + seed) % kinds.length], x, y, s: 0.9 + ((i * 13) % 5) * 0.05, solid: kinds[(i + seed) % kinds.length].includes('tree') }));
}

// ---------- Career Arena ----------

const arenaZones: Zone[] = [
  { id: 'paystack', name: 'Paystack HQ', kind: 'company', companyId: 'paystack', x: 1, y: 1, w: 18, h: 13, floor: 'office', walls: true, door: { side: 's', at: 8, width: 3 }, color: '#0BA4DB' },
  { id: 'cafe', name: 'Mama Put Café', kind: 'cafe', x: 23, y: 1, w: 18, h: 11, floor: 'wood', walls: true, door: { side: 's', at: 7, width: 4 }, color: '#F2A51A' },
  { id: 'flutterwave', name: 'Flutterwave HQ', kind: 'company', companyId: 'flutterwave', x: 45, y: 1, w: 18, h: 13, floor: 'office', walls: true, door: { side: 's', at: 7, width: 3 }, color: '#F29200' },
  { id: 'garden', name: 'Chill Garden', kind: 'garden', x: 1, y: 17, w: 16, h: 10, floor: 'grass', color: '#14996A' },
  { id: 'jobboard', name: 'Job Board Plaza', kind: 'jobboard', x: 22, y: 16, w: 20, h: 12, floor: 'plaza', color: '#5C6AD6' },
  { id: 'cowork', name: 'Co-work Café', kind: 'cowork', x: 47, y: 16, w: 16, h: 12, floor: 'carpet', walls: true, door: { side: 'w', at: 4, width: 3 }, color: '#C2410C' },
  { id: 'moniepoint', name: 'Moniepoint HQ', kind: 'company', companyId: 'moniepoint', x: 1, y: 30, w: 18, h: 13, floor: 'office', walls: true, door: { side: 'n', at: 8, width: 3 }, color: '#0357EE' },
  { id: 'interview', name: 'Interview Lounge', kind: 'interview', x: 23, y: 32, w: 18, h: 11, floor: 'carpet', walls: true, door: { side: 'n', at: 7, width: 4 }, color: '#384294' },
  { id: 'andela', name: 'Andela HQ', kind: 'company', companyId: 'andela', x: 45, y: 30, w: 18, h: 13, floor: 'office', walls: true, door: { side: 'n', at: 7, width: 3 }, color: '#1F8A70' },
];

const z = (id: string) => arenaZones.find((zz) => zz.id === id)!;

// open grass strips between buildings, used for trees and flowers
// (door approaches are left clear)
const grassCells: [number, number][] = [];
for (let x = 23; x <= 40; x++) if (x < 29 || x > 34) grassCells.push([x, 12], [x, 13], [x, 30], [x, 31]);
for (let y = 16; y <= 27; y++) if (y < 19 || y > 23) grassCells.push([45, y], [46, y]);
for (let y = 30; y <= 42; y++) grassCells.push([22, y]);
const borderCells: [number, number][] = [];
for (let x = 0; x < 64; x += 2) borderCells.push([x, 0], [x, 43]);
for (let y = 2; y < 43; y += 2) borderCells.push([0, y], [63, y]);

export const ARENA: MapDef = {
  id: 'arena',
  name: 'Career Arena · Lagos',
  w: 64,
  h: 44,
  base: 'grass',
  decor: [
    { x: 0, y: 14, w: 64, h: 2, floor: 'path' },
    { x: 0, y: 28, w: 64, h: 2, floor: 'path' },
    { x: 19, y: 0, w: 3, h: 44, floor: 'path' },
    { x: 42, y: 0, w: 3, h: 44, floor: 'path' },
    { x: 17, y: 16, w: 5, h: 12, floor: 'path' },
    { x: 42, y: 19, w: 5, h: 5, floor: 'path' },
    { x: 29, y: 12, w: 6, h: 2, floor: 'path' },
    { x: 29, y: 30, w: 6, h: 2, floor: 'path' },
  ],
  zones: arenaZones,
  props: [
    ...companyInterior(z('paystack'), '#0BA4DB', 'Paystack'),
    ...companyInterior(z('flutterwave'), '#F29200', 'Flutterwave'),
    ...companyInterior(z('moniepoint'), '#0357EE', 'Moniepoint'),
    ...companyInterior(z('andela'), '#1F8A70', 'Andela'),

    // Mama Put Café
    { m: 'p:sign', x: 29, y: 1, w: 6, color: '#F2A51A', label: 'Mama Put Café' },
    ...[25, 26, 27, 28, 29, 30].map((x): Prop => ({ m: 'f:kitchenCabinet', x, y: 2, solid: true })),
    { m: 'f:kitchenCoffeeMachine', x: 26, y: 2, e: 0.42 },
    { m: 'f:kitchenBlender', x: 28, y: 2, e: 0.42 },
    { m: 'f:kitchenFridgeLarge', x: 24, y: 2, solid: true },
    { m: 'f:kitchenStove', x: 31, y: 2, solid: true },
    ...[25, 26, 27, 28, 29, 30].map((x): Prop => ({ m: 'f:stoolBar', x, y: 3 })),
    ...roundTable(34, 3),
    ...roundTable(38, 3),
    ...roundTable(26, 7),
    ...roundTable(31, 7),
    ...roundTable(36, 7),
    { m: 'f:rugRound', x: 30, y: 6, w: 3, h: 3, color: '#F2A51A' },
    { m: 'f:pottedPlant', x: 24, y: 9, solid: true },
    { m: 'f:pottedPlant', x: 39, y: 9, solid: true },
    { m: 'f:radio', x: 39, y: 2, solid: true },

    // Chill Garden
    { m: 'p:water', x: 5, y: 21, w: 4, h: 3, solid: true },
    { m: 'n:lily_large', x: 6, y: 22, e: 0.02 },
    { m: 'n:tree_palmTall', x: 2, y: 18, solid: true },
    { m: 'n:tree_oak', x: 14, y: 18, s: 1.2, solid: true },
    { m: 'n:tree_default', x: 2, y: 25, solid: true },
    { m: 'n:tree_palmBend', x: 14, y: 25, solid: true },
    { m: 'f:loungeChairRelax', x: 10, y: 21, r: 1 },
    { m: 'f:loungeChairRelax', x: 10, y: 23, r: 1 },
    { m: 'f:benchCushion', x: 5, y: 19, solid: true },
    { m: 'f:benchCushion', x: 6, y: 19, solid: true },
    { m: 'n:log_large', x: 5, y: 25, solid: true },
    { m: 'n:stump_round', x: 8, y: 25 },
    { m: 'n:campfire_stones', x: 12, y: 21, solid: true },
    ...['n:flower_redA', 'n:flower_yellowB', 'n:flower_purpleA', 'n:flower_redC', 'n:flower_yellowA', 'n:plant_bush'].map((m, i): Prop => ({ m, x: 3 + i * 2, y: 20 + (i % 2) * 6 })),

    // Job Board Plaza
    { m: 'p:fountain', x: 30, y: 20, w: 4, h: 4, solid: true },
    { m: 'p:board', x: 24, y: 17, w: 4, color: '#0BA4DB', label: 'Paystack', solid: true },
    { m: 'p:board', x: 36, y: 17, w: 4, color: '#F29200', label: 'Flutterwave', solid: true },
    { m: 'p:board', x: 24, y: 26, w: 4, color: '#0357EE', label: 'Moniepoint', solid: true },
    { m: 'p:board', x: 36, y: 26, w: 4, color: '#1F8A70', label: 'Andela', solid: true },
    { m: 'p:board', x: 31, y: 17, w: 2, color: '#5C6AD6', label: 'JOBS', solid: true },
    { m: 'f:bench', x: 29, y: 19, r: 0 },
    { m: 'f:bench', x: 34, y: 24, r: 2 },
    { m: 'n:tree_palmTall', x: 22, y: 16, solid: true },
    { m: 'n:tree_palmTall', x: 41, y: 16, solid: true },
    { m: 'n:tree_palmShort', x: 22, y: 27, solid: true },
    { m: 'n:tree_palmShort', x: 41, y: 27, solid: true },
    { m: 'n:pot_large', x: 28, y: 22, solid: true },
    { m: 'n:pot_large', x: 35, y: 22, solid: true },

    // Co-work Café: shared hot desks where gig work is done (first come, first served)
    ...deskPod(50, 17),
    ...deskPod(54, 17),
    ...deskPod(58, 17),
    ...deskPod(50, 24),
    ...deskPod(54, 24),
    ...deskPod(58, 24),
    { m: 'f:kitchenCabinet', x: 61, y: 20, solid: true },
    { m: 'f:kitchenCoffeeMachine', x: 61, y: 20, e: 0.42 },
    { m: 'f:kitchenCabinet', x: 61, y: 21, solid: true },
    { m: 'f:pottedPlant', x: 61, y: 17, solid: true },
    { m: 'f:pottedPlant', x: 61, y: 26, solid: true },

    // Interview Lounge
    { m: 'f:loungeDesignSofa', x: 25, y: 35, r: 0, solid: true },
    { m: 'f:tableCoffeeGlass', x: 25, y: 37, solid: true },
    { m: 'f:loungeDesignChair', x: 25, y: 39, r: 2 },
    { m: 'f:loungeDesignSofa', x: 36, y: 35, r: 0, solid: true },
    { m: 'f:tableCoffeeGlass', x: 36, y: 37, solid: true },
    { m: 'f:loungeDesignChair', x: 36, y: 39, r: 2 },
    { m: 'f:rugRounded', x: 29, y: 36, w: 6, h: 3, color: '#384294' },
    { m: 'f:bookcaseClosedWide', x: 30, y: 41, r: 2, solid: true },
    { m: 'f:pottedPlant', x: 24, y: 41, solid: true },
    { m: 'f:pottedPlant', x: 39, y: 41, solid: true },
    { m: 'f:lampRoundFloor', x: 39, y: 34, solid: true },

    // outdoors
    ...scatter(1, ['n:flower_redA', 'n:flower_yellowA', 'n:plant_bush', 'n:flower_purpleB', 'n:tree_palmShort', 'n:grass_large'], grassCells, 3),
    // Preserve original sprite variants while opening views through the perimeter canopy.
    ...scatter(2, ['n:tree_palmTall', 'n:tree_default', 'n:tree_oak', 'n:tree_palmDetailedTall', 'n:tree_fat'], borderCells, 1).filter((_, i) => i % 2 === 0),
  ],
  spawn: { x: 32, y: 25 },
};

// ---------- Team training room ----------

export function trainingRoom(teamName: string, skills: { id: string; name: string; color: string }[]): MapDef {
  const zones: Zone[] = [
    { id: 'room', name: `${teamName} training room`, kind: 'lounge', x: 0, y: 0, w: 34, h: 22, floor: 'wood', walls: true },
    { id: 'review', name: 'Peer review table', kind: 'review', x: 12, y: 12, w: 10, h: 7, floor: 'carpet', color: '#5C6AD6' },
  ];
  const props: Prop[] = [
    { m: 'p:board', x: 13, y: 1, w: 8, color: '#5C6AD6', label: 'Sprint goals', solid: true },
    { m: 'f:tableCross', x: 15, y: 14, w: 4, h: 3, solid: true, s: 1 },
    { m: 'f:chairModernCushion', x: 14, y: 15, r: 1 },
    { m: 'f:chairModernCushion', x: 19, y: 15, r: 3 },
    { m: 'f:chairModernCushion', x: 16, y: 13, r: 2 },
    { m: 'f:chairModernCushion', x: 17, y: 17, r: 0 },
    { m: 'f:loungeSofa', x: 26, y: 19, solid: true },
    { m: 'f:loungeSofa', x: 27, y: 19, solid: true },
    { m: 'f:pottedPlant', x: 1, y: 1, solid: true },
    { m: 'f:pottedPlant', x: 32, y: 1, solid: true },
    { m: 'f:pottedPlant', x: 1, y: 20, solid: true },
    { m: 'f:bookcaseOpen', x: 10, y: 1, solid: true },
    { m: 'f:bookcaseOpen', x: 23, y: 1, solid: true },
  ];
  // six skill stations: 3 on the left, 3 on the right
  skills.forEach((s, i) => {
    const left = i < 3;
    const sx = left ? 2 : 25;
    const sy = 3 + (i % 3) * 5;
    zones.push({ id: `station-${s.id}`, name: `${s.name} station`, kind: 'station', skillId: s.id, x: sx, y: sy, w: 7, h: 4, floor: 'mat', color: s.color });
    props.push(...deskPod(sx + 2, sy + 1), { m: 'p:board', x: sx + 2, y: sy, w: 3, color: s.color, label: s.name });
  });
  return { id: 'training', name: `${teamName} training room`, w: 34, h: 22, base: 'wood', decor: [], zones, props, spawn: { x: 17, y: 9 } };
}

// ---------- work seats ----------

/** Desk chairs inside a zone, in a stable order. Sitting in one is how work gets done. */
export function workSeats(def: MapDef, zoneId: string): { x: number; y: number }[] {
  const zone = def.zones.find((z) => z.id === zoneId);
  if (!zone) return [];
  return def.props
    .filter((p) => p.m === 'f:chairDesk' && p.x >= zone.x && p.y >= zone.y && p.x < zone.x + zone.w && p.y < zone.y + zone.h)
    .map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 }));
}

export const SEAT_RADIUS = 0.7; // how close to a chair counts as sitting in it

// ---------- grid helpers ----------

export interface Grid {
  w: number;
  h: number;
  solid: Uint8Array;
}

export function buildGrid(def: MapDef): Grid {
  const solid = new Uint8Array(def.w * def.h);
  const set = (x: number, y: number, v: number) => {
    if (x >= 0 && y >= 0 && x < def.w && y < def.h) solid[y * def.w + x] = v;
  };
  for (let x = 0; x < def.w; x++) {
    set(x, 0, 1);
    set(x, def.h - 1, 1);
  }
  for (let y = 0; y < def.h; y++) {
    set(0, y, 1);
    set(def.w - 1, y, 1);
  }
  for (const zn of def.zones) {
    if (!zn.walls) continue;
    for (let x = zn.x; x < zn.x + zn.w; x++) {
      set(x, zn.y, 1);
      set(x, zn.y + zn.h - 1, 1);
    }
    for (let y = zn.y; y < zn.y + zn.h; y++) {
      set(zn.x, y, 1);
      set(zn.x + zn.w - 1, y, 1);
    }
    for (const [dx, dy] of doorTiles(zn)) set(dx, dy, 0);
  }
  for (const p of def.props) {
    if (!p.solid) continue;
    for (let y = p.y; y < p.y + (p.h ?? 1); y++) for (let x = p.x; x < p.x + (p.w ?? 1); x++) set(x, y, 1);
  }
  return { w: def.w, h: def.h, solid };
}

export function doorTiles(zn: Zone): [number, number][] {
  if (!zn.door) return [];
  const out: [number, number][] = [];
  for (let i = 0; i < zn.door.width; i++) {
    const a = zn.door.at + i;
    if (zn.door.side === 'n') out.push([zn.x + a, zn.y]);
    if (zn.door.side === 's') out.push([zn.x + a, zn.y + zn.h - 1]);
    if (zn.door.side === 'w') out.push([zn.x, zn.y + a]);
    if (zn.door.side === 'e') out.push([zn.x + zn.w - 1, zn.y + a]);
  }
  return out;
}

export function isSolid(g: Grid, x: number, y: number): boolean {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= g.w || ty >= g.h) return true;
  return g.solid[ty * g.w + tx] === 1;
}

/** The most specific zone at a tile position (smaller zones win over the room itself). */
export function zoneAt(def: MapDef, x: number, y: number): Zone | undefined {
  let best: Zone | undefined;
  for (const zn of def.zones) {
    if (x >= zn.x && x < zn.x + zn.w && y >= zn.y && y < zn.y + zn.h) {
      if (!best || zn.w * zn.h < best.w * best.h) best = zn;
    }
  }
  return best;
}

/** A walkable tile inside a zone, near its middle. */
export function openTileIn(g: Grid, zn: Zone): { x: number; y: number } {
  const cx = Math.floor(zn.x + zn.w / 2);
  const cy = Math.floor(zn.y + zn.h / 2);
  for (let r = 0; r < Math.max(zn.w, zn.h); r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x > zn.x && y > zn.y && x < zn.x + zn.w - 1 && y < zn.y + zn.h - 1 && !isSolid(g, x, y)) return { x: x + 0.5, y: y + 0.5 };
      }
  return { x: cx + 0.5, y: cy + 0.5 };
}

/** Breadth-first path on the tile grid (4-directional). Returns tile centres. */
export function findPath(g: Grid, sx: number, sy: number, tx: number, ty: number): { x: number; y: number }[] | null {
  const start = Math.floor(sy) * g.w + Math.floor(sx);
  let goalX = Math.floor(tx);
  let goalY = Math.floor(ty);
  if (isSolid(g, goalX, goalY)) {
    let found = false;
    for (let r = 1; r < 4 && !found; r++) {
      for (let dy = -r; dy <= r && !found; dy++)
        for (let dx = -r; dx <= r && !found; dx++)
          if (!isSolid(g, goalX + dx, goalY + dy)) {
            goalX += dx;
            goalY += dy;
            found = true;
          }
    }
    if (!found) return null;
  }
  const goal = goalY * g.w + goalX;
  const prev = new Int32Array(g.w * g.h).fill(-1);
  prev[start] = start;
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goal) break;
    const cx = cur % g.w;
    const cy = (cur / g.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
      const ni = ny * g.w + nx;
      if (prev[ni] !== -1 || g.solid[ni]) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  if (prev[goal] === -1) return null;
  const path: { x: number; y: number }[] = [];
  for (let c = goal; c !== start; c = prev[c]) path.push({ x: (c % g.w) + 0.5, y: ((c / g.w) | 0) + 0.5 });
  return path.reverse();
}
