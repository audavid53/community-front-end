// Realtime server: presence, movement, chat, jobs & shifts, teams and peer review.
// State lives in memory and is saved to data/db.json so restarts keep progress.
import express from 'express';
import { createServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import {
  COMPANIES,
  ENERGY_MAX,
  INTERVIEW_QUESTIONS,
  JOBS,
  QUESTS,
  QUEST_CHEST_COINS,
  RANKS,
  REVIEW_COINS,
  REPUTATION,
  REVIEW_XP,
  SKILLS,
  TASKS,
  TASK_ENERGY_COST,
  TEAM_MAX,
  UPSKILL_XP,
  rankIndexForXp,
  reputationDelta,
  workSpeed,
  type Job,
  type Question,
} from '../shared/game.js';
import { ARENA, SEAT_RADIUS, buildGrid, findPath, isSolid, trainingRoom, workSeats, zoneAt, type MapDef } from '../shared/map.js';
import type {
  AvatarLook,
  ChatMessage,
  Conversation,
  Employment,
  InteractionRequest,
  InterviewState,
  Profile,
  PublicPlayer,
  ShiftState,
  Status,
  Submission,
  Team,
  Toast,
} from '../shared/types.js';
import { CHARACTER_BASES, normalizeLook } from '../shared/types.js';
import { aiStatus, assessSubmission, planTeamProject, assessPeerReview } from './ai.js';
import { programmeAssignment } from './cohorts.js';
import { registerCommunityProjects } from './communityProjects.js';
import { canEnterArenaTile, earnedTools, jobRequirements, receptionPoint, workZoneId } from '../shared/career.js';
import { BOT_SEEDS, botReply } from './bots.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.VERCEL ? path.join(os.tmpdir(), 'career-compass-v4-preview') : path.join(__dirname, '..', 'data');
// DB_FILE lets a second dev server keep its own save instead of overwriting the first one's
const DB_FILE = process.env.DB_FILE ? path.resolve(process.env.DB_FILE) : path.join(DATA_DIR, 'db.json');
// SERVER_PORT, not PORT: dev tools often set PORT for the Vite client.
const PORT = Number(process.env.SERVER_PORT ?? 3001);
// A job's daily task quota resets every game day. Tests shorten days and task durations.
const DAY_MS = Number(process.env.GAME_DAY_MS ?? 86_400_000);
const TASK_TIME_SCALE = Number(process.env.TASK_TIME_SCALE ?? 1);

// ---------------- persistence ----------------

interface Db {
  profiles: Record<string, Profile>;
  teams: Record<string, Team>;
  convos: Record<string, Conversation>;
  messages: Record<string, ChatMessage[]>;
  submissions: Record<string, Submission>;
  friendRequests: InteractionRequest[];
}

function loadDb(): Db {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Db;
  } catch {
    return { profiles: {}, teams: {}, convos: {}, messages: {}, submissions: {}, friendRequests: [] };
  }
}

const db = loadDb();
// profiles saved before the 3D characters had a different avatar shape
for (const p of Object.values(db.profiles)) {
  p.avatar = normalizeLook(p.avatar);
  p.tools = earnedTools(p);
  p.reputation ??= REPUTATION.start;
  // gigs used to be worked at the company; they now use the Co-work Café's desks
  if (p.gig && p.gig.seat === undefined) p.gig = null;
}
// Older local demo saves could put practice NPCs into a learner cohort.
// Group assessment now requires real assigned members; preserve learner work.
for (const team of Object.values(db.teams)) {
  if (team.assignmentSource !== 'demo-rule') continue;
  team.members = team.members.filter(id => !db.profiles[id]?.isBot);
  if (team.project) {
    team.project.tasks = team.project.tasks.filter(task => team.members.includes(task.memberId));
    if (!team.members.length) team.project = undefined;
    else if (!team.members.includes(team.project.leaderId)) team.project.leaderId = team.members[0];
  }
  if (db.convos['team:' + team.id]) db.convos['team:' + team.id].members = [...team.members];
}
for (const profile of Object.values(db.profiles)) if (profile.isBot && profile.teamId && db.teams[profile.teamId]?.assignmentSource === 'demo-rule') profile.teamId = null;
let saveTimer: NodeJS.Timeout | null = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(db));
  }, 1000);
}

// ---------------- runtime state ----------------

const ARENA_GRID = buildGrid(ARENA);
const TRAINING = trainingRoom('Team', SKILLS);
const TRAINING_GRID = buildGrid(TRAINING);

const players = new Map<string, PublicPlayer>(); // online players (and bots)
const socketsByUser = new Map<string, Set<string>>();
const shifts = new Map<string, ShiftState>();
const interviews = new Map<string, InterviewState>();
const talkRequests = new Map<string, InteractionRequest>();

const uid = (p = '') => p + Math.random().toString(36).slice(2, 10);
const now = () => Date.now();
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = <T,>(arr: T[]) => arr.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

function mapFor(room: string): { def: MapDef; grid: typeof ARENA_GRID } {
  return room.startsWith('team:') ? { def: TRAINING, grid: TRAINING_GRID } : { def: ARENA, grid: ARENA_GRID };
}

function defaultAvatar(): AvatarLook {
  return { base: pick(CHARACTER_BASES) };
}

function newProfile(id: string, name: string, avatar?: AvatarLook, isBot = false): Profile {
  return {
    id,
    name,
    avatar: avatar ?? defaultAvatar(),
    coins: isBot ? 200 : 50,
    xp: 0,
    energy: ENERGY_MAX,
    skills: {},
    friends: [],
    teamId: null,
    job: null,
    quests: {},
    questChestClaimed: false,
    tutorialDone: isBot,
    isBot,
    shiftsDone: 0,
    autoMode: false,
    tools: ['notebook', 'phone'],
    gig: null,
    reputation: REPUTATION.start,
    completedWork: 0,
  };
}

function publicFromProfile(p: Profile): PublicPlayer {
  const live = players.get(p.id);
  if (live) return live;
  return {
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    rank: rankIndexForXp(p.xp),
    status: 'away',
    jobTitle: p.job?.title ?? null,
    companyId: p.job?.companyId ?? null,
    x: 0,
    y: 0,
    dir: 0,
    moving: false,
    room: '',
    online: false,
    isBot: p.isBot,
  };
}

// ---------------- socket plumbing ----------------

const app = express();
const http = createServer(app);
const io = new Server(http, { cors: { origin: true }, path: process.env.VERCEL ? '/api/game' : '/socket.io' });
app.get(['/api/game', '/api/health'], (_request, response) => response.json({ ok: true, version: 'community-v4', storage: process.env.VERCEL ? 'temporary-preview' : 'local-json' }));

// Dev only: the art bake page posts rendered PNGs here (saved to art-work/bake/).
if (process.env.NODE_ENV !== 'production') {
  app.post('/dev/bake/:name', express.raw({ type: '*/*', limit: '40mb' }), (req, res) => {
    const name = String(req.params.name).replace(/[^a-z0-9_.-]/gi, '');
    const dir = path.join(__dirname, '..', 'art-work', 'bake');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name.includes('.') ? name : name + '.png'), req.body as Buffer);
    res.json({ ok: true, bytes: (req.body as Buffer).length });
  });
}

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

