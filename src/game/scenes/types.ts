import type { IsoDir } from '../iso/iso';
import type { CarryKind } from '../iso/person';

export type SceneId = 'city' | 'school' | 'mall' | 'cafe' | 'university' | 'bank' | 'tech';
export type Pattern = 'grass' | 'paving' | 'path' | 'road' | 'tile' | 'wood' | 'carpet' | 'concrete' | 'water' | 'sand';

export interface FloorZone { x: number; y: number; w: number; d: number; pattern: Pattern; color?: string; label?: string }

export type PropKind =
  | 'building' | 'tree' | 'palm' | 'bush' | 'flowers' | 'lamp' | 'bench' | 'fountain' | 'board' | 'kiosk' | 'jobboard' | 'chess' | 'busstop' | 'umbrella' | 'bin'
  | 'desk' | 'counter' | 'shelf' | 'rack' | 'table' | 'chair' | 'blackboard' | 'plant' | 'sofa' | 'cabinet' | 'screen' | 'arch' | 'fence' | 'gate' | 'car' | 'pillar' | 'banner';

export interface BuildingStyle { scene: SceneId; name: string; sign: string; wall: string; roof: string; trim: string; door: 'left' | 'right'; doorAt: number; floors?: number; accent?: string }

export interface Prop {
  artKey?: string;
  kind: PropKind; x: number; y: number; w?: number; d?: number; h?: number;
  color?: string; color2?: string; label?: string; solid?: boolean; dir?: 'x' | 'y';
  building?: BuildingStyle;
}

export type PadKind =
  | 'enter' | 'exit' | 'apply' | 'station' | 'drop' | 'cash' | 'clockout'
  | 'buy' | 'outfit' | 'food' | 'rest' | 'social' | 'gift' | 'topup'
  | 'wing' | 'lesson' | 'course' | 'dept' | 'vacancies' | 'watch' | 'taskboard'
  | 'board' | 'jobboard' | 'directory' | 'trivia' | 'bus' | 'checkpoint';

export type StationType = 'queue' | 'carry' | 'route' | 'hold';
export interface StationDef { job: string; task: string; type: StationType; carry?: CarryKind; drop?: string; queueDir?: [number, number]; spawn?: [number, number]; route?: [number, number][] }

export interface Pad {
  id: string; x: number; y: number; w?: number; d?: number;
  kind: PadKind; label: string; icon: string; color?: string;
  scene?: SceneId;            // enter: destination
  item?: string;              // buy/outfit/food: shop id
  price?: number;
  job?: string;               // apply / cash / clockout
  station?: StationDef;       // station
  stationId?: string;         // drop: which station
  lesson?: string; course?: string; wing?: string;
  info?: { title: string; body: string };
  company?: 'bank' | 'tech';
}

export interface NpcSpot { id: string; x: number; y: number; r: number; sit?: boolean; dir?: IsoDir; busy?: boolean }

export interface Scene {
  id: SceneId; name: string; w: number; h: number; base: Pattern;
  interior?: { wall: string; wallTop: string; height: number };
  floors: FloorZone[]; props: Prop[]; pads: Pad[]; npcs: NpcSpot[];
  spawn: { x: number; y: number };
  /** Named areas for the floor bar's jump menu. */
  areas: { name: string; icon: string; x: number; y: number }[];
  extras?: { name: string; look?: number }[];
}
