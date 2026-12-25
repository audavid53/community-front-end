import type { Look } from '../types';

export interface NpcDef {
  id: string; name: string; role: string; x?: number; y?: number; radius?: number; look: Look;
  lines: string[]; reply: string; tip?: string; sits?: boolean;
}

export const NPCS: NpcDef[] = [
  { id: 'tobi', name: 'Tobi', role: 'Final-year student · your guide', x: 1080, y: 830, radius: 30, look: { skin: 3, hair: 0, hairColor: 0, outfit: 'tee_green', body: 'a', sprite: 'tobi' },
    lines: ['Welcome to the Career Arena! I\'m Tobi, final year at Compass University.', 'Rule one here: watch your energy bar. Work that fits you costs less. Work that doesn\'t will drain you fast.', 'First goal? Get a phone. Without one you can only talk to people standing next to you. Check the price at Eko Shopping Plaza, east side.'],
    reply: 'Abeg, check the job board by the fountain if you need coins.', tip: 'Lagoonview College (west) is hiring a Security Officer and a Junior Teacher.' },
  { id: 'kene', name: 'Kene', role: 'Junior draftsperson', x: 980, y: 860, radius: 140, look: { skin: 4, hair: 1, hairColor: 0, outfit: 'tee_green', body: 'a', sprite: 'kene' },
    lines: ['I draw building plans for a small firm in Yaba. Junior draftsperson, first year.', 'Give me a ruler and a quiet desk and I forget to eat. Meetings? Those drain me.'], reply: 'Measure twice, draw once.' },
  { id: 'daniel', name: 'Emeka', role: 'Job seeker', x: 860, y: 900, radius: 90, look: { skin: 4, hair: 3, hairColor: 0, outfit: 'hoodie', body: 'a' },
    lines: ['I took the highest-paying shift I could find. Two days in and I\'m tired all the time.', 'Maybe money isn\'t the only thing to look at...'], reply: 'Have you tried the bank\'s reception? They let you look around.' },
  { id: 'zainab', name: 'Zainab', role: 'Student · Cafe regular', x: 300, y: 1000, radius: 40, look: { skin: 2, hair: 7, hairColor: 0, outfit: 'kaftan', body: 'b', sprite: 'zainab' },
    lines: ['I come here between lectures. Sitting with people recharges me more than sleeping!', 'Buy someone a coffee sometime. You both feel better.'], reply: 'The zobo here is the best in town, honestly.' },
  { id: 'ada', name: 'Ada', role: 'Teacher at Lagoonview', x: 470, y: 600, radius: 60, look: { skin: 3, hair: 5, hairColor: 1, outfit: 'teacher', body: 'b' },
    lines: ['Teaching drains some people and charges others. For me, the moment a student finally gets it? That\'s fuel.', 'We need a Junior Teacher. Talk to reception inside.'], reply: 'Mark-ing! Always marking.' },
  { id: 'kolade', name: 'Kolade', role: 'Head of Security, Lagoonview', x: 300, y: 560, radius: 24, look: { skin: 5, hair: 0, hairColor: 0, outfit: 'security', body: 'a', sprite: 'kolade' },
    lines: ['Security isn\'t about shouting. It\'s about noticing things early and staying calm.', 'If you want the job, apply at reception.'], reply: 'Eyes open, always.' },
  { id: 'chioma', name: 'Chioma', role: 'Shopper', x: 1600, y: 1350, radius: 80, look: { skin: 1, hair: 2, hairColor: 0, outfit: 'ankara', body: 'b' },
    lines: ['I almost bought designer sneakers before my laptop. Glad I didn\'t.', 'The food court\'s jollof will fill your energy bar fast.'], reply: 'Sales assistant job is open inside, by the way.' },
  { id: 'femi', name: 'Femi', role: 'Oakline Bank staff', x: 1700, y: 470, radius: 50, look: { skin: 4, hair: 4, hairColor: 0, outfit: 'blazer', body: 'a' },
    lines: ['Banks hire more than accountants: customer service, IT, risk, relationship managers.', 'Walk in and look around. Nobody will force you to apply.'], reply: 'Target this quarter: 50,000 new accounts. Wish us luck.' },
  { id: 'bello', name: 'Mrs Bello', role: 'Admissions officer, Compass University', x: 1150, y: 430, radius: 30, look: { skin: 2, hair: 6, hairColor: 4, outfit: 'agbada', body: 'b', sprite: 'bello' },
    lines: ['Welcome to Compass University. Your application is still under review.', 'You can walk the campus and see the four areas. Lessons open once you\'re admitted.', 'Without lessons, you\'ll stay at entry level. With them, promotions open up.'], reply: 'We\'ll message you on WhatsApp when there\'s news.' },
  { id: 'babafemi', name: 'Baba Femi', role: 'Retired engineer · park regular', x: 1010, y: 1180, radius: 20, look: { skin: 5, hair: 1, hairColor: 5, outfit: 'kaftan', body: 'a' },
    lines: ['Forty years fixing turbines. Every morning I wanted to go back.', 'Come, play a quick trivia round with me at the table.'], reply: 'Patience is a skill too, my child.' },
  { id: 'tunde', name: 'Tunde', role: 'Bytehive developer', x: 1720, y: 860, radius: 60, look: { skin: 3, hair: 1, hairColor: 0, outfit: 'hoodie', body: 'a' },
    lines: ['I spent four hours on one bug today. Best four hours of my week.', 'You can watch a shift inside. See if it charges you or drains you.'], reply: 'Have you tried turning it off and on again?' },
];

