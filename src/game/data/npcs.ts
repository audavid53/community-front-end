import type { Look } from '../types';

export interface NpcDef {
  id: string; name: string; role: string; x: number; y: number; radius: number; look: Look;
  lines: string[]; reply: string; tip?: string; sits?: boolean;
}

export const NPCS: NpcDef[] = [
  { id: 'tobi', name: 'Tobi', role: 'Final-year student · your guide', x: 1080, y: 830, radius: 30, look: { skin: 3, hair: 0, hairColor: 0, outfit: 'tee_green', body: 'a' },
    lines: ['Welcome to the Career Arena! I\'m Tobi, final year at Compass University.', 'Rule one here: watch your energy bar. Work that fits you costs less. Work that doesn\'t will drain you fast.', 'First goal? Get a phone. Without one you can only talk to people standing next to you. Check the price at Eko Shopping Plaza, east side.'],
    reply: 'Abeg, check the job board by the fountain if you need coins.', tip: 'Lagoonview College (west) is hiring a Security Officer and a Junior Teacher.' },
  { id: 'daniel', name: 'Daniel', role: 'Job seeker', x: 860, y: 900, radius: 90, look: { skin: 4, hair: 3, hairColor: 0, outfit: 'hoodie', body: 'a' },
    lines: ['I took the highest-paying shift I could find. Two days in and I\'m tired all the time.', 'Maybe money isn\'t the only thing to look at...'], reply: 'Have you tried the bank\'s reception? They let you look around.' },
  { id: 'zainab', name: 'Zainab', role: 'Student · Cafe regular', x: 300, y: 1000, radius: 40, look: { skin: 2, hair: 7, hairColor: 0, outfit: 'kaftan', body: 'b' },
    lines: ['I come here between lectures. Sitting with people recharges me more than sleeping!', 'Buy someone a coffee sometime. You both feel better.'], reply: 'The zobo here is the best in town, honestly.' },
  { id: 'ada', name: 'Ada', role: 'Teacher at Lagoonview', x: 470, y: 600, radius: 60, look: { skin: 3, hair: 5, hairColor: 1, outfit: 'teacher', body: 'b' },
    lines: ['Teaching drains some people and charges others. For me, the moment a student finally gets it? That\'s fuel.', 'We need a Junior Teacher. Talk to reception inside.'], reply: 'Mark-ing! Always marking.' },
  { id: 'kolade', name: 'Kolade', role: 'Head of Security, Lagoonview', x: 300, y: 560, radius: 24, look: { skin: 5, hair: 0, hairColor: 0, outfit: 'security', body: 'a' },
    lines: ['Security isn\'t about shouting. It\'s about noticing things early and staying calm.', 'If you want the job, apply at reception.'], reply: 'Eyes open, always.' },
  { id: 'chioma', name: 'Chioma', role: 'Shopper', x: 1600, y: 1350, radius: 80, look: { skin: 1, hair: 2, hairColor: 0, outfit: 'ankara', body: 'b' },
    lines: ['I almost bought designer sneakers before my laptop. Glad I didn\'t.', 'The food court\'s jollof will fill your energy bar fast.'], reply: 'Sales assistant job is open inside, by the way.' },
  { id: 'femi', name: 'Femi', role: 'Oakline Bank staff', x: 1700, y: 470, radius: 50, look: { skin: 4, hair: 4, hairColor: 0, outfit: 'blazer', body: 'a' },
    lines: ['Banks hire more than accountants: customer service, IT, risk, relationship managers.', 'Walk in and look around. Nobody will force you to apply.'], reply: 'Target this quarter: 50,000 new accounts. Wish us luck.' },
  { id: 'bello', name: 'Mrs Bello', role: 'Admissions officer, Compass University', x: 1150, y: 430, radius: 30, look: { skin: 2, hair: 6, hairColor: 4, outfit: 'agbada', body: 'b' },
    lines: ['Welcome to Compass University. Your application is still under review.', 'You can walk the campus and see the four areas. Lessons open once you\'re admitted.', 'Without lessons, you\'ll stay at entry level. With them, promotions open up.'], reply: 'We\'ll message you on WhatsApp when there\'s news.' },
  { id: 'babafemi', name: 'Baba Femi', role: 'Retired engineer · park regular', x: 1010, y: 1180, radius: 20, look: { skin: 5, hair: 1, hairColor: 5, outfit: 'kaftan', body: 'a' },
    lines: ['Forty years fixing turbines. Every morning I wanted to go back.', 'Come, play a quick trivia round with me at the table.'], reply: 'Patience is a skill too, my child.' },
  { id: 'tunde', name: 'Tunde', role: 'Bytehive developer', x: 1720, y: 860, radius: 60, look: { skin: 3, hair: 1, hairColor: 0, outfit: 'hoodie', body: 'a' },
    lines: ['I spent four hours on one bug today. Best four hours of my week.', 'You can watch a shift inside. See if it charges you or drains you.'], reply: 'Have you tried turning it off and on again?' },
];