function emitTo(userId: string, event: string, payload: unknown) {
  const ids = socketsByUser.get(userId);
  if (!ids) return;
  for (const sid of ids) io.to(sid).emit(event, payload);
}

function toast(userId: string, kind: Toast['kind'], text: string) {
  emitTo(userId, 'toast', { id: uid('t'), kind, text } satisfies Toast);
}

function pushProfile(userId: string) {
  const p = db.profiles[userId];
  if (p && !p.isBot) emitTo(userId, 'profile', p);
}

function broadcastPlayer(p: PublicPlayer) {
  io.emit('player:update', p);
}

function syncPublic(userId: string) {
  const prof = db.profiles[userId];
  const live = players.get(userId);
  if (!prof || !live) return;
  live.name = prof.name;
  live.avatar = prof.avatar;
  live.rank = rankIndexForXp(prof.xp);
  live.jobTitle = prof.job?.title ?? null;
  live.companyId = prof.job?.companyId ?? null;
  broadcastPlayer(live);
}

// ---------------- rewards & quests ----------------

function award(userId: string, coins: number, xp: number, reason: string) {
  const p = db.profiles[userId];
  if (!p) return;
  const before = rankIndexForXp(p.xp);
  p.coins += coins;
  p.xp += xp;
  const after = rankIndexForXp(p.xp);
  const parts = [coins ? `+${coins} coins` : '', xp ? `+${xp} XP` : ''].filter(Boolean).join(' · ');
  if (parts) toast(userId, coins ? 'coins' : 'xp', `${parts} — ${reason}`);
  if (after > before) toast(userId, 'rank', `Rank up! You are now ${RANKS[after].name}. Better job offers unlocked.`);
  pushProfile(userId);
  syncPublic(userId);
  save();
}

function completeQuest(userId: string, questId: string) {
  const p = db.profiles[userId];
  if (!p || p.isBot || p.quests[questId]) return;
  const q = QUESTS.find((qq) => qq.id === questId);
  if (!q) return;
  p.quests[questId] = true;
  toast(userId, 'quest', `Quest complete: ${q.title}`);
  award(userId, q.coins, 0, 'quest reward');
}

// ---------------- chat ----------------

function dmId(a: string, b: string) {
  return 'dm:' + [a, b].sort().join(':');
}

function ensureDm(a: string, b: string): Conversation {
  const id = dmId(a, b);
  let c = db.convos[id];
  if (!c) {
    c = { id, kind: 'dm', members: [a, b], lastAt: now() };
    db.convos[id] = c;
    db.messages[id] = [];
    save();
  }
  for (const m of c.members) emitTo(m, 'convo', c);
  return c;
}

function postMessage(convoId: string, from: string, text: string, system = false) {
  const c = db.convos[convoId];
  if (!c) return;
  const msg: ChatMessage = { id: uid('m'), convoId, from, text: text.slice(0, 1000), at: now(), system };
  const list = (db.messages[convoId] ??= []);
  list.push(msg);
  if (list.length > 300) list.splice(0, list.length - 300);
  c.lastAt = msg.at;
  for (const m of c.members) {
    emitTo(m, 'convo', c);
    emitTo(m, 'chat:message', msg);
  }
  save();
  // bots answer DMs
  if (!system && c.kind === 'dm') {
    const other = c.members.find((m) => m !== from);
    const bot = other ? db.profiles[other] : undefined;
    if (bot?.isBot) {
      const delay = 1200 + Math.random() * 1800;
      setTimeout(() => emitTo(from, 'chat:typing', { convoId, from: bot.id }), 400);
      setTimeout(() => postMessage(convoId, bot.id, botReply(bot.name, text, db.profiles[from]?.name ?? 'friend', db.profiles[from])), delay);
    }
  }
}

function ensureTeamConvo(team: Team) {
  const id = 'team:' + team.id;
  let c = db.convos[id];
  if (!c) {
    c = { id, kind: 'team', members: [...team.members], name: team.name, lastAt: now() };
    db.convos[id] = c;
    db.messages[id] = [];
  }
  c.members = [...team.members];
  c.name = team.name;
  for (const m of c.members) emitTo(m, 'convo', c);
  save();
  return c;
}

// ---------------- teams ----------------

function teamPayload(teamId: string | null) {
  if (!teamId || !db.teams[teamId]) return null;
  const team = db.teams[teamId];
  const submissions = Object.values(db.submissions).filter((s) => s.teamId === teamId);
  return { team, submissions };
}

const preparingProjects = new Set<string>();
async function prepareProject(team: Team) {
  if (preparingProjects.has(team.id) || team.project && team.project.phase !== 'complete') return;
  preparingProjects.add(team.id);
  try {
    const round = (team.projectRound ?? 0) + 1;
    const roster = [...team.members];
    const interest = db.profiles[roster[0]]?.interest;
    const skill = SKILLS.find(skill => skill.id === interest) ?? SKILLS[(round - 1) % SKILLS.length];
    const plan = await planTeamProject(skill, roster, round - 1);
    if (!db.teams[team.id]) return;
    plan.tasks = plan.tasks.filter(task => team.members.includes(task.memberId));
    for (const memberId of team.members) if (!plan.tasks.some(task => task.memberId === memberId)) plan.tasks.push({ memberId, skillId: skill.id, title: 'Validate the recommendation', brief: 'Test the group proposal, explain your process, and provide evidence plus one practical improvement.' });
    team.projectRound = round;
    team.project = { id: uid('project'), round, title: plan.title, brief: plan.brief, source: plan.source, leaderId: roster[(round - 1) % roster.length], dueAt: now() + 48 * 60 * 60_000, phase: 'working', tasks: plan.tasks.map(task => ({ ...task, id: uid('task') })) };
    postMessage(ensureTeamConvo(team).id, team.project.leaderId, `New team project: ${plan.title}. ${db.profiles[team.project.leaderId]?.name ?? 'Your teammate'} leads this round.`, true);
    pushTeam(team.id);
    save();
  } finally { preparingProjects.delete(team.id); }
}

function assignProgrammeTeam(profile: Profile) {
  const assignment = programmeAssignment(profile, Object.values(db.teams));
  if (assignment && assignment.id !== profile.teamId) {
    const destination = db.teams[assignment.id];
    if (destination && !destination.members.includes(profile.id) && destination.members.length >= TEAM_MAX) return;
    const previous = profile.teamId ? db.teams[profile.teamId] : null;
    if (previous) {
      previous.members = previous.members.filter(id => id !== profile.id);
      if (previous.project) {
        previous.project.tasks = previous.project.tasks.filter(task => task.memberId !== profile.id);
        if (!previous.members.length) previous.project = undefined;
        else if (!previous.members.includes(previous.project.leaderId)) previous.project.leaderId = previous.members[0];
      }
      ensureTeamConvo(previous); pushTeam(previous.id);
    }
    const team = db.teams[assignment.id] ??= { id: assignment.id, name: assignment.name, code: '', members: [], xp: 0, createdAt: now(), assignmentSource: assignment.source };
    if (team.members.length >= TEAM_MAX) return;
    joinTeam(profile.id, team);
  }
  const team = profile.teamId ? db.teams[profile.teamId] : null;
  if (!team) return;
  if (!team.project) void prepareProject(team);
  else if (team.project.phase === 'working' && !team.project.tasks.some(task => task.memberId === profile.id)) {
    const skill = SKILLS.find(skill => skill.id === team.project!.tasks[0]?.skillId) ?? SKILLS[0];
    const responsibility = ['Research the problem', 'Design the solution', 'Build the first version', 'Test with users', 'Present the recommendation'][team.members.indexOf(profile.id) % 5];
    team.project.tasks.push({ id: uid('task'), memberId: profile.id, skillId: skill.id, title: responsibility, brief: `${responsibility} for “${team.project.title}”. Coordinate with your teammates, record your decisions and process, and provide evidence of your contribution.` });
    pushTeam(team.id); save();
  }
}

