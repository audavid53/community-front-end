import type { Socket } from 'socket.io';
import { SKILLS } from '../shared/game.js';
import type { Profile, Review, Submission, Team } from '../shared/types.js';
import { assessPeerReview, assessSubmission } from './ai.js';

type Ack = (value: any) => void;
interface ProjectContext {
  db: { profiles: Record<string, Profile>; teams: Record<string, Team>; submissions: Record<string, Submission> };
  requireUser: (ack: Ack) => Profile | null;
  assignProgrammeTeam: (profile: Profile) => void;
  prepareProject: (team: Team) => Promise<void>;
  pushTeam: (id: string) => void;
  settleSubmission: (submission: Submission) => void;
  award: (id: string, coins: number, xp: number, reason: string) => void;
  save: () => void;
  uid: (prefix?: string) => string;
  teamPayload: (id: string | null) => unknown;
}
const ackFor = (value: unknown): Ack => typeof value === 'function' ? value as Ack : () => {};

export function registerCommunityProjects(socket: Socket, context: ProjectContext) {
  const { db, requireUser, pushTeam, save } = context;
  for (const event of ['team:create', 'team:join', 'team:invite', 'team:leave', 'upskill:submit', 'review:submit', 'ai:precheck']) {
    socket.on(event, (_message, callback) => ackFor(callback)({ error: 'Teams are programme-assigned. Use your team project and assessment session in Team Upskill Space.' }));
  }
  socket.on('team:refresh', (_message, callback) => {
    const ack = ackFor(callback), profile = requireUser(ack);
    if (!profile) return;
    context.assignProgrammeTeam(profile);
    ack({ ok: true, team: context.teamPayload(profile.teamId) });
  });
  socket.on('project:new', (_message, callback) => {
    const ack = ackFor(callback), profile = requireUser(ack);
    if (!profile) return;
    const team = profile.teamId ? db.teams[profile.teamId] : null;
    if (!team) return ack({ error: 'Your programme team has not been assigned yet.' });
    if (team.project && team.project.phase !== 'complete') return ack({ error: 'Finish this group project first.' });
    ack({ ok: true });
    void context.prepareProject(team);
  });
  socket.on('project:submit', (message: { text: string; evidence: string; journey: string }, callback) => {
    const ack = ackFor(callback), profile = requireUser(ack);
    if (!profile) return;
    const team = profile.teamId ? db.teams[profile.teamId] : null, project = team?.project;
    const task = project?.tasks.find(task => task.memberId === profile.id);
    if (!team || !project || !task || project.phase === 'complete') return ack({ error: 'No assigned project task.' });
    const previous = task.submissionId ? db.submissions[task.submissionId] : null;
    if (previous && previous.status !== 'changes') return ack({ error: 'Your work is already submitted for this round.' });
    const text = String(message.text ?? '').trim().slice(0, 3000), evidence = String(message.evidence ?? '').trim().slice(0, 1000), journey = String(message.journey ?? '').trim().slice(0, 1500);
    if (text.length < 40 || evidence.length < 10 || journey.length < 20) return ack({ error: 'Add your work (40+ characters), evidence (10+), and a short account of your process (20+).' });
    const skill = SKILLS.find(skill => skill.id === task.skillId)!;
    const level = Math.min(2, profile.skills[skill.id] ?? 0);
    const submission: Submission = { id: context.uid('sub'), projectId: project.id, teamId: team.id, userId: profile.id, skillId: skill.id, level, text, evidence, journey, at: Date.now(), reviews: [], status: 'pending' };
    db.submissions[submission.id] = submission;
    task.submissionId = submission.id;
    if (project.phase === 'review') project.phase = 'working';
    pushTeam(team.id); save(); ack({ ok: true });
    const rubricSkill = { ...skill, levels: [{ title: task.title, prompt: `${project.brief}\nIndividual task: ${task.brief}` }] };
    assessSubmission(rubricSkill, 0, `${text}\nEvidence: ${evidence}\nProcess: ${journey}`).then(assessment => {
      submission.ai = assessment;
      pushTeam(team.id); save();
    });
  });
  socket.on('project:beginAssessment', (_message, callback) => {
    const ack = ackFor(callback), profile = requireUser(ack);
    if (!profile) return;
    const team = profile.teamId ? db.teams[profile.teamId] : null, project = team?.project;
    if (!team || !project || project.phase !== 'working') return ack({ error: 'There is no project ready to open for assessment.' });
    if (team.members.length < 2) return ack({ error: 'At least two assigned teammates are needed for peer assessment.' });
    if (project.tasks.some(task => !task.submissionId || !db.submissions[task.submissionId]?.ai)) return ack({ error: 'Each member must submit their work, evidence and process, and finish the coach pre-assessment first.' });
    project.phase = 'review';
    pushTeam(team.id); save(); ack({ ok: true });
  });
  socket.on('project:review', (message: { submissionId: string; scores: number[]; comment: string }, callback) => {
    const ack = ackFor(callback), profile = requireUser(ack);
    if (!profile) return;
    const team = profile.teamId ? db.teams[profile.teamId] : null, project = team?.project;
    const submission = db.submissions[message.submissionId];
    if (!team || !project || project.phase !== 'review' || !submission || submission.teamId !== team.id || submission.projectId !== project.id) return ack({ error: 'This work is not in your active team assessment.' });
    if (submission.userId === profile.id) return ack({ error: 'Review a teammate, not your own work.' });
    if (submission.status !== 'pending' || submission.reviews.some(review => review.reviewerId === profile.id)) return ack({ error: 'This review has already been submitted or assessed.' });
    if (!Array.isArray(message.scores) || message.scores.length !== 3 || message.scores.some(score => !Number.isInteger(score) || score < 1 || score > 3)) return ack({ error: 'Score each of the three criteria from 1 to 3.' });
    const comment = String(message.comment ?? '').trim().slice(0, 900);
    if (comment.length < 30) return ack({ error: 'Give specific feedback and a suggested improvement (30+ characters).' });
    const review: Review = { reviewerId: profile.id, scores: message.scores as [number, number, number], comment, at: Date.now() };
    submission.reviews.push(review);
    pushTeam(team.id); save(); ack({ ok: true });
    assessPeerReview(submission, review.scores, comment).then(assessment => {
      review.assessment = assessment;
      context.award(profile.id, assessment.quality * 3, assessment.quality * 8, 'quality of peer feedback');
      context.settleSubmission(submission);
      pushTeam(team.id); save();
    });
  });
}

