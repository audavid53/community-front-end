import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { io, type Socket } from 'socket.io-client';
import { ARENA, buildGrid, isSolid, openTileIn, workSeats } from '../shared/map';
import { INTERVIEW_QUESTIONS, TASKS, JOBS, REPUTATION } from '../shared/game';
import { careerGrid, canEnterArenaTile, deskFor, inReception } from '../shared/career';

const folder = path.resolve('art-work/community-v3/test-' + Date.now());
fs.mkdirSync(folder, { recursive: true });
const checks: string[] = [], sockets: Socket[] = [];
const port = 3117;
const server = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'server/index.ts'], { cwd: process.cwd(), env: { ...process.env, SERVER_PORT: String(port), DB_FILE: path.join(folder, 'db.json'), TEAM_ASSIGNMENTS_FILE: path.join(folder, 'assignments.json'), DEMO_COHORTS: '1', COMMUNITY_DISABLE_AI: '1', TASK_TIME_SCALE: '0.01', GAME_DAY_MS: '1000' }, stdio: ['ignore', 'pipe', 'pipe'] });
let logs = ''; server.stdout.on('data', chunk => logs += chunk); server.stderr.on('data', chunk => logs += chunk);
const pause = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));
const wait = async (condition: () => boolean, label: string) => { for (let i = 0; i < 120; i++) { if (condition()) return; await pause(); } throw new Error('Timed out: ' + label + '\n' + logs); };
const call = (socket: Socket, event: string, payload: unknown = {}): Promise<any> => new Promise((resolve, reject) => socket.timeout(6000).emit(event, payload, (error: Error | null, response: unknown) => error ? reject(error) : resolve(response)));
type Client = { socket: Socket; id: string; state: any; team: any; convos: any[]; profile: any; corrections: number; shift: any };
async function connect(index: number): Promise<Client> {
  const socket = io(`http://localhost:${port}`, { transports: ['websocket'], forceNew: true }); sockets.push(socket);
  const client: Client = { socket, id: `test-${index}`, state: null, team: null, convos: [], profile: null, corrections: 0, shift: null };
  socket.on('team', payload => client.team = payload);
  socket.on('shift', shift => client.shift = shift);
  socket.on('profile', profile => client.profile = profile);
  socket.on('convo', convo => client.convos.push(convo));
  socket.on('position:correct', () => client.corrections++);
  await wait(() => socket.connected, 'connection');
  client.state = await call(socket, 'hello', { userId: client.id, name: `Test Fellow ${index}` });
  client.profile = client.state.profile; client.team = client.state.team; client.convos.push(...client.state.convos);
  await call(socket, 'room:join', { room: 'arena' });
  return client;
}
async function move(client: Client, point: { x: number; y: number }) { client.socket.emit('move', { ...point, dir: 0, moving: false }); await pause(); }
const questions = [...INTERVIEW_QUESTIONS, ...Object.values(TASKS).flat()];
const answer = (question: any) => { const match = questions.find(item => item.q === question.q); assert(match); return match.answer; };
const grid = buildGrid(ARENA);
function workplace(companyId: string) { const zone = ARENA.zones.find(zone => zone.id === companyId)!; for (let y = zone.y + 1; y < zone.y + zone.h - 1; y++) for (let x = zone.x + 1; x < zone.x + zone.w - 1; x++) if (!inReception(zone, x + .5, y + .5) && !isSolid(grid, x + .5, y + .5)) return { x: x + .5, y: y + .5 }; throw Error('No work area'); }
const plaza = openTileIn(grid, ARENA.zones.find(zone => zone.kind === 'jobboard')!);
async function hire(client: Client, jobId = JOBS.find(job => job.minRank === 0)!.id) { await move(client, plaza); const job = JOBS.find(job => job.id === jobId)!; const response = await call(client.socket, 'job:apply', { jobId }); if (response.error) return response.error as string; const result = await call(client.socket, 'interview:submit', { id: response.interview.id, answers: response.interview.questions.map(answer) }); assert(result.passed, JSON.stringify(result)); await wait(() => client.profile.job?.jobId === jobId, 'hired profile'); return job; }
const desk = (client: Client, kind: 'job' | 'gig') => { const point = deskFor(client.profile, kind); assert(point, 'no desk'); return point!; };
/** Sits down, starts a task, and either stays seated or walks away until the deadline. */
async function task(client: Client, stay: boolean, kind: 'job' | 'gig' = 'job') { await move(client, desk(client, kind)); await pause(350); const response = await call(client.socket, 'shift:start', { kind }); assert(!response.error, response.error); if (!stay) await move(client, plaza); await wait(() => client.shift?.id === response.shift.id && client.shift.done, 'task result'); return client.shift; }