function pushTeam(teamId: string) {
  const payload = teamPayload(teamId);
  if (!payload) return;
  for (const m of payload.team.members) emitTo(m, 'team', payload);
}

function joinTeam(userId: string, team: Team) {
  const p = db.profiles[userId];
  if (!p) return;
  if (!team.members.includes(userId)) team.members.push(userId);
  p.teamId = team.id;
  const c = ensureTeamConvo(team);
  postMessage(c.id, userId, `${p.name} joined the team`, true);
  pushTeam(team.id);
  pushProfile(userId);
  completeQuest(userId, 'joinTeam');
  save();
}

function requiredReviews(team: Team) {
  return Math.max(1, Math.min(2, team.members.length - 1));
}

function settleSubmission(sub: Submission) {
  const team = db.teams[sub.teamId];
  if (!team || sub.status !== 'pending') return;
  if (sub.projectId) {
    const project = team.project;
    if (!project || project.id !== sub.projectId || project.phase !== 'review' || !sub.ai) return;
    const reviews = sub.reviews.filter(review => review.assessment);
    if (reviews.length < requiredReviews(team)) return;
    const peer = reviews.reduce((sum, review) => sum + review.scores.reduce((a, b) => a + b, 0) / 3, 0) / reviews.length;
    const ai = sub.ai.scores.reduce((a, b) => a + b, 0) / 3;
    const quality = Math.round((ai * 0.6 + peer * 0.4) / 3 * 100);
    const author = db.profiles[sub.userId];
    if (quality >= 60 && ai >= 5 / 3 && author) {
      sub.status = 'approved';
      const coins = Math.round(15 + quality * 0.25);
      const xp = Math.round((UPSKILL_XP[sub.level] ?? 150) * quality / 100);
      sub.reward = { coins, xp, quality };
      author.skills[sub.skillId] = Math.min(3, Math.max(author.skills[sub.skillId] ?? 0, sub.level + 1));
      author.tools = earnedTools(author);
      team.xp += xp;
      gainReputation(author, REPUTATION.reviewGain);
      award(author.id, coins, xp, 'team project assessment');
      completeQuest(author.id, 'passReview');
    } else sub.status = 'changes';
    if (project.tasks.every(task => task.submissionId && db.submissions[task.submissionId]?.status === 'approved')) {
      project.phase = 'complete';
      postMessage(ensureTeamConvo(team).id, project.leaderId, 'Project complete. Everyone has been assessed. The next project rotates the team leader.', true);
    }
    pushTeam(team.id); save(); return;
  }
  if (sub.reviews.length < requiredReviews(team)) return;
  const avg = sub.reviews.reduce((a, r) => a + (r.scores[0] + r.scores[1] + r.scores[2]) / 3, 0) / sub.reviews.length;
  const author = db.profiles[sub.userId];
  const skill = SKILLS.find((s) => s.id === sub.skillId)!;
  if (avg >= 2) {
    sub.status = 'approved';
    if (author) {
      author.skills[sub.skillId] = Math.max(author.skills[sub.skillId] ?? 0, sub.level + 1);
      author.tools = earnedTools(author);
      const xp = UPSKILL_XP[sub.level] ?? 150;
      team.xp += Math.round(xp / 2);
      toast(author.id, 'info', `${skill.name} level ${sub.level + 1} approved by your team`);
      gainReputation(author, REPUTATION.reviewGain);
      award(author.id, 10, xp, `${skill.name} upskill`);
      completeQuest(author.id, 'passReview');
    }
  } else {
    sub.status = 'changes';
    if (author) toast(author.id, 'warn', `Your team asked for changes on ${skill.name}. Read the feedback and resubmit.`);
  }
  save();
}

// Solo learners get reviewed by the mentor NPC.
const MENTOR_ID = 'bot-mentor';
const GUIDE_ID = 'bot-guide';

function scheduleBotReviews(sub: Submission) {
  const team = db.teams[sub.teamId];
  if (!team) return;
  const reviewers = team.members.filter((m) => m !== sub.userId && db.profiles[m]?.isBot);
  if (team.members.length === 1) reviewers.push(MENTOR_ID);
  reviewers.forEach((botId, i) => {
    setTimeout(() => {
      const s = db.submissions[sub.id];
      if (!s || s.status !== 'pending' || s.reviews.some((r) => r.reviewerId === botId)) return;
      // bots review the way a person using the AI assistant would: mostly agree, sometimes a point stricter
      const ai = s.ai;
      const base = ai?.scores ?? [2, 2, 2];
      const scores = base.map((n) => Math.max(1, Math.min(3, n - (Math.random() < 0.2 ? 1 : 0)))) as [number, number, number];
      const comment = ai ? `${ai.strengths} Next time: ${ai.improve.charAt(0).toLowerCase()}${ai.improve.slice(1)}` : 'Good effort. Add one concrete example and a clear next step.';
      s.reviews.push({ reviewerId: botId, scores, comment, at: now() });
      settleSubmission(s);
      pushTeam(s.teamId);
    }, 4000 + i * 2500 + Math.random() * 2000);
  });
}

// ---------------- jobs, interviews, shifts ----------------

function zoneOf(userId: string) {
  const p = players.get(userId);
  if (!p) return undefined;
  return zoneAt(mapFor(p.room).def, Math.floor(p.x), Math.floor(p.y));
}

// A task only progresses while its owner sits at their desk and isn't on a break.
// Delivering late pays for the share finished and costs reputation; reputation below
// REPUTATION.fireBelow ends a career role.

const dayKey = (t = now()) => Math.floor(t / DAY_MS);
const jobOf = (e: Employment) => JOBS.find((j) => j.id === e.jobId);
const employmentFor = (p: Profile, kind: 'job' | 'gig') => (kind === 'gig' ? p.gig : p.job) ?? null;

function tasksLeft(e: Employment, kind: 'job' | 'gig') {
  const job = jobOf(e);
  if (!job) return 0;
  if (kind === 'gig') return 1; // a gig is one task, cleared once delivered
  return e.day === dayKey() ? Math.max(0, job.tasksPerDay - (e.tasksDone ?? 0)) : job.tasksPerDay;
}

