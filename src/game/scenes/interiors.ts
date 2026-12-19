import type { Scene, Pad, Prop } from './types';
import { LESSONS, COURSES, WINGS } from '../data/lessons';
import { COMPANY } from '../data/jobs';

const exitPad = (x: number, y: number): Pad => ({ id: 'exit', x, y, w: 1.4, d: 1.4, kind: 'exit', label: 'Exit to the city', icon: '🚪' });

/* ---------------- Lagoonview College ---------------- */
export const SCHOOL: Scene = {
  id: 'school', name: 'Lagoonview College', w: 18, h: 14, base: 'concrete',
  interior: { wall: '#fff0cf', wallTop: '#c2410c', height: 64 },
  floors: [
    { x: 0, y: 0, w: 6.5, d: 5.5, pattern: 'tile', color: '#e7eef5', label: 'Staffroom & office' },
    { x: 7, y: 0, w: 4, d: 5.5, pattern: 'tile', color: '#f1e6ff', label: 'Staff table' },
    { x: 11, y: 0, w: 7, d: 5.5, pattern: 'tile', color: '#fdf3df', label: 'Reception' },
    { x: 0, y: 7, w: 8.5, d: 7, pattern: 'wood', label: 'SS2 Classroom' },
    { x: 9, y: 6.5, w: 9, d: 7.5, pattern: 'concrete', color: '#d9d4c7', label: 'Yard & gate' },
    { x: 16.2, y: 10.6, w: 1.8, d: 2.2, pattern: 'path' },
  ],
  props: [
    { kind: 'desk', x: 1, y: 1, w: 2, d: 1, color: '#8a5a2b' },
    { kind: 'chair', x: 1.6, y: 0.3, w: 0.6, d: 0.6 },
    { kind: 'cabinet', x: 5.2, y: 0.2, w: 1, d: 0.7, color: '#6b7a8f' },
    { kind: 'table', x: 7.6, y: 1.2, w: 2.4, d: 1.2, color: '#b57d47' },
    { kind: 'shelf', x: 0.2, y: 3.6, w: 0.6, d: 1.6, color: '#8a5a2b' },
    { kind: 'counter', artKey: 'prop.reception-desk', x: 12, y: 1, w: 4, d: 1, color: '#c2410c' },
    { kind: 'plant', x: 17.2, y: 0.4 }, { kind: 'plant', x: 10.6, y: 0.4 },
    { kind: 'blackboard', x: 0.05, y: 8.5, w: 0.25, d: 3.6, color: '#1f3b2d' },
    { kind: 'desk', artKey: 'prop.student-desk', x: 3, y: 9, w: 1.2, d: 0.7, color: '#b57d47' }, { kind: 'desk', artKey: 'prop.student-desk', x: 5.2, y: 9, w: 1.2, d: 0.7, color: '#b57d47' },
    { kind: 'desk', artKey: 'prop.student-desk', x: 3, y: 11.2, w: 1.2, d: 0.7, color: '#b57d47' }, { kind: 'desk', artKey: 'prop.student-desk', x: 5.2, y: 11.2, w: 1.2, d: 0.7, color: '#b57d47' },
    { kind: 'desk', x: 6.6, y: 7.4, w: 1.4, d: 0.8, color: '#7c2d12' },
    { kind: 'desk', x: 10, y: 10.6, w: 1.4, d: 0.8, color: '#6b7a8f' },
    { kind: 'gate', x: 17.6, y: 10.4, w: 0.3, d: 0.3 },
    { kind: 'gate', x: 17.6, y: 13, w: 0.3, d: 0.3 },
    { kind: 'gate', artKey: 'prop.school-gate', x: 17.4, y: 7.6, w: 0.4, d: 2.4, solid: false },
    { kind: 'tree', x: 13, y: 13.2 }, { kind: 'bench', x: 9.4, y: 7, w: 1.4, d: 0.5 },
    { kind: 'banner', x: 13.4, y: 0.05, w: 1.6, d: 0.1, color: '#c2410c', label: 'WELCOME' },
    { kind: 'board', x: 9.3, y: 4.3, w: 1.4, d: 0.35, color: '#1f8a70', label: 'DUTY BOARD' },
  ],
  pads: [
    exitPad(16.4, 5.8),
    { id: 'apply_security', x: 11.6, y: 2.6, w: 1.6, d: 1.3, kind: 'apply', job: 'security', label: 'Apply: Security Officer', icon: '🛡️' },
    { id: 'apply_teacher', x: 14.2, y: 2.6, w: 1.6, d: 1.3, kind: 'apply', job: 'teacher', label: 'Apply: Junior Teacher', icon: '📚' },
    { id: 'cash_school', x: 16.6, y: 2.4, w: 1.2, d: 1.2, kind: 'cash', label: 'Pay tray', icon: '💰' },
    { id: 'clock_school', x: 16.6, y: 4, w: 1.2, d: 1.2, kind: 'clockout', label: 'Clock out', icon: '⏰' },
    { id: 'board_school', x: 9.4, y: 4.75, w: 1.3, d: 1.1, kind: 'taskboard', label: 'Duty board', icon: '📋' },
    // security stations
    { id: 'st_gate', x: 14.2, y: 11.2, w: 1.3, d: 1.3, kind: 'station', label: 'Gate post', icon: '🛂', station: { job: 'security', task: 'gate', type: 'queue', queueDir: [1, 0], spawn: [17.9, 11.85] } },
    { id: 'st_register', x: 10.1, y: 11.6, w: 1.2, d: 1.2, kind: 'station', label: 'Visitor register', icon: '📒', station: { job: 'security', task: 'register', type: 'carry', carry: 'paper', drop: 'drop_cabinet' } },
    { id: 'drop_cabinet', x: 4.8, y: 1.2, w: 1.2, d: 1.2, kind: 'drop', stationId: 'st_register', label: 'Office cabinet', icon: '🗄️' },
    { id: 'st_patrol', x: 12.4, y: 7.6, w: 1.3, d: 1.3, kind: 'station', label: 'Start patrol', icon: '🔦', station: { job: 'security', task: 'patrol', type: 'route', route: [[16.6, 8.2], [9.6, 13.2], [1.2, 6.2], [9.4, 4.8]] } },
    // teacher stations
    { id: 'st_plan', x: 8.2, y: 2.8, w: 1.3, d: 1.3, kind: 'station', label: 'Prepare lesson notes', icon: '✏️', station: { job: 'teacher', task: 'plan', type: 'carry', carry: 'book', drop: 'drop_board' } },
    { id: 'drop_board', x: 1, y: 7.6, w: 1.2, d: 1.2, kind: 'drop', stationId: 'st_plan', label: 'Lesson board', icon: '🧑‍🏫' },
    { id: 'st_class', x: 1.3, y: 9.6, w: 1.3, d: 1.3, kind: 'station', label: 'Lead the class', icon: '📣', station: { job: 'teacher', task: 'class', type: 'hold' } },
    { id: 'st_questions', x: 6.8, y: 8.6, w: 1.3, d: 1.3, kind: 'station', label: 'Student questions', icon: '🙋', station: { job: 'teacher', task: 'questions', type: 'queue', queueDir: [0, 1], spawn: [7.4, 13.6] } },
    { id: 'st_grade', x: 1.2, y: 12.4, w: 1.2, d: 1.2, kind: 'station', label: 'Collect scripts', icon: '📝', station: { job: 'teacher', task: 'grade', type: 'carry', carry: 'paper', drop: 'drop_tray' } },
    { id: 'drop_tray', x: 1.4, y: 2.4, w: 1.2, d: 1.2, kind: 'drop', stationId: 'st_grade', label: 'Marking desk', icon: '✅' },
  ],
  npcs: [
    { id: 'receptionist', x: 14, y: 0.5, r: 0.2, dir: 'sw' },
    { id: 'kolade', x: 2, y: 2.4, r: 0.8 },
    { id: 'ada', x: 9.2, y: 0.8, r: 0.5 },
    { id: 'student1', x: 3.6, y: 10, r: 0, sit: true, dir: 'nw' }, { id: 'student2', x: 5.8, y: 10, r: 0, sit: true, dir: 'nw' },
    { id: 'student3', x: 3.6, y: 12.2, r: 0, sit: true, dir: 'nw' }, { id: 'student4', x: 5.8, y: 12.2, r: 0, sit: true, dir: 'nw' },
  ],
  spawn: { x: 15.6, y: 6.6 },
  areas: [
    { name: 'Reception', icon: '🛎️', x: 14, y: 4.6 },
    { name: 'Gate & yard', icon: '🛂', x: 13.5, y: 10 },
    { name: 'Classroom', icon: '📚', x: 4.5, y: 8 },
    { name: 'Staffroom', icon: '☕', x: 4, y: 3.6 },
  ],
};

