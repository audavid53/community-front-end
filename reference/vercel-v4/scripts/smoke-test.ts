// End-to-end check of the realtime server: hire, sit and start a task, friends, chat, team, peer review.
// Run with the server up:  npx tsx scripts/smoke-test.ts
import { io } from 'socket.io-client';
import { INTERVIEW_QUESTIONS, TASKS } from '../shared/game';
import { ARENA, workSeats } from '../shared/map';

const URL = process.env.SERVER_URL ?? 'http://localhost:3001';
const ALL_QUESTIONS = [...INTERVIEW_QUESTIONS, ...Object.values(TASKS).flat()];
const answerFor = (q: string) => ALL_QUESTIONS.find((x) => x.q === q)?.answer ?? 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const s = io(URL, { transports: ['websocket'] });
const call = (ev: string, payload: unknown = {}) => new Promise<any>((res) => s.emit(ev, payload, res));
const events: Record<string, any[]> = {};
s.onAny((ev, payload) => (events[ev] ??= []).push(payload));

function check(label: string, ok: unknown, detail?: unknown) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail !== undefined ? '  ' + JSON.stringify(detail) : ''}`);
  if (!ok) process.exitCode = 1;
}

await new Promise<void>((r) => s.on('connect', () => r()));
const userId = 'u-smoke-' + Date.now();
const hello = await call('hello', { userId, name: 'Smoke Tester' });
check('hello returns a profile', hello.profile?.id === userId, hello);
check('NPC fellows are online', hello.people.filter((p: any) => p.isBot && p.online).length >= 8);

check('join arena', (await call('room:join', { room: 'arena' })).ok);
s.emit('move', { x: 32.5, y: 24.5, dir: 0, moving: false });
await sleep(200);

const apply = await call('job:apply', { jobId: 'ps-support' });
check('apply at job board starts interview', apply.ok && apply.interview?.questions.length === 3, apply);
const answers = apply.interview.questions.map((q: any) => answerFor(q.q));
const iv = await call('interview:submit', { id: apply.interview.id, answers });
check('correct interview answers get hired', iv.passed, iv);

const notSeated = await call('shift:start');
check('task refuses until you sit at your desk', !!notSeated.error);
await sleep(300);
const job = (events.profile ?? []).at(-1)?.job;
const desk = workSeats(ARENA, 'paystack')[job?.seat ?? 0];
s.emit('move', { x: desk.x, y: desk.y, dir: 0, moving: false });
await sleep(400);
const shift = await call('shift:start');
check('task starts at your Paystack desk', shift.ok && shift.shift.workNeeded > 0, shift);
const fr = await call('interact:request', { to: 'bot-chioma', kind: 'friend' });
check('friend request to NPC sent', fr.ok, fr);
await sleep(3500);
const prof = (events.profile ?? []).at(-1);
check('NPC accepted friend request', prof?.friends?.includes('bot-chioma'), prof?.friends);
const convoId = 'dm:' + [userId, 'bot-chioma'].sort().join(':');
check('DM conversation opened', (events['open:chat'] ?? []).some((e) => e.convoId === convoId));
await call('chat:send', { convoId, text: 'Hello! How do I get a job?' });
await sleep(3500);
const botMsg = (events['chat:message'] ?? []).find((m) => m.convoId === convoId && m.from === 'bot-chioma' && !m.system);
check('NPC replied in chat', !!botMsg, events['chat:message']);

check('create team', (await call('team:create', { name: 'Smoke Squad' })).ok);
check('invite NPC friend to team', (await call('team:invite', { userId: 'bot-chioma' })).joined);
const sub = await call('upskill:submit', {
  skillId: 'communication',
  text: 'Hi, I am a final-year economics student in Lagos who loves turning messy market data into clear stories. I built a POS volume dashboard for my uncle\'s shop. I would love to learn how your team helps merchants get paid faster — could we talk for 10 minutes this week?',
});
check('submit skill for review', sub.ok, sub);
await sleep(9000);
const team = (events.team ?? []).at(-1);
const mine = team?.submissions?.find((x: any) => x.userId === userId);
check('NPC teammate reviewed and approved', mine?.status === 'approved', mine);
const finalProf = (events.profile ?? []).at(-1);
check('approval raised skill level', finalProf?.skills?.communication === 1, finalProf?.skills);
console.log(`Final: ${finalProf?.coins} coins, ${finalProf?.xp} XP, energy ${finalProf?.energy}`);

await call('team:leave');
s.close();