/** People who work inside buildings. */
export const EXTRA_NPCS: NpcDef[] = [
  { id: 'amara', name: 'Amara', role: 'Student · Cafe regular', look: { skin: 3, hair: 2, hairColor: 0, outfit: 'tee_purple', body: 'b', sprite: 'amara' },
    lines: ['I bring my notes here when I need a fresh start. What have you been learning lately?'], reply: 'See you around the cafe.' },
  { id: 'receptionist', name: 'Mrs Okafor', role: 'Reception, Lagoonview College', look: { skin: 3, hair: 6, hairColor: 0, outfit: 'teacher', body: 'b', sprite: 'okafor' },
    lines: ['Welcome to Lagoonview! We\'re hiring.', 'Step on a yellow "Apply" pad to take a job. Once you\'re hired, the yellow work pads around the school start your shift.', 'When you\'re done, collect your pay from the green tray and clock out on the purple pad.'], reply: 'Mind the gate, it squeaks.' },
  { id: 'shopkeeper', name: 'Uche', role: 'Phone shop', look: { skin: 4, hair: 0, hairColor: 0, outfit: 'tee_green', body: 'a', sprite: 'uche' },
    lines: ['Original phones, no "China copy"!', 'Stand on the dashed pad and your coins go in bit by bit. You can stop and come back, I keep your deposit.'], reply: 'Data bundle dey too o.' },
  { id: 'nkechi', name: 'Mama Nkechi', role: 'Supermarket manager', look: { skin: 4, hair: 6, hairColor: 0, outfit: 'ankara', body: 'b', sprite: 'nkechi' },
    lines: ['My shelves can\'t stay empty! I need a Sales Assistant.', 'Apply on the yellow pad by me. Stock from the back room goes on the green shelves, and customers queue at the till.'], reply: 'Customer is king, but don\'t let them cheat you.' },
  { id: 'cook', name: 'Iya Basira', role: 'Food court', look: { skin: 5, hair: 6, hairColor: 0, outfit: 'kaftan', body: 'b', sprite: 'basira' },
    lines: ['Hungry? Step on any orange pad. Jollof fills you up the most.', 'Only three proper meals a day, my dear. Drinks don\'t count.'], reply: 'Come back tomorrow, I\'ll do fried rice.' },
  { id: 'barista', name: 'Musa', role: 'Barista', look: { skin: 2, hair: 0, hairColor: 0, outfit: 'hoodie', body: 'a', sprite: 'musa' },
    lines: ['Coffee, zobo, small chops, we have it all.', 'Sit at a table with people. Talking recharges some people more than food.'], reply: 'Extra sugar? Say less.' },
  { id: 'kemi', name: 'Kemi', role: 'Nursing student', look: { skin: 3, hair: 2, hairColor: 2, outfit: 'tee_purple', body: 'b' }, lines: ['Nursing is hard, but caring for people fills me up.'], reply: 'Shift starts at 6. Pray for me.' },
  { id: 'seyi', name: 'Seyi', role: 'Graphic designer', look: { skin: 4, hair: 4, hairColor: 0, outfit: 'designer', body: 'a', sprite: 'tobi' }, lines: ['I design flyers for owambes. I lose track of time when I\'m designing.'], reply: 'Send me your logo idea.' },
  { id: 'femi_desk', name: 'Ngozi', role: 'Oakline Bank reception', look: { skin: 3, hair: 5, hairColor: 0, outfit: 'blazer', body: 'b', sprite: 'ngozi' },
    lines: ['Welcome to Oakline Bank. Feel free to walk around.', 'Each coloured area is a department. Stand on its pad to learn what they do. The yellow board shows vacancies.'], reply: 'Your BVN is your business, keep it safe.' },
  { id: 'tunde_desk', name: 'Bisi', role: 'Bytehive Labs reception', look: { skin: 2, hair: 1, hairColor: 0, outfit: 'hoodie', body: 'b', sprite: 'bisi' },
    lines: ['Hi! Welcome to Bytehive.', 'Walk around the teams. If you want to see a real day here, stand on "Watch a shift".'], reply: 'We\'re hiring interns soon.' },
];

const GEN_NAMES = ['Amaka', 'Bayo', 'Ifeoma', 'Sola', 'Halima', 'Chidi', 'Tolu', 'Ngozi', 'Emeka', 'Fatima', 'Dayo', 'Ebuka'];
export function genericNpc(id: string): NpcDef {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const outfits = ['tee_purple', 'tee_green', 'hoodie', 'kaftan', 'ankara', 'blazer'];
  const work = id.includes('_w');
  return { id, name: GEN_NAMES[h % GEN_NAMES.length], role: work ? 'Staff' : 'Student', look: { skin: 1 + (h % 5), hair: (h >> 3) % 8, hairColor: (h >> 6) % 3, outfit: work ? (h % 2 ? 'blazer' : 'teacher') : outfits[(h >> 9) % outfits.length], body: (h >> 12) % 2 ? 'a' : 'b' }, lines: [], reply: '' };
}
export function npcDef(id: string): NpcDef { return NPCS.find(n => n.id === id) ?? EXTRA_NPCS.find(n => n.id === id) ?? genericNpc(id); }
export const isTalkable = (id: string) => !!(NPCS.find(n => n.id === id) ?? EXTRA_NPCS.find(n => n.id === id));
