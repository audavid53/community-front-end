import fs from 'node:fs';
import path from 'node:path';
import type { Profile, Team } from '../shared/types.js';

export interface AdminCohort { id: string; name: string; members: string[]; interest?: string; ageBand?: string }
export const assignmentFile = process.env.TEAM_ASSIGNMENTS_FILE ?? path.resolve('data/team-assignments.json');

export function programmeAssignment(profile: Profile, teams: Team[]): { id: string; name: string; source: 'admin' | 'demo-rule' } | null {
  let cohorts: AdminCohort[] = [];
  try { cohorts = JSON.parse(fs.readFileSync(assignmentFile, 'utf8')).cohorts ?? []; } catch { /* no admin assignment yet */ }
  const assigned = cohorts.find(cohort => Array.isArray(cohort.members) && cohort.members.length <= 5 && cohort.members.includes(profile.id));
  if (assigned) return { id: assigned.id, name: assigned.name, source: 'admin' };
  if (profile.teamId && teams.some(team => team.id === profile.teamId)) return null;
  // A visible local-demo rule lets the prototype be explored without impersonating a production admin.
  if ((process.env.NODE_ENV === 'production' && process.env.DEMO_COHORTS !== '1' && !process.env.VERCEL) || process.env.DEMO_COHORTS === '0') return null;
  const key = [profile.interest ?? 'career-exploration', profile.ageBand ?? 'unspecified'].join('-').replace(/[^a-z0-9-]/gi, '').slice(0, 70);
  const existing = teams.find(team => team.id.startsWith(`demo-${key}-`) && team.members.length < 5);
  if (existing) return { id: existing.id, name: existing.name, source: 'demo-rule' };
  const batch = teams.filter(team => team.id.startsWith(`demo-${key}-`)).length + 1;
  return { id: `demo-${key}-${batch}`, name: `Career Builders ${String(batch).padStart(2, '0')}`, source: 'demo-rule' };
}