/** Desk indexes already assigned in a workplace (company employees, or gig workers at the Co-work Café). */
function seatsTaken(zoneId: string, exceptUserId?: string) {
  const taken = new Set<number>();
  for (const p of Object.values(db.profiles)) {
    if (p.id === exceptUserId) continue;
    const e = zoneId === 'cowork' ? p.gig : p.job?.companyId === zoneId ? p.job : null;
    if (e?.seat !== undefined) taken.add(e.seat);
  }
  return taken;
}

function freeSeat(zoneId: string, exceptUserId?: string) {
  const taken = seatsTaken(zoneId, exceptUserId);
  const count = workSeats(ARENA, zoneId).length;
  for (let i = 0; i < count; i++) if (!taken.has(i)) return i;
  return -1;
}

/** Older saves have roles without a desk; give them one if any is free. */
function ensureSeat(p: Profile, kind: 'job' | 'gig') {
  const e = employmentFor(p, kind);
  if (!e || e.seat !== undefined) return e?.seat ?? -1;
  const seat = freeSeat(workZoneId(kind, e.companyId), p.id);
  if (seat >= 0) e.seat = seat;
  return seat;
}

function seatPoint(kind: 'job' | 'gig', e: Employment) {
  return e.seat === undefined ? undefined : workSeats(ARENA, workZoneId(kind, e.companyId))[e.seat];
}

function isSeated(userId: string, kind: 'job' | 'gig', e: Employment) {
  const live = players.get(userId);
  const seat = seatPoint(kind, e);
  if (!live || !seat || live.room !== 'arena') return false;
  return !!live.auto || Math.hypot(live.x - seat.x, live.y - seat.y) <= SEAT_RADIUS;
}

function gainReputation(p: Profile, delta: number) {
  p.reputation = Math.max(0, Math.min(100, (p.reputation ?? REPUTATION.start) + delta));
}

function keepInAccessibleSpace(profile: Profile) {
  const live = players.get(profile.id);
  if (!live || live.room !== 'arena' || canEnterArenaTile(profile, live.x, live.y)) return;
  const zone = zoneAt(ARENA, live.x, live.y);
  const point = zone?.kind === 'company' ? receptionPoint(zone) : ARENA.spawn;
  live.x = point.x; live.y = point.y;
  broadcastPlayer(live);
  emitTo(profile.id, 'position:correct', { ...point, room: 'arena' });
}

function placeName(kind: 'job' | 'gig', companyId: string) {
  return kind === 'gig' ? 'the Co-work Café' : `${COMPANIES.find((c) => c.id === companyId)?.name ?? 'your company'} HQ`;
}

/** Starts the next task for a job or gig. Returns the task, or an error to show the player. */
function startTask(p: Profile, kind: 'job' | 'gig', auto = false): ShiftState | string {
  const e = employmentFor(p, kind);
  if (!e) return 'Apply for a role or accept a gig on the job board first.';
  const existing = shifts.get(p.id);
  if (existing && !existing.done) return 'Finish your current task first.';
  const job = jobOf(e);
  if (!job) return 'That job no longer exists.';
  if (tasksLeft(e, kind) <= 0) return `You've delivered today's ${job.tasksPerDay} tasks. New ones arrive tomorrow — take a gig meanwhile.`;
  if (ensureSeat(p, kind) < 0) return `No free desk at ${placeName(kind, e.companyId)} right now.`;
  if (!isSeated(p.id, kind, e)) return `Sit at your desk in ${placeName(kind, e.companyId)} to start.`;
  if (p.energy < TASK_ENERGY_COST) return 'Too tired. Take a break at Mama Put Café or the Chill Garden.';
  const juggling = !!p.job && !!p.gig && workSpeed(p.skills, job) < 1.4;
  const speed = workSpeed(p.skills, job, p.energy, juggling);
  p.energy -= TASK_ENERGY_COST;
  const t = now();
  const s: ShiftState = {
    id: uid('s'),
    jobId: job.id,
    companyId: job.companyId,
    kind,
    zoneId: workZoneId(kind, e.companyId),
    taskNo: kind === 'gig' ? 1 : (e.day === dayKey() ? e.tasksDone ?? 0 : 0) + 1,
    tasksPerDay: kind === 'gig' ? 1 : job.tasksPerDay,
    startedAt: t,
    endsAt: t + job.deadlineSeconds * 1000 * TASK_TIME_SCALE,
    workNeeded: job.workSeconds * TASK_TIME_SCALE,
    progress: 0,
    speed,
    working: true,
    auto,
    done: false,
  };
  shifts.set(p.id, s);
  const live = players.get(p.id);
  if (live) {
    live.status = 'busy';
    broadcastPlayer(live);
  }
  pushProfile(p.id);
  save();
  return s;
}

function finishTask(userId: string, timedOut: boolean) {
  const s = shifts.get(userId);
  const p = db.profiles[userId];
  if (!s || s.done || !p) return;
  const job = JOBS.find((j) => j.id === s.jobId)!;
  const delivered = Math.min(1, s.progress / Math.max(0.001, s.workNeeded));
  const coins = Math.round(job.pay * delivered);
  const xp = Math.round(job.xp * delivered);
  const repDelta = reputationDelta(delivered);
  gainReputation(p, repDelta);
  const e = employmentFor(p, s.kind);
  if (e) {
    e.performance = Math.round(delivered * 100);
    if (e.day !== dayKey()) { e.day = dayKey(); e.tasksDone = 0; }
    e.tasksDone = (e.tasksDone ?? 0) + 1;
  }
  if (s.kind === 'gig') p.gig = null;
  const fired = !!p.job && (p.reputation ?? 0) < REPUTATION.fireBelow;
  if (fired) {
    toast(p.id, 'warn', `Your reputation fell to ${p.reputation}, so your employer let you go. Deliver gigs on time and upskill to rebuild it.`);
    p.job = null;
  }
  s.done = true;
  s.working = false;
  s.result = { delivered, coins, xp, late: timedOut, reputation: p.reputation ?? 0, repDelta, fired };
  p.completedWork = (p.completedWork ?? 0) + 1;
  p.shiftsDone += 1;
  const live = players.get(userId);
  if (live?.auto) {
    // offline on Autopilot: credit quietly and summarise when they return
    p.autoReport ??= { since: now(), shifts: 0, coins: 0, xp: 0 };
    p.autoReport.shifts += 1;
    p.autoReport.coins += coins;
    p.autoReport.xp += xp;
    p.coins += coins;
    p.xp += xp;
    live.rank = rankIndexForXp(p.xp);
    broadcastPlayer(live);
  } else {
    if (live) {
      live.status = 'available';
      broadcastPlayer(live);
    }
    emitTo(userId, 'shift', s);
    award(userId, coins, xp, `${job.title} task ${s.taskNo}/${s.tasksPerDay} · ${Math.round(delivered * 100)}% delivered`);
  }
  if (delivered > 0) completeQuest(userId, 'finishShift');
  pushProfile(userId); syncPublic(userId); keepInAccessibleSpace(p); save();
  setTimeout(() => {
    if (shifts.get(userId) === s) shifts.delete(userId);
  }, 30_000);
}

// ---------------- bots ----------------

