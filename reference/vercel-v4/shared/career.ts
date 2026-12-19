import { JOBS, RANKS, REPUTATION, rankIndexForXp, workSpeed, expectedDelivery, type Job } from './game.js';
import type { Employment, Profile } from './types.js';
import { ARENA, buildGrid, workSeats, type MapDef, type Zone } from './map.js';

export const TOOLS = [
  { id: 'notebook', name: 'Notebook', icon: 'menu_book', unlock: 'Starter tool' },
  { id: 'phone', name: 'Phone', icon: 'smartphone', unlock: 'Starter tool' },
  { id: 'laptop', name: 'Laptop', icon: 'laptop_mac', unlock: 'Complete Coding or Data level 1' },
  { id: 'camera', name: 'Camera', icon: 'photo_camera', unlock: 'Complete Product thinking level 1' },
  { id: 'headset', name: 'Headset', icon: 'headset_mic', unlock: 'Complete Communication level 1' },
] as const;

export function earnedTools(profile: Pick<Profile, 'skills' | 'tools'>) {
  const tools = new Set(['notebook', 'phone', ...(profile.tools ?? [])]);
  if ((profile.skills.coding ?? 0) >= 1 || (profile.skills.data ?? 0) >= 1) tools.add('laptop');
  if ((profile.skills.product ?? 0) >= 1) tools.add('camera');
  if ((profile.skills.communication ?? 0) >= 1) tools.add('headset');
  return [...tools];
}

export function requiredTools(job: Job): string[] {
  if (job.id === 'an-web') return ['laptop', 'camera'];
  if (['engineering', 'data', 'payments'].includes(job.category) && job.minRank > 0) return ['laptop'];
  return [job.category === 'sales' ? 'phone' : 'notebook'];
}

export function readiness(profile: Pick<Profile, 'skills'>, job: Job) {
  const skill = job.skills.reduce((sum, id) => sum + Math.min(3, profile.skills[id] ?? 0) / 3, 0) / Math.max(1, job.skills.length);
  return Math.round(100 * (0.65 + 0.35 * skill));
}

export function jobRequirements(profile: Profile, job: Job) {
  const missingTools = requiredTools(job).filter(tool => !earnedTools(profile).includes(tool));
  const rankLocked = rankIndexForXp(profile.xp) < job.minRank;
  const speed = workSpeed(profile.skills, job);
  return { missingTools, rankLocked, eligible: !rankLocked && !missingTools.length, readiness: readiness(profile, job), rankName: RANKS[job.minRank].name, speed, delivery: expectedDelivery(job, speed), lowReputation: (profile.reputation ?? REPUTATION.start) < REPUTATION.hireMin };
}

/** Where a job's or gig's desk is: the company HQ, or the shared Co-work Café for gigs. */
export const workZoneId = (kind: 'job' | 'gig', companyId: string) => (kind === 'gig' ? 'cowork' : companyId);

export function inReception(zone: Zone, x: number, y: number) {
  return zone.door?.side === 'n' ? y < zone.y + 3 : y >= zone.y + zone.h - 3;
}

// Gigs are done at the Co-work Café, so only a career role opens a company's work area.
type CompanyAccess = { job?: { companyId: string } | null; gig?: { companyId: string } | null };
export function canAccessCompany(profile: CompanyAccess, zone: Zone) {
  return profile.job?.companyId === zone.companyId;
}

export function canEnterArenaTile(profile: CompanyAccess, x: number, y: number) {
  return ARENA.zones.every(zone => zone.kind !== 'company' || x < zone.x || y < zone.y || x >= zone.x + zone.w || y >= zone.y + zone.h || canAccessCompany(profile, zone) || inReception(zone, x, y));
}

export function careerGrid(def: MapDef, profile: CompanyAccess | null) {
  const grid = buildGrid(def);
  if (def.id !== 'arena' || !profile) return grid;
  for (const zone of def.zones.filter(zone => zone.kind === 'company' && !canAccessCompany(profile, zone))) {
    for (let y = zone.y + 1; y < zone.y + zone.h - 1; y++) for (let x = zone.x + 1; x < zone.x + zone.w - 1; x++) if (!inReception(zone, x + 0.5, y + 0.5)) grid.solid[y * grid.w + x] = 1;
  }
  return grid;
}

export function receptionPoint(zone: Zone) {
  return { x: zone.x + (zone.door?.at ?? 7) + 1.5, y: zone.door?.side === 'n' ? zone.y + 1.5 : zone.y + zone.h - 1.5 };
}

/** Your desk for a job or gig, as a walkable tile centre. */
export function deskFor(profile: Pick<Profile, 'job' | 'gig'>, kind: 'job' | 'gig') {
  const e = kind === 'gig' ? profile.gig : profile.job;
  if (!e || e.seat === undefined) return undefined;
  return workSeats(ARENA, workZoneId(kind, e.companyId))[e.seat];
}

/** Tasks still to do today; the server sends its game-day length with the greeting. */
export function tasksLeftToday(e: Employment | null | undefined, kind: 'job' | 'gig', dayMs: number, t = Date.now()) {
  const job = e && JOBS.find(j => j.id === e.jobId);
  if (!e || !job) return 0;
  if (kind === 'gig') return 1;
  return e.day === Math.floor(t / dayMs) ? Math.max(0, job.tasksPerDay - (e.tasksDone ?? 0)) : job.tasksPerDay;
}

export const careerJob = (id: string) => JOBS.find(job => job.id === id);

