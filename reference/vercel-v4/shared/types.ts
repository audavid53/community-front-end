// Data shapes exchanged between the realtime server and the web client.
import type { Question } from './game.js';

/** One of the generated character sprite sheets (public/assets/generated/characters). */
export interface AvatarLook {
  base: string;
}

// Generated bases; extended as scripts/art/characters.ts produces more.
export const CHARACTER_BASES = ['amara', 'tobi', 'chioma', 'emeka'] as const;

export function normalizeLook(look: Partial<AvatarLook> | undefined): AvatarLook {
  // older profiles stored { model, skin } for the 3D characters
  const base = look?.base && (CHARACTER_BASES as readonly string[]).includes(look.base) ? look.base : CHARACTER_BASES[0];
  return { base };
}

export type Status = 'available' | 'busy' | 'break' | 'away';

export interface Employment {
  jobId: string;
  companyId: string;
  title: string;
  since: number;
  performance?: number;
  /** Desk index in the workplace (see workSeats). Companies only hire while a desk is free. */
  seat?: number;
  /** Game day (see dayKey on the server) and tasks finished on it. */
  day?: number;
  tasksDone?: number;
}

export interface Profile {
  id: string;
  name: string;
  avatar: AvatarLook;
  coins: number;
  xp: number;
  energy: number;
  skills: Record<string, number>; // skill id -> levels completed (0-3)
  friends: string[];
  teamId: string | null;
  job: Employment | null;
  quests: Record<string, boolean>;
  questChestClaimed: boolean;
  tutorialDone: boolean;
  isBot?: boolean;
  shiftsDone: number;
  autoMode?: boolean;
  /** Autopilot: works through the day's tasks for you. Earnings made offline are summarised on return. */
  autoReport?: AutoReport | null;
  autoLast?: number;
  tools?: string[];
  interest?: string;
  ageBand?: string;
  gig?: Employment | null;
  reputation?: number;
  completedWork?: number;
}

export interface AutoReport {
  since: number;
  shifts: number;
  coins: number;
  xp: number;
}

/** What other players can see about you. */
export interface PublicPlayer {
  id: string;
  name: string;
  avatar: AvatarLook;
  rank: number;
  status: Status;
  jobTitle: string | null;
  companyId: string | null;
  x: number;
  y: number;
  dir: number; // radians of facing direction
  moving: boolean;
  room: string; // 'arena' | 'team:<id>' | ''
  online: boolean;
  isBot?: boolean;
  /** Offline but working on Autopilot at their desk. */
  auto?: boolean;
  /** Sitting at a work desk. */
  seated?: boolean;
  emote?: { kind: string; at: number };
}

/** One timed task. Work only progresses while seated at your desk and not on a break. */
export interface ShiftState {
  id: string;
  jobId: string;
  companyId: string;
  kind: 'job' | 'gig';
  /** Zone holding the desk: the company HQ for a job, the Co-work Café for a gig. */
  zoneId: string;
  taskNo: number;
  tasksPerDay: number;
  startedAt: number;
  endsAt: number; // deadline
  workNeeded: number; // seconds of work at x1
  progress: number; // x1-equivalent seconds done
  speed: number;
  working: boolean;
  pausedFor?: 'desk' | 'break';
  auto?: boolean;
  done: boolean;
  result?: { delivered: number; coins: number; xp: number; late: boolean; reputation: number; repDelta: number; fired?: boolean };
}

export interface InterviewState {
  id: string;
  jobId: string;
  questions: Question[];
  endsAt: number;
}

export interface Conversation {
  id: string;
  kind: 'dm' | 'team';
  members: string[];
  name?: string;
  lastAt: number;
}

export interface ChatMessage {
  id: string;
  convoId: string;
  from: string;
  text: string;
  at: number;
  system?: boolean;
}

export interface InteractionRequest {
  id: string;
  from: string;
  to: string;
  kind: 'talk' | 'friend';
  at: number;
}

export interface Team {
  id: string;
  name: string;
  code: string;
  members: string[];
  createdAt: number;
  xp: number;
  assignmentSource?: 'admin' | 'demo-rule';
  project?: TeamProject;
  projectRound?: number;
}

export interface ProjectTask {
  id: string;
  memberId: string;
  title: string;
  brief: string;
  skillId: string;
  submissionId?: string;
}

export interface TeamProject {
  id: string;
  round: number;
  title: string;
  brief: string;
  leaderId: string;
  dueAt: number;
  phase: 'working' | 'review' | 'complete';
  source: 'claude' | 'coach';
  tasks: ProjectTask[];
}

export interface Review {
  reviewerId: string;
  scores: [number, number, number];
  comment: string;
  at: number;
  assessment?: { quality: number; feedback: string; source: 'claude' | 'coach' };
}

/** The AI review assistant's read of a submission against the skill's rubric. */
export interface AiReview {
  scores: [number, number, number];
  notes: [string, string, string]; // one line per rubric criterion
  strengths: string;
  improve: string;
  source: 'claude' | 'coach'; // Claude when an API key is configured, otherwise the built-in coach
}

export interface Submission {
  id: string;
  teamId: string;
  userId: string;
  skillId: string;
  level: number; // 0-based level index
  text: string;
  at: number;
  reviews: Review[];
  status: 'pending' | 'approved' | 'changes';
  ai?: AiReview;
  projectId?: string;
  evidence?: string;
  journey?: string;
  reward?: { coins: number; xp: number; quality: number };
}

export interface Toast {
  id: string;
  kind: 'coins' | 'xp' | 'rank' | 'info' | 'warn' | 'quest';
  text: string;
}