/* ---------------- Eko Shopping Plaza ---------------- */
export const MALL: Scene = {
  id: 'mall', name: 'Eko Shopping Plaza', w: 18, h: 14, base: 'tile',
  interior: { wall: '#fff7ed', wallTop: '#f29200', height: 70 },
  floors: [
    { x: 0, y: 0, w: 7.5, d: 6.5, pattern: 'tile', color: '#e8f0ff', label: 'Phone & gadget shop' },
    { x: 8, y: 0, w: 6.5, d: 6.5, pattern: 'carpet', color: '#fbe3ee', label: 'Fashion' },
    { x: 0, y: 7.5, w: 8, d: 6.5, pattern: 'tile', color: '#fff3d6', label: 'Food court' },
    { x: 15, y: 0, w: 3, d: 4, pattern: 'concrete', color: '#d8d3c8', label: 'Stockroom' },
    { x: 9, y: 7.5, w: 9, d: 6.5, pattern: 'tile', color: '#eefaf3', label: 'Supermarket floor' },
  ],
  props: [
    { kind: 'counter', artKey: 'prop.phone-display', x: 0.6, y: 0.6, w: 6, d: 1, color: '#3b82f6' },
    { kind: 'screen', x: 1.2, y: 0.8, w: 0.4, d: 0.3 }, { kind: 'screen', x: 3.2, y: 0.8, w: 0.4, d: 0.3 }, { kind: 'screen', x: 5.2, y: 0.8, w: 0.4, d: 0.3 },
    { kind: 'rack', x: 8.6, y: 0.5, w: 2, d: 0.6, color: '#e2457a' }, { kind: 'rack', x: 11.6, y: 0.5, w: 2, d: 0.6, color: '#a64ce0' },
    { kind: 'counter', artKey: 'prop.food-stall', x: 0.6, y: 8.1, w: 6.6, d: 1, color: '#f29200' },
    { kind: 'table', x: 1.4, y: 12, w: 1.2, d: 1.2, color: '#ffffff' }, { kind: 'table', x: 4.6, y: 12, w: 1.2, d: 1.2, color: '#ffffff' },
    { kind: 'shelf', x: 15.4, y: 0.3, w: 2.3, d: 0.7, color: '#9c7038' },
    { kind: 'shelf', artKey: 'prop.shop-shelf', x: 9.6, y: 8.4, w: 0.7, d: 3, color: '#1f9d63' }, { kind: 'shelf', artKey: 'prop.shop-shelf', x: 11.6, y: 8.4, w: 0.7, d: 3, color: '#1f9d63' },
    { kind: 'counter', artKey: 'prop.till', x: 15.4, y: 9, w: 2, d: 0.9, color: '#1f8a70' },
    { kind: 'plant', x: 7.6, y: 0.3 }, { kind: 'plant', x: 14.6, y: 0.3 },
    { kind: 'banner', x: 2.4, y: 0.05, w: 2.6, d: 0.1, color: '#3b82f6', label: 'PHONES' },
    { kind: 'board', x: 13.0, y: 6.75, w: 1.4, d: 0.35, color: '#f29200', label: "MANAGER'S BOARD" },
  ],
  pads: [
    exitPad(8.2, 12.5),
    { id: 'buy_phone', x: 0.8, y: 2.6, w: 1.6, d: 1.6, kind: 'buy', item: 'phone', label: 'Basic smartphone', icon: '📱' },
    { id: 'buy_phone_pro', x: 3, y: 2.6, w: 1.6, d: 1.6, kind: 'buy', item: 'phone_pro', label: 'Pro phone', icon: '📸' },
    { id: 'buy_laptop', x: 5.2, y: 2.6, w: 1.6, d: 1.6, kind: 'buy', item: 'laptop', label: 'Laptop', icon: '💻' },
    { id: 'topup', x: 3, y: 5, w: 1.4, d: 1.2, kind: 'topup', label: 'Coin top-up (test)', icon: '🪙' },
    { id: 'buy_ankara', x: 8.4, y: 2.4, w: 1.3, d: 1.3, kind: 'outfit', item: 'ankara', label: 'Ankara shirt', icon: '👕' },
    { id: 'buy_blazer', x: 10, y: 2.4, w: 1.3, d: 1.3, kind: 'outfit', item: 'blazer', label: 'Work blazer', icon: '🧥' },
    { id: 'buy_agbada', x: 11.6, y: 2.4, w: 1.3, d: 1.3, kind: 'outfit', item: 'agbada', label: 'Agbada', icon: '👘' },
    { id: 'buy_designer', x: 13.1, y: 2.4, w: 1.3, d: 1.3, kind: 'outfit', item: 'designer', label: 'Designer drip', icon: '🕶️' },
    { id: 'food_puff', x: 0.8, y: 9.7, w: 1.3, d: 1.2, kind: 'food', item: 'puff', label: 'Puff-puff', icon: '🍩' },
    { id: 'food_meatpie', x: 2.4, y: 9.7, w: 1.3, d: 1.2, kind: 'food', item: 'meatpie', label: 'Meat pie', icon: '🥧' },
    { id: 'food_jollof', x: 4, y: 9.7, w: 1.3, d: 1.2, kind: 'food', item: 'jollof', label: 'Jollof & chicken', icon: '🍛' },
    { id: 'food_energy', x: 5.6, y: 9.7, w: 1.3, d: 1.2, kind: 'food', item: 'energy', label: 'Energy drink', icon: '🥤' },
    { id: 'apply_sales', x: 15.4, y: 4.6, w: 1.6, d: 1.3, kind: 'apply', job: 'sales', label: 'Apply: Sales Assistant', icon: '🛒' },
    { id: 'cash_mall', x: 13.2, y: 4.9, w: 1.2, d: 1.2, kind: 'cash', label: 'Pay tray', icon: '💰' },
    { id: 'board_mall', x: 13.1, y: 7.15, w: 1.3, d: 1.1, kind: 'taskboard', label: "Manager's board", icon: '📋' },
    { id: 'clock_mall', x: 15.6, y: 6.3, w: 1.2, d: 1.1, kind: 'clockout', label: 'Clock out', icon: '⏰' },
    { id: 'st_restock', x: 16.2, y: 1.4, w: 1.2, d: 1.2, kind: 'station', label: 'Stockroom', icon: '📦', station: { job: 'sales', task: 'restock', type: 'carry', carry: 'box', drop: 'drop_shelves' } },
    { id: 'drop_shelves', x: 10.4, y: 9.4, w: 1.1, d: 1.2, kind: 'drop', stationId: 'st_restock', label: 'Empty shelves', icon: '🧺' },
    { id: 'st_till', x: 14.3, y: 9, w: 1.1, d: 1.2, kind: 'station', label: 'Till', icon: '🧾', station: { job: 'sales', task: 'till', type: 'queue', queueDir: [0, 1], spawn: [14.8, 14.2] } },
    { id: 'st_greet', x: 12.8, y: 11.9, w: 1.3, d: 1.3, kind: 'station', label: 'Help customers', icon: '🤝', station: { job: 'sales', task: 'greet', type: 'hold' } },
    { id: 'st_display', x: 16.3, y: 11.6, w: 1.3, d: 1.3, kind: 'station', label: 'Window display', icon: '🎨', station: { job: 'sales', task: 'display', type: 'hold' } },
  ],
  npcs: [
    { id: 'shopkeeper', x: 3.8, y: 1.9, r: 0.8, dir: 'sw' },
    { id: 'nkechi', x: 17, y: 5.4, r: 0.3 },
    { id: 'cook', x: 3.6, y: 7.7, r: 1, dir: 'sw' },
    { id: 'chioma', x: 10.8, y: 5.2, r: 1.2 },
  ],
  spawn: { x: 8.9, y: 11.6 },
  areas: [
    { name: 'Phone shop', icon: '📱', x: 3.7, y: 4.8 },
    { name: 'Fashion', icon: '👗', x: 11, y: 4.6 },
    { name: 'Food court', icon: '🍛', x: 3.6, y: 11.4 },
    { name: 'Supermarket', icon: '🛒', x: 13, y: 10.6 },
  ],
};