interface BotBrain {
  path: { x: number; y: number }[];
  idleUntil: number;
  lastWave: Record<string, number>;
}
const brains = new Map<string, BotBrain>();

function randomOpenTileIn(def: MapDef, grid: typeof ARENA_GRID, zoneIds?: string[]) {
  const zones = zoneIds ? def.zones.filter((zz) => zoneIds.includes(zz.id)) : def.zones;
  for (let tries = 0; tries < 50; tries++) {
    const zn = pick(zones);
    const x = zn.x + 1 + Math.floor(Math.random() * (zn.w - 2));
    const y = zn.y + 1 + Math.floor(Math.random() * (zn.h - 2));
    if (!isSolid(grid, x, y)) return { x: x + 0.5, y: y + 0.5 };
  }
  return { x: def.spawn.x + 0.5, y: def.spawn.y + 0.5 };
}

function initBots() {
  for (const seed of BOT_SEEDS) {
    let prof = db.profiles[seed.id];
    if (!prof) {
      prof = newProfile(seed.id, seed.name, seed.avatar, true);
      prof.xp = seed.xp;
      db.profiles[seed.id] = prof;
    }
    prof.isBot = true;
    prof.avatar = normalizeLook(seed.avatar);
    const job = seed.jobId ? JOBS.find((j) => j.id === seed.jobId) : undefined;
    const seat = prof.job?.jobId === job?.id ? prof.job?.seat : undefined;
    prof.job = job ? { jobId: job.id, companyId: job.companyId, title: job.title, since: now(), seat } : null;
    if (prof.job && (seat === undefined || seatsTaken(prof.job.companyId, prof.id).has(seat))) {
      const free = freeSeat(prof.job.companyId, prof.id);
      prof.job.seat = free >= 0 ? free : undefined;
    }
    if (seed.id === MENTOR_ID) continue; // the mentor lives off-map
    const guide = seed.id === GUIDE_ID;
    const spot = guide ? guideSpot() : randomOpenTileIn(ARENA, ARENA_GRID);
    players.set(seed.id, {
      id: seed.id,
      name: prof.name,
      avatar: prof.avatar,
      rank: rankIndexForXp(prof.xp),
      status: guide ? 'available' : pick(['available', 'available', 'busy'] as Status[]),
      jobTitle: guide ? 'Arena guide' : prof.job?.title ?? null,
      companyId: prof.job?.companyId ?? null,
      x: spot.x,
      y: spot.y,
      dir: Math.PI / 2,
      moving: false,
      room: 'arena',
      online: true,
      isBot: true,
    });
    if (!guide) brains.set(seed.id, { path: [], idleUntil: now() + Math.random() * 4000, lastWave: {} });
  }
  save();
}

/** A free tile a few steps from the spawn point, so newcomers meet the guide straight away. */
function guideSpot() {
  for (const [dx, dy] of [[3, 0], [3, 1], [-3, 0], [0, 3], [2, 2], [-2, 2]]) {
    const x = ARENA.spawn.x + dx, y = ARENA.spawn.y + dy;
    if (!isSolid(ARENA_GRID, x, y)) return { x: x + 0.5, y: y + 0.5 };
  }
  return { x: ARENA.spawn.x + 0.5, y: ARENA.spawn.y + 0.5 };
}

const BOT_SPEED = 3; // tiles per second
const TICK_MS = 100;

function tickBots() {
  const t = now();
  for (const [id, brain] of brains) {
    const bot = players.get(id);
    if (!bot) continue;
    if (!brain.path.length) {
      if (bot.moving) {
        bot.moving = false;
        io.emit('player:move', { id, x: bot.x, y: bot.y, dir: bot.dir, moving: false });
      }
      // employed bots sit at their desk between walks, so desks read as taken
      const prof = db.profiles[id];
      const desk = prof?.job ? seatPoint('job', prof.job) : undefined;
      const seated = !!desk && Math.hypot(bot.x - desk.x, bot.y - desk.y) <= SEAT_RADIUS;
      if (seated !== !!bot.seated) {
        bot.seated = seated;
        bot.status = seated ? 'busy' : 'available';
        broadcastPlayer(bot);
      }
      if (t > brain.idleUntil) {
        // bots mostly hang around their own desk, the plaza and the café
        const favourite = [prof?.job?.companyId ?? 'jobboard', prof?.job?.companyId ?? 'cowork', 'jobboard', 'cafe', 'garden', 'cowork', 'interview'];
        const place = pick(favourite);
        const goal = desk && place === prof?.job?.companyId ? desk : randomOpenTileIn(ARENA, ARENA_GRID, [place]);
        brain.path = findPath(ARENA_GRID, bot.x, bot.y, goal.x, goal.y) ?? [];
        brain.idleUntil = t + (goal === desk ? 20_000 + Math.random() * 25_000 : 4000 + Math.random() * 9000);
      }
    } else {
      const next = brain.path[0];
      const dx = next.x - bot.x;
      const dy = next.y - bot.y;
      const dist = Math.hypot(dx, dy);
      const step = (BOT_SPEED * TICK_MS) / 1000;
      if (dist <= step) {
        bot.x = next.x;
        bot.y = next.y;
        brain.path.shift();
      } else {
        bot.x += (dx / dist) * step;
        bot.y += (dy / dist) * step;
      }
      bot.dir = Math.atan2(dy, dx);
      bot.moving = true;
      if (bot.seated) {
        bot.seated = false;
        bot.status = 'available';
        broadcastPlayer(bot);
      }
      io.emit('player:move', { id, x: bot.x, y: bot.y, dir: bot.dir, moving: true });
    }
    // friendly wave at nearby humans
    for (const other of players.values()) {
      if (other.isBot || other.room !== 'arena') continue;
      if (Math.hypot(other.x - bot.x, other.y - bot.y) < 2.2 && t - (brain.lastWave[other.id] ?? 0) > 90_000) {
        brain.lastWave[other.id] = t;
        bot.emote = { kind: 'wave', at: t };
        broadcastPlayer(bot);
      }
    }
  }
}

function botRespond(req: InteractionRequest) {
  setTimeout(() => {
    if (req.kind === 'talk') {
      if (!talkRequests.has(req.id)) return;
      resolveRequest(req, true);
    } else {
      if (!db.friendRequests.some((r) => r.id === req.id)) return;
      resolveRequest(req, true);
    }
  }, 1200 + Math.random() * 1500);
}

// ---------------- interaction requests ----------------

function resolveRequest(req: InteractionRequest, accept: boolean) {
  talkRequests.delete(req.id);
  db.friendRequests = db.friendRequests.filter((r) => r.id !== req.id);
  const from = db.profiles[req.from];
  const to = db.profiles[req.to];
  if (!from || !to) return;
  const payload = { id: req.id, accepted: accept, kind: req.kind, from: req.from, to: req.to };
  emitTo(req.from, 'interact:resolved', payload);
  emitTo(req.to, 'interact:resolved', payload);
  if (!accept) {
    toast(req.from, 'info', `${to.name} can't ${req.kind === 'talk' ? 'talk' : 'connect'} right now`);
    save();
    return;
  }
  const c = ensureDm(req.from, req.to);
  if (req.kind === 'friend') {
    if (!from.friends.includes(to.id)) from.friends.push(to.id);
    if (!to.friends.includes(from.id)) to.friends.push(from.id);
    completeQuest(from.id, 'addFriend');
    completeQuest(to.id, 'addFriend');
    postMessage(c.id, req.to, `${from.name} and ${to.name} are now friends`, true);
    pushProfile(from.id);
    pushProfile(to.id);
  } else {
    postMessage(c.id, req.to, `${to.name} accepted ${from.name}'s request to talk`, true);
  }
  emitTo(req.from, 'open:chat', { convoId: c.id });
  emitTo(req.to, 'open:chat', { convoId: c.id });
  save();
}

