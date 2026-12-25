import type { Scene, Prop } from './types';

const trees: Prop[] = [];
// palms along the north street and east street, trees in the park and around edges
for (const x of [3, 7, 11, 29, 39]) trees.push({ kind: 'palm', x: x + 0.5, y: 12.4 });
for (const y of [17, 23, 29, 35]) trees.push({ kind: 'palm', x: 43.2, y: y + 0.5 });
for (const [x, y] of [[16, 31], [17.5, 36.5], [27, 31.5], [26.5, 36.6], [1, 1], [1, 5], [1, 9], [12, 1.5], [28, 1.5], [41, 2], [44, 1.5], [41, 8], [1, 38.5], [5, 41.5], [9, 44.5], [16, 42.5], [21, 45], [26, 42.5], [31, 45], [36, 42.5], [40, 45.5], [1, 46], [11, 28]]) trees.push({ kind: 'tree', x, y });
for (const [x, y] of [[16.6, 17.6], [27.4, 17.6], [16.6, 28.4], [27.4, 28.4]]) trees.push({ kind: 'palm', x, y });

export const CITY: Scene = {
  id: 'city', name: 'Career City', w: 48, h: 48, base: 'grass',
  floors: [
    { x: 2, y: 13, w: 40, d: 2, pattern: 'path' },
    { x: 12, y: 15, w: 2, d: 25, pattern: 'path' },
    { x: 12, y: 38, w: 30, d: 2, pattern: 'path' },
    { x: 40, y: 13, w: 2, d: 27, pattern: 'path' },
    { x: 16, y: 17, w: 12, d: 12, pattern: 'paving', label: 'Career Plaza' },
    { x: 20, y: 15, w: 4, d: 2, pattern: 'paving' },
    { x: 14, y: 21, w: 2, d: 4, pattern: 'paving' },
    { x: 28, y: 26, w: 12, d: 2, pattern: 'paving' },
    { x: 15, y: 30, w: 13, d: 7, pattern: 'grass', color: '#7cc45a', label: 'Unity Park' },
    { x: 21, y: 29, w: 2, d: 9, pattern: 'path' },
    { x: 17.5, y: 32.2, w: 3, d: 2.4, pattern: 'water' },
    { x: 44, y: 0, w: 3.5, d: 48, pattern: 'road' },
    { x: 42, y: 0, w: 2, d: 48, pattern: 'path' },
    { x: 20, y: 11, w: 2, d: 2, pattern: 'paving' },
    { x: 33.5, y: 11, w: 2, d: 2, pattern: 'paving' },
    { x: 10, y: 20.5, w: 2, d: 2, pattern: 'paving' },
    { x: 10, y: 31.5, w: 2, d: 2, pattern: 'paving' },
    { x: 38, y: 20.5, w: 2, d: 2, pattern: 'paving' },
    { x: 32.5, y: 36, w: 2, d: 2, pattern: 'paving' },
  ],
  props: [
    { kind: 'building', x: 15, y: 3, w: 12, d: 8, h: 118, building: { scene: 'university', name: 'Compass University', sign: 'COMPASS UNIVERSITY', wall: '#f3ead8', roof: '#6225e6', trim: '#3d1499', door: 'left', doorAt: 0.5, floors: 3, accent: '#f2c94c' } },
    { kind: 'building', x: 31, y: 4, w: 7, d: 7, h: 104, building: { scene: 'bank', name: 'Oakline Bank', sign: 'OAKLINE BANK', wall: '#e3eef6', roof: '#14532d', trim: '#0f3d22', door: 'left', doorAt: 0.5, floors: 3 } },
    { kind: 'building', x: 6, y: 15.5, w: 4, d: 11.5, h: 84, building: { scene: 'school', name: 'Lagoonview College', sign: 'LAGOONVIEW COLLEGE', wall: '#fff0cf', roof: '#c2410c', trim: '#7c2d12', door: 'right', doorAt: 0.52, floors: 2 } },
    { kind: 'building', x: 2, y: 29, w: 8, d: 7, h: 62, building: { scene: 'cafe', name: 'Brew & Buka Cafe', sign: 'BREW & BUKA', wall: '#fdf0e1', roof: '#7c3f1d', trim: '#4a2410', door: 'right', doorAt: 0.5, floors: 1, accent: '#e0542f' } },
    { kind: 'building', x: 33, y: 18, w: 5, d: 8, h: 92, building: { scene: 'tech', name: 'Bytehive Labs', sign: 'BYTEHIVE LABS', wall: '#eef0ff', roof: '#1e293b', trim: '#0f172a', door: 'right', doorAt: 0.44, floors: 3, accent: '#f2c94c' } },
    { kind: 'building', x: 29, y: 28, w: 9, d: 8, h: 80, building: { scene: 'mall', name: 'Eko Shopping Plaza', sign: 'EKO SHOPPING PLAZA', wall: '#fff7ed', roof: '#f29200', trim: '#9a5b00', door: 'left', doorAt: 0.5, floors: 2, accent: '#e0542f' } },
    { kind: 'fountain', x: 21, y: 22, w: 2, d: 2 },
    { kind: 'board', x: 18, y: 19, w: 1, d: 0.4, color: '#6225e6', label: 'NEWS' },
    { kind: 'kiosk', x: 25.6, y: 19, w: 0.6, d: 0.6 },
    { kind: 'jobboard', x: 21.5, y: 26.8, w: 1.4, d: 0.4, color: '#1f8a70', label: 'JOBS' },
    { kind: 'bench', x: 17.4, y: 22.5, w: 0.5, d: 1.4, dir: 'y' },
    { kind: 'bench', x: 26.1, y: 22.5, w: 0.5, d: 1.4, dir: 'y' },
    { kind: 'lamp', x: 16.3, y: 20.3 }, { kind: 'lamp', x: 27.7, y: 20.3 }, { kind: 'lamp', x: 16.3, y: 25.7 }, { kind: 'lamp', x: 27.7, y: 25.7 },
    { kind: 'flowers', x: 19, y: 17.4, w: 1.5, d: 0.5, solid: false }, { kind: 'flowers', x: 23.5, y: 17.4, w: 1.5, d: 0.5, solid: false },
    // park
    { kind: 'bench', x: 16, y: 34.4, w: 1.4, d: 0.5 },
    { kind: 'bench', x: 24.5, y: 31.4, w: 1.4, d: 0.5 },
    { kind: 'bench', x: 24.5, y: 35.4, w: 1.4, d: 0.5 },
    { kind: 'chess', x: 18.6, y: 35.6, w: 0.9, d: 0.9 },
    { kind: 'bush', x: 15.4, y: 30.4 }, { kind: 'bush', x: 27.5, y: 33.6 }, { kind: 'flowers', x: 23.4, y: 33.2, w: 1.6, d: 0.6, solid: false },
    // street furniture
    { kind: 'busstop', x: 42.2, y: 24.5, w: 1, d: 2, solid: false },
    { kind: 'umbrella', x: 11.2, y: 30 }, { kind: 'umbrella', x: 11.2, y: 35 },
    { kind: 'bin', x: 19.2, y: 27.6 }, { kind: 'bin', x: 39.4, y: 15.6 },
    { kind: 'car', artKey: 'prop.danfo', x: 37.6, y: 12.6, w: 1.8, d: 0.9, color: '#e04f5f' },
    { kind: 'car', artKey: 'prop.keke', x: 9.6, y: 27.2, w: 0.9, d: 1.8, color: '#3b82f6' },
    ...trees,
  ],
  pads: [
    { id: 'door_university', x: 20.4, y: 11.4, w: 1.2, d: 1.2, kind: 'enter', scene: 'university', label: 'Compass University', icon: '🎓' },
    { id: 'door_bank', x: 33.9, y: 11.4, w: 1.2, d: 1.2, kind: 'enter', scene: 'bank', label: 'Oakline Bank', icon: '🏦' },
    { id: 'door_school', x: 10.4, y: 20.9, w: 1.2, d: 1.2, kind: 'enter', scene: 'school', label: 'Lagoonview College', icon: '🏫' },
    { id: 'door_cafe', x: 10.4, y: 31.9, w: 1.2, d: 1.2, kind: 'enter', scene: 'cafe', label: 'Brew & Buka Cafe', icon: '☕' },
    { id: 'door_tech', x: 38.4, y: 20.9, w: 1.2, d: 1.2, kind: 'enter', scene: 'tech', label: 'Bytehive Labs', icon: '💻' },
    { id: 'door_mall', x: 32.9, y: 36.4, w: 1.2, d: 1.2, kind: 'enter', scene: 'mall', label: 'Eko Shopping Plaza', icon: '🛍️' },
    { id: 'board', x: 17.9, y: 19.6, w: 1.2, d: 1, kind: 'board', label: 'Notice board', icon: '📌' },
    { id: 'directory', x: 25.3, y: 19.7, w: 1.2, d: 1, kind: 'directory', label: 'City directory', icon: '🗺️' },
    { id: 'jobboard', x: 21.6, y: 27.4, w: 1.4, d: 1, kind: 'jobboard', label: 'Job board', icon: '📋' },
    { id: 'rest_p1', x: 17.9, y: 22.6, w: 0.9, d: 1.2, kind: 'rest', label: 'Bench', icon: '🪑' },
    { id: 'rest_p2', x: 15.9, y: 33.4, w: 1.4, d: 0.9, kind: 'rest', label: 'Park bench', icon: '🌳' },
    { id: 'rest_p3', x: 24.5, y: 32, w: 1.4, d: 0.9, kind: 'rest', label: 'Park bench', icon: '🌳' },
    { id: 'trivia', x: 19.7, y: 35.5, w: 1.1, d: 1.1, kind: 'trivia', label: 'Trivia with Baba Femi', icon: '♟️' },
    { id: 'bus', x: 40.6, y: 24.8, w: 1.2, d: 1.4, kind: 'bus', label: 'Bus stop', icon: '🚌' },
  ],
  npcs: [
    { id: 'tobi', x: 23.6, y: 24.6, r: 0.6 },
    { id: 'kene', x: 19, y: 24.8, r: 2.2 },
    { id: 'zainab', x: 35.6, y: 13.6, r: 1.6 },
  ],
  spawn: { x: 25, y: 27 },
  areas: [
    { name: 'Career Plaza', icon: '⛲', x: 25, y: 27 },
    { name: 'Compass University', icon: '🎓', x: 21, y: 13.6 },
    { name: 'Lagoonview College', icon: '🏫', x: 12.6, y: 21.5 },
    { name: 'Brew & Buka Cafe', icon: '☕', x: 12.6, y: 32.5 },
    { name: 'Unity Park', icon: '🌳', x: 21.8, y: 33.5 },
    { name: 'Eko Shopping Plaza', icon: '🛍️', x: 33.5, y: 38.6 },
    { name: 'Oakline Bank', icon: '🏦', x: 34.5, y: 13.6 },
    { name: 'Bytehive Labs', icon: '💻', x: 40.4, y: 21.5 },
  ],
};