try {
  await wait(() => /listening|localhost:3117/i.test(logs), 'server startup');
  const clients: Client[] = []; for (let index = 0; index < 7; index++) clients.push(await connect(index));
  const team = clients[0].team.team;
  await wait(() => clients[0].team?.team.members.length === 5 && clients[0].team.team.project?.tasks.length === 5, 'five-person assigned project');
  assert(clients.slice(0, 5).every(client => client.team.team.id === team.id)); assert.notEqual(clients[5].team.team.id, team.id);
  assert((await call(clients[0].socket, 'team:join', { code: 'ANY' })).error); checks.push('Admin-style cohort assignment, five-person limit, invite flow disabled');
  assert((await call(clients[0].socket, 'project:beginAssessment')).error);
  for (const zone of ARENA.zones.filter(zone => zone.kind === 'company')) {
    const restricted = careerGrid(ARENA, { job: null }); const reception = openTileIn(restricted, zone); assert(inReception(zone, reception.x, reception.y)); assert(canEnterArenaTile({}, reception.x, reception.y));
  }
  await move(clients[0], { x: 6.5, y: 9.5 }); assert(clients[0].corrections > 0);
  assert((await call(clients[0].socket, 'job:apply', { jobId: 'an-web' })).error);
  const job = await hire(clients[0]); assert(typeof job !== 'string', job as string); assert.equal(workSeats(ARENA, 'paystack').length, 6);
  assert((await call(clients[0].socket, 'shift:start', { kind: 'job' })).error, 'must sit before working');
  const first = await task(clients[0], true); assert.equal(first.result.delivered, 1); assert.equal(first.result.coins, (job as any).pay); assert.equal(first.result.repDelta, REPUTATION.onTimeGain);
  checks.push('Desks: hiring assigns a desk, tasks need you seated, a full on-time delivery pays in full');
  let reputation = 100, fired = false;
  for (let round = 1; round <= 5 && !fired; round++) { const result = (await task(clients[0], false)).result; assert(result.delivered < 0.5, 'walking away pauses work'); assert(result.repDelta < 0); reputation = result.reputation; fired = !!result.fired; }
  assert(fired && reputation < REPUTATION.fireBelow, 'fired once reputation falls below the threshold');
  assert(/reputation/i.test(await hire(clients[0]) as string), 'low reputation blocks rehiring');
  assert.equal(clients[0].profile.job, null); checks.push('Leaving the desk pauses work, late deliveries pay partially and cut reputation, low reputation gets you fired and blocks rehiring');
  for (const client of clients.slice(1, 6)) assert(typeof await hire(client) !== 'string');
  assert(/no free desk/i.test(await hire(clients[6]) as string), 'a full company does not hire'); checks.push('Companies stop hiring when every desk is taken');
  await move(clients[1], plaza); assert(!(await call(clients[1].socket, 'gig:accept', { jobId: 'an-design' })).error); await wait(() => clients[1].profile.gig?.jobId === 'an-design', 'gig profile');
  const gig = await task(clients[1], true, 'gig'); assert(gig.speed < 1, 'juggling a gig at low skill slows you'); assert(gig.result.delivered < 0.6, 'a 5-minute task cannot fit a 3-minute deadline at low speed'); assert.equal(clients[1].profile.gig, null);
  checks.push('Gigs use Co-work Café desks; slow workers deliver part of a task for part of the pay');
  assert(!(await call(clients[2].socket, 'auto:set', { on: true })).error); await move(clients[2], desk(clients[2], 'job'));
  await wait(() => clients[2].shift?.auto === true, 'autopilot starts the task once seated');
  clients[2].socket.disconnect(); await pause(3500);
  const back = io(`http://localhost:${port}`, { transports: ['websocket'], forceNew: true }); sockets.push(back); await wait(() => back.connected, 'reconnect');
  const returned = await call(back, 'hello', { userId: clients[2].id }); assert(returned.autoReport?.shifts >= 1, 'autopilot keeps working offline');
  clients[2].socket = back; back.on('team', payload => clients[2].team = payload); back.on('profile', profile => clients[2].profile = profile); await call(back, 'room:join', { room: 'arena' });
  checks.push('Autopilot starts tasks at your desk and keeps working while you are offline');
  const active = clients[0].team.team.project;
  const work = '1. I researched the customer problem with 5 Lagos business owners. For example, I tested a clearer message and recorded the result.\n2. I built a simple recommendation and checked the evidence with two teammates.\n3. Next step: we will test the proposal by Friday and compare results with the original approach. This explains the problem, solution and practical recommendation for the shared project.';
  for (const client of clients.slice(0, 5)) { const result = await call(client.socket, 'project:submit', { text: work, evidence: 'Test evidence: 5 interviews, 3 prototype screens and a comparison of the original and revised approach.', journey: 'I started with research, compared two options, built a draft and tested the result. The first version was confusing, so I revised the instructions.' }); assert(!result.error, result.error); }
  await wait(() => clients[0].team.submissions.filter((sub: any) => sub.projectId === active.id && sub.ai).length === 5, 'coach assessment');
  assert(!(await call(clients[0].socket, 'project:beginAssessment')).error);
  const submissions = clients[0].team.submissions.filter((sub: any) => sub.projectId === active.id);
  assert((await call(clients[0].socket, 'project:review', { submissionId: submissions.find((sub: any) => sub.userId === clients[0].id).id, scores: [3, 3, 3], comment: 'This should be rejected because it is my own work.' })).error);
  for (let index = 0; index < 5; index++) {
    const sub = submissions.find((sub: any) => sub.userId === clients[index].id);
    for (let offset = 1; offset <= 2; offset++) {
      const client = clients[(index + offset) % 5];
      const comment = offset === 1 ? 'Your evidence is clear. Good work on this task.' : 'Your research is useful because the five interviews provide evidence for the result. Next time you could add a baseline comparison and test with a larger group.';
      const result = await call(client.socket, 'project:review', { submissionId: sub.id, scores: [3, 3, 3], comment }); assert(!result.error, result.error);
    }
  }
  await wait(() => clients[0].team.team.project.phase === 'complete', 'completed group assessment');
  const settled = clients[0].team.submissions.filter((sub: any) => sub.projectId === active.id);
  assert(settled.every((sub: any) => sub.status === 'approved' && sub.reward));
  assert(settled.some((sub: any) => sub.reviews.some((review: any) => review.assessment.quality === 1)));
  assert(settled.some((sub: any) => sub.reviews.some((review: any) => review.assessment.quality === 3)));
  assert((await call(clients[5].socket, 'project:review', { submissionId: settled[0].id, scores: [3,3,3], comment: 'This cross-team assessment must be rejected.' })).error);
  assert(!(await call(clients[0].socket, 'project:new')).error);
  await wait(() => clients[0].team.team.project.round === 2, 'next group project');
  assert.notEqual(clients[0].team.team.project.leaderId, active.leaderId);
  checks.push('Five individual submissions, evidence/process, self/cross-team review protection, assessed feedback, differentiated rewards and rotating leader');
  const request = await call(clients[2].socket, 'interact:request', { to: clients[3].id, kind: 'friend' }); assert(!request.error, request.error);
  assert(!(await call(clients[3].socket, 'interact:respond', { id: request.request.id, accept: true })).error);
  const refreshed = await call(clients[2].socket, 'hello', { userId: clients[2].id });
  const conversation = refreshed.convos.find((convo: any) => convo.kind === 'dm' && convo.members.includes(clients[3].id)); assert(conversation);
  assert(!(await call(clients[2].socket, 'chat:send', { convoId: conversation.id, text: 'Isolated community test message' })).error);
  assert((await call(clients[5].socket, 'chat:send', { convoId: conversation.id, text: 'Unauthorized test' })).error);
  checks.push('Accepted friend requests open a private chat; outsiders cannot send into it');
  fs.writeFileSync('art-work/community-v3/validation.json', JSON.stringify({ at: new Date().toISOString(), passed: checks, isolatedSave: folder }, null, 2));
  console.log('PASS\n' + checks.map(check => '• ' + check).join('\n'));
} finally { sockets.forEach(socket => socket.disconnect()); server.kill(); }