// ---------------- autopilot ----------------

/** Keeps the avatar seated at its desk while the owner is offline, so Autopilot can keep working. */
function startAutoGhost(prof: Profile) {
  if (!prof.autoMode || prof.isBot) return;
  const kind = prof.job ? 'job' : prof.gig ? 'gig' : null;
  if (!kind) return;
  ensureSeat(prof, kind);
  const e = employmentFor(prof, kind)!;
  const spot = seatPoint(kind, e) ?? randomOpenTileIn(ARENA, ARENA_GRID, [workZoneId(kind, e.companyId)]);
  const prev = players.get(prof.id);
  players.set(prof.id, {
    ...(prev ?? publicFromProfile(prof)),
    name: prof.name,
    avatar: prof.avatar,
    rank: rankIndexForXp(prof.xp),
    jobTitle: prof.job?.title ?? null,
    companyId: prof.job?.companyId ?? null,
    x: spot.x,
    y: spot.y,
    dir: Math.PI / 4,
    moving: false,
    room: 'arena',
    online: true,
    status: 'busy',
    auto: true,
    seated: true,
  });
  prof.autoReport ??= { since: now(), shifts: 0, coins: 0, xp: 0 };
  broadcastPlayer(players.get(prof.id)!);
  save();
}

/** Autopilot starts the next task whenever its player is seated with work left for the day. */
function tickAutopilot() {
  for (const prof of Object.values(db.profiles)) {
    if (!prof.autoMode || prof.isBot) continue;
    const live = players.get(prof.id);
    if (!live) continue;
    const active = shifts.get(prof.id);
    if (active && !active.done) continue;
    const kind = prof.job && tasksLeft(prof.job, 'job') > 0 ? 'job' : prof.gig ? 'gig' : null;
    if (!kind) continue;
    if (prof.energy < TASK_ENERGY_COST) {
      // offline avatars rest at their desk; online ones are walked to the café by the client
      if (live.auto) prof.energy = Math.min(ENERGY_MAX, prof.energy + 1);
      continue;
    }
    if (!isSeated(prof.id, kind, employmentFor(prof, kind)!)) continue;
    const s = startTask(prof, kind, true);
    if (typeof s !== 'string' && !live.auto) {
      emitTo(prof.id, 'shift', s);
      toast(prof.id, 'info', `Autopilot started task ${s.taskNo}/${s.tasksPerDay}.`);
    }
  }
}

// ---------------- ticks: work progress, seats, energy ----------------

const WORK_TICK_MS = 250;
let lastWorkTick = now();
setInterval(() => {
  const t = now();
  const dt = (t - lastWorkTick) / 1000;
  lastWorkTick = t;
  // who is sitting at their desk
  for (const live of players.values()) {
    if (live.isBot) continue;
    const prof = db.profiles[live.id];
    const seated = !!prof && (['job', 'gig'] as const).some((kind) => {
      const e = employmentFor(prof, kind);
      return !!e && isSeated(live.id, kind, e);
    });
    if (seated !== !!live.seated) {
      live.seated = seated;
      broadcastPlayer(live);
      if (seated) emitTo(live.id, 'seated', { seated });
    }
  }
  for (const [userId, s] of shifts) {
    if (s.done) continue;
    const prof = db.profiles[userId];
    const e = prof && employmentFor(prof, s.kind);
    const live = players.get(userId);
    const seated = !!e && isSeated(userId, s.kind, e);
    const onBreak = live?.status === 'break';
    s.working = seated && !onBreak;
    s.pausedFor = s.working ? undefined : seated ? 'break' : 'desk';
    if (s.working) s.progress = Math.min(s.workNeeded, s.progress + s.speed * dt);
    if (!e || s.progress >= s.workNeeded) finishTask(userId, false);
    else if (t >= s.endsAt) finishTask(userId, true);
    else if (!live?.auto) emitTo(userId, 'shift', s);
  }
}, WORK_TICK_MS);

setInterval(() => {
  const t = now();
  for (const p of players.values()) {
    if (p.isBot || p.auto || p.room !== 'arena') continue;
    const prof = db.profiles[p.id];
    if (!prof) continue;
    const zn = zoneAt(ARENA, Math.floor(p.x), Math.floor(p.y));
    const regen = zn?.kind === 'cafe' ? 5 : zn?.kind === 'garden' ? 3 : 0;
    if (regen) {
      // resting pauses any task in progress (you aren't at your desk)
      if (p.status !== 'break') {
        p.status = 'break';
        broadcastPlayer(p);
      }
      if (prof.energy < ENERGY_MAX) {
        prof.energy = Math.min(ENERGY_MAX, prof.energy + regen);
        pushProfile(p.id);
        completeQuest(p.id, 'takeBreak');
      }
    } else if (p.status === 'break') {
      const active = shifts.get(p.id);
      p.status = active && !active.done ? 'busy' : 'available';
      broadcastPlayer(p);
    }
    if (zn?.kind === 'jobboard') completeQuest(p.id, 'visitJobBoard');
  }
  for (const r of [...talkRequests.values()]) if (t - r.at > 60_000) resolveRequest(r, false);
  tickAutopilot();
}, 1000);

setInterval(tickBots, TICK_MS);

// ---------------- connection handling ----------------

type Ack<T = unknown> = (res: T) => void;
const okAck = (ack: unknown) => (typeof ack === 'function' ? (ack as Ack) : () => {});