/* ---------------- Brew & Buka Cafe ---------------- */
export const CAFE: Scene = {
  id: 'cafe', name: 'Brew & Buka Cafe', w: 14, h: 12, base: 'wood',
  interior: { wall: '#fdf0e1', wallTop: '#7c3f1d', height: 60 },
  floors: [{ x: 0, y: 0, w: 9, d: 4.5, pattern: 'tile', color: '#f6e7d4', label: 'Counter' }],
  props: [
    { kind: 'counter', artKey: 'prop.cafe-counter', x: 0.6, y: 0.6, w: 8, d: 1, color: '#7c3f1d' },
    { kind: 'table', x: 3, y: 7, w: 1.3, d: 1.3, color: '#b57d47' },
    { kind: 'table', x: 8.5, y: 7, w: 1.3, d: 1.3, color: '#b57d47' },
    { kind: 'chair', x: 3.3, y: 6.2, w: 0.6, d: 0.6 }, { kind: 'chair', x: 2.2, y: 7.3, w: 0.6, d: 0.6 },
    { kind: 'chair', x: 8.8, y: 6.2, w: 0.6, d: 0.6 }, { kind: 'chair', x: 7.7, y: 7.3, w: 0.6, d: 0.6 }, { kind: 'chair', x: 9.9, y: 7.3, w: 0.6, d: 0.6 },
    { kind: 'sofa', x: 11.4, y: 0.4, w: 2.2, d: 0.9, color: '#6225e6' },
    { kind: 'plant', x: 0.4, y: 11.2 }, { kind: 'plant', x: 13.3, y: 3.8 },
    { kind: 'banner', x: 3.2, y: 0.05, w: 2.6, d: 0.1, color: '#e0542f', label: 'MENU' },
  ],
  pads: [
    exitPad(12.4, 9.8),
    { id: 'food_zobo', x: 0.8, y: 2.3, w: 1.3, d: 1.2, kind: 'food', item: 'zobo', label: 'Chilled zobo', icon: '🍹' },
    { id: 'food_coffee', x: 2.4, y: 2.3, w: 1.3, d: 1.2, kind: 'food', item: 'coffee', label: 'Coffee', icon: '☕' },
    { id: 'food_smallchops', x: 4, y: 2.3, w: 1.3, d: 1.2, kind: 'food', item: 'smallchops', label: 'Small chops', icon: '🍢' },
    { id: 'food_jollof_c', x: 5.6, y: 2.3, w: 1.3, d: 1.2, kind: 'food', item: 'jollof', label: 'Jollof & chicken', icon: '🍛' },
    { id: 'food_puff_c', x: 7.2, y: 2.3, w: 1.3, d: 1.2, kind: 'food', item: 'puff', label: 'Puff-puff', icon: '🍩' },
    { id: 'social1', x: 2.9, y: 8.6, w: 1.4, d: 1.1, kind: 'social', label: 'Join this table', icon: '💬' },
    { id: 'social2', x: 8.4, y: 8.6, w: 1.4, d: 1.1, kind: 'social', label: 'Join Zainab\'s table', icon: '💬' },
    { id: 'gift', x: 10.6, y: 8.6, w: 1.4, d: 1.1, kind: 'gift', label: 'Buy the table coffee', icon: '🎁' },
    { id: 'rest_sofa', x: 11.6, y: 1.6, w: 1.8, d: 1, kind: 'rest', label: 'Comfy sofa', icon: '🛋️' },
  ],
  npcs: [
    { id: 'barista', x: 4.6, y: 0.2, r: 1.6, dir: 'sw' },
    { id: 'zainab', x: 9.1, y: 6.4, r: 0, sit: true, dir: 'sw' },
    { id: 'amara', x: 10.5, y: 9.5, r: 0, dir: 'sw' },
    { id: 'kemi', x: 8, y: 7.6, r: 0, sit: true, dir: 'se' },
    { id: 'seyi', x: 10.2, y: 7.6, r: 0, sit: true, dir: 'sw' },
  ],
  spawn: { x: 12, y: 9.4 },
  areas: [{ name: 'Counter', icon: '☕', x: 4.5, y: 4 }, { name: 'Tables', icon: '💬', x: 6, y: 9.6 }],
};

