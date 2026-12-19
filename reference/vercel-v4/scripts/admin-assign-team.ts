// Trusted local admin operation. No public admin endpoint or learner-controlled assignment.
// npx tsx scripts/admin-assign-team.ts team-id "Team name" user-id-1,user-id-2,...
import fs from 'node:fs';
import path from 'node:path';
import { assignmentFile, type AdminCohort } from '../server/cohorts';
const [id, name, membersArg] = process.argv.slice(2);
const members = [...new Set((membersArg ?? '').split(',').map(value => value.trim()).filter(Boolean))];
if (!id || !name || !members.length || members.length > 5) throw new Error('Supply team ID, name and 1–5 comma-separated profile IDs.');
let cohorts: AdminCohort[] = [];
try { cohorts = JSON.parse(fs.readFileSync(assignmentFile, 'utf8')).cohorts ?? []; } catch { /* first assignment */ }
cohorts = cohorts.filter(cohort => cohort.id !== id).map(cohort => ({ ...cohort, members: cohort.members.filter(member => !members.includes(member)) }));
cohorts.push({ id, name, members });
fs.mkdirSync(path.dirname(assignmentFile), { recursive: true });
fs.writeFileSync(assignmentFile, JSON.stringify({ cohorts }, null, 2));
console.log(`Assigned ${members.length} members to ${name}. Learners reconnect or choose Check assignment.`);