io.on('connection', (socket: Socket) => {
  let userId: string | null = null;

  socket.on('hello', (msg: { userId: string; name?: string }, ackRaw) => {
    const ack = okAck(ackRaw);
    if (!msg?.userId || typeof msg.userId !== 'string' || msg.userId.startsWith('bot-')) return ack({ error: 'bad id' });
    userId = msg.userId;
    let prof = db.profiles[userId];
    if (!prof) {
      prof = newProfile(userId, (msg.name || 'New Fellow').slice(0, 24));
      db.profiles[userId] = prof;
      save();
    }
    assignProgrammeTeam(prof);
    if (!socketsByUser.has(userId)) socketsByUser.set(userId, new Set());
    socketsByUser.get(userId)!.add(socket.id);

    const existing = players.get(userId);
    let autoReport = null;
    if (existing?.auto) {
      // back from Autopilot: the avatar wakes up at the desk it was working at
      existing.auto = false;
      const active = shifts.get(userId);
      existing.status = active && !active.done ? 'busy' : 'available';
      if (prof.autoReport && prof.autoReport.shifts > 0) autoReport = prof.autoReport;
      prof.autoReport = null;
      save();
    } else if (existing && prof.autoReport) {
      prof.autoReport = null;
    }
    const live: PublicPlayer = existing ?? {
      id: userId,
      name: prof.name,
      avatar: prof.avatar,
      rank: rankIndexForXp(prof.xp),
      status: 'available',
      jobTitle: prof.job?.title ?? null,
      companyId: prof.job?.companyId ?? null,
      x: ARENA.spawn.x + Math.random() * 2,
      y: ARENA.spawn.y,
      dir: Math.PI / 2,
      moving: false,
      room: '',
      online: true,
    };
    live.online = true;
    players.set(userId, live);
    broadcastPlayer(live);

    const convos = Object.values(db.convos).filter((c) => c.members.includes(userId!));
    const messages: Record<string, ChatMessage[]> = {};
    for (const c of convos) messages[c.id] = (db.messages[c.id] ?? []).slice(-80);
    const people = Object.values(db.profiles).map(publicFromProfile);
    const requests = [
      ...db.friendRequests.filter((r) => r.to === userId || r.from === userId),
      ...[...talkRequests.values()].filter((r) => r.to === userId || r.from === userId),
    ];
    ack({
      profile: prof,
      people,
      convos,
      messages,
      requests,
      team: teamPayload(prof.teamId),
      shift: shifts.get(userId) ?? null,
      autoReport,
      dayMs: DAY_MS,
    });
  });

  const requireUser = (ack: Ack) => {
    if (!userId || !db.profiles[userId]) {
      ack({ error: 'Not signed in' });
      return null;
    }
    return db.profiles[userId];
  };

  socket.on('profile:update', (msg: { name?: string; avatar?: AvatarLook }, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    if (msg.name) p.name = String(msg.name).trim().slice(0, 24) || p.name;
    if (msg.avatar) p.avatar = normalizeLook(msg.avatar);
    pushProfile(p.id);
    syncPublic(p.id);
    save();
    ack({ ok: true });
  });

  socket.on('tutorial:done', () => {
    if (!userId || !db.profiles[userId]) return;
    db.profiles[userId].tutorialDone = true;
    pushProfile(userId);
    save();
  });

  socket.on('room:join', (msg: { room: string }, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    const live = players.get(p.id)!;
    let room = msg.room;
    if (room.startsWith('team:')) {
      if (!p.teamId || room !== 'team:' + p.teamId) return ack({ error: 'Join a team first' });
    } else if (room !== 'arena' && room !== '') return ack({ error: 'Unknown room' });
    if (live.room !== room) {
      const { def } = mapFor(room);
      live.x = def.spawn.x + Math.random() * 2;
      live.y = def.spawn.y + 0.5;
      live.room = room;
      broadcastPlayer(live);
    }
    ack({ ok: true, x: live.x, y: live.y });
  });

  socket.on('move', (msg: { x: number; y: number; dir: number; moving: boolean }) => {
    if (!userId) return;
    const live = players.get(userId);
    if (!live || typeof msg?.x !== 'number' || typeof msg?.y !== 'number') return;
    const { grid } = mapFor(live.room);
    if (isSolid(grid, msg.x, msg.y)) return;
    if (!Number.isFinite(msg.x) || !Number.isFinite(msg.y) || live.room === 'arena' && !canEnterArenaTile(db.profiles[userId], msg.x, msg.y)) {
      emitTo(userId, 'position:correct', { x: live.x, y: live.y, room: live.room }); return;
    }
    live.x = msg.x;
    live.y = msg.y;
    live.dir = msg.dir;
    live.moving = !!msg.moving;
    socket.broadcast.emit('player:move', { id: userId, x: live.x, y: live.y, dir: live.dir, moving: live.moving });
  });

  socket.on('status', (msg: { status: Status }) => {
    if (!userId) return;
    const live = players.get(userId);
    if (!live || !['available', 'busy', 'break', 'away'].includes(msg?.status)) return;
    const prof = db.profiles[userId];
    if (prof && msg.status === 'away' && live.status !== 'away') prof.autoLast = now();
    live.status = msg.status;
    broadcastPlayer(live);
  });

  socket.on('auto:set', (msg: { on: boolean }, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    p.autoMode = !!msg?.on;
    if (p.autoMode) completeQuest(p.id, 'autoMode');
    pushProfile(p.id);
    save();
    ack({ ok: true, autoMode: p.autoMode });
  });
  socket.on('emote', (msg: { kind: string }) => {
    if (!userId) return;
    const live = players.get(userId);
    if (!live) return;
    live.emote = { kind: String(msg?.kind ?? 'wave').slice(0, 16), at: now() };
    broadcastPlayer(live);
    // waving at someone close counts as saying hi
    for (const other of players.values()) {
      if (other.id !== userId && other.room === live.room && Math.hypot(other.x - live.x, other.y - live.y) < 3) {
        completeQuest(userId, 'sayHi');
        break;
      }
    }
  });

  socket.on('interact:request', (msg: { to: string; kind: 'talk' | 'friend' }, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    const target = db.profiles[msg?.to];
    if (!target || target.id === p.id) return ack({ error: 'Nobody there' });
    if (msg.kind === 'friend' && p.friends.includes(target.id)) return ack({ error: 'Already friends' });
    if (msg.kind !== 'friend' && players.get(target.id)?.auto)
      return ack({ error: `${target.name.split(' ')[0]} is away on Auto mode. Add them as a friend and message them later.` });
    const dup = [...talkRequests.values(), ...db.friendRequests].find((r) => r.from === p.id && r.to === target.id && r.kind === msg.kind);
    if (dup) return ack({ error: 'Request already sent' });
    const req: InteractionRequest = { id: uid('r'), from: p.id, to: target.id, kind: msg.kind === 'friend' ? 'friend' : 'talk', at: now() };
    if (req.kind === 'talk') talkRequests.set(req.id, req);
    else db.friendRequests.push(req);
    emitTo(target.id, 'interact:incoming', req);
    emitTo(p.id, 'interact:incoming', req);
    completeQuest(p.id, 'sayHi');
    if (target.isBot) botRespond(req);
    save();
    ack({ ok: true, request: req });
  });

  socket.on('interact:respond', (msg: { id: string; accept: boolean }, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    const req = talkRequests.get(msg?.id) ?? db.friendRequests.find((r) => r.id === msg?.id);
    if (!req || req.to !== p.id) return ack({ error: 'Request expired' });
    resolveRequest(req, !!msg.accept);
    ack({ ok: true });
  });

  socket.on('chat:send', (msg: { convoId: string; text: string }, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    const c = db.convos[msg?.convoId];
    const text = String(msg?.text ?? '').trim();
    if (!c || !c.members.includes(p.id)) return ack({ error: 'No such chat' });
    if (!text) return ack({ error: 'Empty message' });
    postMessage(c.id, p.id, text);
    completeQuest(p.id, 'sendMessage');
    ack({ ok: true });
  });

  socket.on('chat:typing', (msg: { convoId: string }) => {
    if (!userId) return;
    const c = db.convos[msg?.convoId];
    if (!c || !c.members.includes(userId)) return;
    for (const m of c.members) if (m !== userId) emitTo(m, 'chat:typing', { convoId: c.id, from: userId });
  });

  socket.on('chat:openDm', (msg: { with: string }, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    if (!p.friends.includes(msg?.with) && !db.convos[dmId(p.id, msg?.with)]) return ack({ error: 'Add them as a friend or ask to talk first' });
    const c = ensureDm(p.id, msg.with);
    ack({ ok: true, convoId: c.id });
  });

  // ----- jobs -----

  socket.on('job:apply', (msg: { jobId: string }, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    const job = JOBS.find((j) => j.id === msg?.jobId);
    if (!job) return ack({ error: 'Job not found' });
    if (shifts.get(p.id) && !shifts.get(p.id)!.done) return ack({ error: 'Finish your current task first.' });
    const requirements = jobRequirements(p, job);
    if (requirements.missingTools.length) return ack({ error: `Missing in-game tools: ${requirements.missingTools.join(', ')}. Unlock them in Team Upskill Space.` });
    if (rankIndexForXp(p.xp) < job.minRank) return ack({ error: `Requires rank ${RANKS[job.minRank].name}. Upskill with your team to rank up.` });
    if (requirements.lowReputation) return ack({ error: `Your reputation is ${p.reputation}. Employers hire from ${REPUTATION.hireMin}: deliver gigs on time or pass a peer review to rebuild it.` });
    if (p.job?.jobId === job.id) return ack({ error: 'You already work here' });
    const company = COMPANIES.find((c) => c.id === job.companyId)!;
    if (freeSeat(job.companyId, p.id) < 0) return ack({ error: `${company.name} has no free desk, so it isn't hiring right now. Try another company, or take a gig at the Co-work Café.` });
    const zn = zoneOf(p.id);
    const okZone = zn && (['jobboard', 'interview', 'cowork'].includes(zn.kind) || zn.companyId === job.companyId);
    if (!okZone) return ack({ error: 'Go to the Job Board Plaza, Interview Lounge or the company reception to apply' });
    const questions: Question[] = [...shuffle([...INTERVIEW_QUESTIONS]).slice(0, 2), pick(TASKS[job.category])];
    const iv: InterviewState = { id: uid('iv'), jobId: job.id, questions, endsAt: now() + 90_000 };
    interviews.set(p.id, iv);
    ack({ ok: true, interview: { ...iv, questions: iv.questions.map((q) => ({ q: q.q, options: q.options, answer: -1 })) } });
  });

  socket.on('gig:accept', (message: { jobId: string }, callback) => {
    const ack = okAck(callback), profile = requireUser(ack);
    if (!profile) return;
    const job = JOBS.find(job => job.id === message?.jobId);
    if (!job || !jobRequirements(profile, job).eligible) return ack({ error: 'Meet the rank and tool requirements before accepting this gig.' });
    if (profile.gig || shifts.get(profile.id) && !shifts.get(profile.id)!.done) return ack({ error: 'Finish your current gig or task first.' });
    if (!zoneOf(profile.id) || !['jobboard', 'company', 'cowork', 'interview'].includes(zoneOf(profile.id)!.kind)) return ack({ error: 'Visit the Job Board Plaza, a reception or the Co-work Café first.' });
    const seat = freeSeat('cowork', profile.id);
    if (seat < 0) return ack({ error: 'Every Co-work Café desk is taken. Try again in a few minutes.' });
    profile.gig = { jobId: job.id, companyId: job.companyId, title: job.title, since: now(), seat };
    pushProfile(profile.id); save(); ack({ ok: true, seat });
  });

  socket.on('interview:submit', (msg: { id: string; answers: number[] }, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    const iv = interviews.get(p.id);
    if (!iv || iv.id !== msg?.id) return ack({ error: 'Interview expired' });
    interviews.delete(p.id);
    const job = JOBS.find((j) => j.id === iv.jobId)!;
    const correct = iv.questions.reduce((a, q, i) => a + (msg.answers?.[i] === q.answer ? 1 : 0), 0);
    const late = now() > iv.endsAt;
    const seat = freeSeat(job.companyId, p.id);
    const passed = !late && correct >= 2 && seat >= 0;
    if (passed) {
      p.job = { jobId: job.id, companyId: job.companyId, title: job.title, since: now(), seat, day: dayKey(), tasksDone: 0 };
      const company = COMPANIES.find((c) => c.id === job.companyId)!;
      toast(p.id, 'info', `You're hired as ${job.title} at ${company.name}! Desk ${seat + 1} is yours.`);
      award(p.id, 0, 25, 'interview passed');
      completeQuest(p.id, 'getHired');
    } else {
      award(p.id, 0, 5, 'interview practice');
    }
    ack({ ok: true, passed, correct, total: iv.questions.length, late, full: seat < 0, answers: iv.questions.map((q) => q.answer) });
  });

  socket.on('job:quit', (_msg, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    const active = shifts.get(p.id);
    if (active && !active.done && active.kind === 'job') finishTask(p.id, true);
    p.job = null;
    pushProfile(p.id);
    syncPublic(p.id);
    save();
    keepInAccessibleSpace(p);
    ack({ ok: true });
  });

  socket.on('shift:start', (message: { kind?: 'job' | 'gig' } | undefined, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    const s = startTask(p, message?.kind === 'gig' ? 'gig' : 'job');
    if (typeof s === 'string') return ack({ error: s });
    ack({ ok: true, shift: s });
  });

  // ----- teams & upskill -----

  registerCommunityProjects(socket, { db, requireUser, assignProgrammeTeam, prepareProject, pushTeam, settleSubmission, award, save, uid, teamPayload });

  socket.on('quest:chest', (_msg, ackRaw) => {
    const ack = okAck(ackRaw);
    const p = requireUser(ack);
    if (!p) return;
    if (p.questChestClaimed) return ack({ error: 'Already claimed' });
    if (!QUESTS.every((q) => p.quests[q.id])) return ack({ error: 'Finish all quests first' });
    p.questChestClaimed = true;
    award(p.id, QUEST_CHEST_COINS, 50, 'reward chest');
    ack({ ok: true });
  });

  socket.on('disconnect', () => {
    if (!userId) return;
    const set = socketsByUser.get(userId);
    set?.delete(socket.id);
    if (set && set.size === 0) {
      socketsByUser.delete(userId);
      const prof = db.profiles[userId];
      if (prof?.autoMode && (prof.job || prof.gig)) {
        // Autopilot keeps working; a task in progress carries on at the desk
        startAutoGhost(prof);
        return;
      }
      const live = players.get(userId);
      players.delete(userId);
      if (live) io.emit('player:update', { ...live, online: false, room: '', status: 'away' });
    }
  });
});

initBots();
// avatars that were on Autopilot when the server stopped go back to their desks
for (const prof of Object.values(db.profiles)) if (prof.autoMode && (prof.job || prof.gig) && !prof.isBot) startAutoGhost(prof);
if (!process.env.VERCEL) http.listen(PORT, () => console.log(`Career Compass realtime server on http://localhost:${PORT} · ${aiStatus()}`));
export default http;