/* ---------------- Compass University ---------------- */
const wingArea = { well: [0, 0], market: [13, 0], workshop: [0, 8], bridge: [13, 8] } as const;
const wingColor = { well: '#dbeafe', market: '#fef3c7', workshop: '#ede9fe', bridge: '#dcfce7' } as const;
const uniPads: Pad[] = [exitPad(18.5, 6.3)];
const uniFloors: Scene['floors'] = [{ x: 7, y: 0, w: 6, d: 14, pattern: 'tile', color: '#efe8ff', label: 'Main hall' }];
const uniProps: Prop[] = [
  { kind: 'counter', x: 8.4, y: 0.8, w: 3.2, d: 1, color: '#6225e6' },
  { kind: 'pillar', x: 7.1, y: 6.2, w: 0.5, d: 0.5 }, { kind: 'pillar', x: 12.4, y: 6.2, w: 0.5, d: 0.5 },
  { kind: 'banner', x: 8.6, y: 0.05, w: 2.8, d: 0.1, color: '#6225e6', label: 'ADMISSIONS' },
];
for (const w of WINGS) {
  const [ax, ay] = wingArea[w.id];
  uniFloors.push({ x: ax, y: ay, w: 7, d: 6, pattern: 'carpet', color: wingColor[w.id], label: `${w.name} · Week ${w.week}` });
  uniPads.push({ id: 'wing_' + w.id, x: ax + 0.6, y: ay + 0.7, w: 1.6, d: 1.4, kind: 'wing', wing: w.id, label: w.name, icon: '🎬' });
  LESSONS.filter(l => l.wing === w.id).forEach((l, i) => uniPads.push({ id: 'lesson_' + l.id, x: ax + 2.8 + (i % 2) * 2, y: ay + 1 + Math.floor(i / 2) * 2.3, w: 1.4, d: 1.4, kind: 'lesson', lesson: l.id, label: `Lesson ${l.n}`, icon: String(l.n) }));
  uniProps.push({ kind: 'screen', x: ax + 0.3, y: ay + 0.1, w: 1.8, d: 0.2 });
}
COURSES.forEach((c, i) => uniPads.push({ id: 'course_' + c.id, x: 7.6 + (i % 2) * 2.6, y: 7.8 + Math.floor(i / 2) * 2, w: 1.6, d: 1.3, kind: 'course', course: c.id, label: c.title, icon: '🎓' }));
export const UNIVERSITY: Scene = {
  id: 'university', name: 'Compass University', w: 20, h: 14, base: 'tile',
  interior: { wall: '#f3ead8', wallTop: '#6225e6', height: 80 },
  floors: [...uniFloors, { x: 7, y: 7.2, w: 6, d: 6.6, pattern: 'carpet', color: '#fde8d7', label: 'Skills centre' }],
  props: uniProps, pads: uniPads,
  npcs: [{ id: 'bello', x: 10, y: 0.3, r: 0.6, dir: 'sw' }, { id: 'student5', x: 3, y: 4.8, r: 1.4 }, { id: 'student6', x: 16, y: 11, r: 1.4 }],
  spawn: { x: 17.6, y: 6.9 },
  areas: [{ name: 'Admissions', icon: '🛎️', x: 10, y: 3 }, { name: 'The Well', icon: '1️⃣', x: 3.5, y: 4 }, { name: 'The Market', icon: '2️⃣', x: 16.5, y: 4 }, { name: 'The Workshop', icon: '3️⃣', x: 3.5, y: 12 }, { name: 'The Bridge', icon: '4️⃣', x: 16.5, y: 12 }, { name: 'Skills centre', icon: '🎓', x: 10, y: 12.6 }],
};

/* ---------------- Company offices ---------------- */
function office(id: 'bank' | 'tech', name: string, wall: string, top: string, carpet: string): Scene {
  const c = COMPANY[id];
  const spots = [[0.4, 0.4], [5.4, 0.4], [0.4, 6.2], [5.4, 6.2], [10.4, 6.2]] as const;
  const floors: Scene['floors'] = [{ x: 10, y: 0, w: 6, d: 5.6, pattern: 'tile', color: '#f4f4f6', label: 'Reception' }];
  const props: Prop[] = [{ kind: 'counter', x: 11, y: 0.7, w: 3.4, d: 1, color: top }, { kind: 'plant', x: 15.4, y: 0.4 }, { kind: 'banner', x: 11.2, y: 0.05, w: 3, d: 0.1, color: top, label: name.toUpperCase() }];
  const pads: Pad[] = [exitPad(14.5, 9.6),
    { id: 'vacancies', x: 10.6, y: 3, w: 1.6, d: 1.3, kind: 'vacancies', company: id, label: 'Vacancies board', icon: '📋' },
    { id: 'watch', x: 13, y: 3, w: 1.6, d: 1.3, kind: 'watch', company: id, label: 'Watch a shift', icon: '👀' }];
  const npcs: Scene['npcs'] = [{ id: id === 'bank' ? 'femi_desk' : 'tunde_desk', x: 12.6, y: 0.3, r: 0.4, dir: 'sw' }];
  c.departments.forEach((d, i) => {
    const [x, y] = spots[i];
    floors.push({ x, y, w: 4.6, d: 5, pattern: 'carpet', color: carpet, label: d.name });
    props.push({ kind: 'desk', x: x + 0.6, y: y + 1.4, w: 1.4, d: 0.8, color: '#e5e7eb' }, { kind: 'desk', x: x + 2.6, y: y + 1.4, w: 1.4, d: 0.8, color: '#e5e7eb' }, { kind: 'screen', x: x + 1, y: y + 1.5, w: 0.4, d: 0.3 }, { kind: 'screen', x: x + 3, y: y + 1.5, w: 0.4, d: 0.3 });
    npcs.push({ id: `${id}_w${i}a`, x: x + 1.3, y: y + 0.9, r: 0, sit: true, dir: 'se', busy: true }, { id: `${id}_w${i}b`, x: x + 3.3, y: y + 0.9, r: 0, sit: true, dir: 'se', busy: true });
    pads.push({ id: `dept_${i}`, x: x + 1.6, y: y + 3, w: 1.4, d: 1.3, kind: 'dept', company: id, label: d.name, icon: '🏷️', info: { title: d.name, body: d.does } });
  });
  return {
    id, name, w: 16, h: 12, base: 'tile', interior: { wall, wallTop: top, height: 76 }, floors, props, pads, npcs,
    spawn: { x: 14.2, y: 9 },
    areas: [{ name: 'Reception', icon: '🛎️', x: 13, y: 5 }, ...c.departments.map((d, i) => ({ name: d.name, icon: '🏷️', x: spots[i][0] + 2.3, y: spots[i][1] + 4.6 }))],
  };
}
export const BANK = office('bank', 'Oakline Bank', '#e3eef6', '#14532d', '#e6f4ea');
export const TECH = office('tech', 'Bytehive Labs', '#eef0ff', '#1e293b', '#e8ecff');
