// Job listings, the hiring interview and the seated, timed work task.
import { useState } from 'react';
import { COMPANIES, ENERGY_MAX, JOBS, RANKS, REPUTATION, TASK_ENERGY_COST, expectedDelivery, type Job, type Question } from '../../shared/game';
import type { InterviewState } from '../../shared/types';
import { jobRequirements, requiredTools, tasksLeftToday, TOOLS } from '../../shared/career';
import { call } from '../lib/socket';
import { useStore } from '../lib/store';
import { Button, Chip, Coin, Icon, Modal, Progress, useInterval } from './ui';

const company = (id: string) => COMPANIES.find((c) => c.id === id)!;

/** 90 → "1:30", 300 → "5:00" */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.max(0, Math.floor(seconds % 60))).padStart(2, '0')}`;

export function JobRow({ job, onApply, gig = false }: { job: Job; onApply: (job: Job) => void; gig?: boolean }) {
  const me = useStore((s) => s.me);
  const requirements = me ? jobRequirements(me, job) : null;
  const locked = !requirements?.eligible || (!gig && requirements.lowReputation);
  const current = !gig && me?.job?.jobId === job.id;
  const c = company(job.companyId);
  const speed = requirements?.speed ?? 1;
  const delivery = Math.round(expectedDelivery(job, speed) * 100);
  return (
    <div className={'flex items-start gap-2.5 px-3 py-2.5 ' + (locked ? 'opacity-70' : '')}>
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[11px] font-extrabold text-white" style={{ background: c.color }}>
        {c.name.slice(0, 2).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-caption font-bold leading-4">{job.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[11px] text-text-tertiary">
          <span className="inline-flex items-center gap-0.5 font-bold text-ink">
            <Coin size={12} />
            {job.pay}/task
          </span>
          · {gig ? '1 task · Co-work Café' : `${job.tasksPerDay} tasks/day · ${c.name}`}
        </p>
        <p className="mt-0.5 text-[11px] text-text-secondary">
          {clock(job.workSeconds / speed)} work at x{speed.toFixed(2)} · {clock(job.deadlineSeconds)} deadline
        </p>
        <p className={'mt-0.5 text-[11px] font-bold ' + (delivery < 100 ? 'text-warning-ink' : 'text-success-ink')}>
          {delivery < 100
            ? `You'd deliver ~${delivery}% → ~${Math.round((job.pay * delivery) / 100)} coins, reputation −${Math.round((1 - delivery / 100) * REPUTATION.missPenalty)}`
            : 'You can deliver on time'}
        </p>
        <p className="mt-0.5 text-[11px] text-text-tertiary">Needs {requiredTools(job).map((id) => TOOLS.find((tool) => tool.id === id)?.name).join(' + ')}</p>
        {locked && (
          <p className="mt-0.5 text-[11px] text-warning-ink">
            {[
              requirements?.rankLocked ? `${RANKS[job.minRank].name} rank` : '',
              ...(requirements?.missingTools ?? []).map((id) => TOOLS.find((tool) => tool.id === id)?.name),
              !gig && requirements?.lowReputation ? `reputation ${REPUTATION.hireMin}+` : '',
            ]
              .filter(Boolean)
              .join(' · ')}{' '}
            needed
          </p>
        )}
      </div>
      {current ? (
        <Chip tone="success" icon="check_circle">
          Yours
        </Chip>
      ) : locked ? (
        <Chip tone="locked" icon="lock">
          Locked
        </Chip>
      ) : (
        <button onClick={() => onApply(job)} className="shrink-0 rounded-full border-[1.5px] border-primary px-3 py-1 text-[11px] font-bold text-primary hover:bg-primary-soft">
          {gig ? 'Take gig' : 'Apply'}
        </button>
      )}
    </div>
  );
}

/** The job board: career roles (hired via interview) and one-off gigs at the Co-work Café. */
export function JobBoard({ onApply, onGig }: { onApply: (job: Job) => void; onGig: (job: Job) => void }) {
  const [filter, setFilter] = useState<string>('all');
  const [mode, setMode] = useState<'job' | 'gig'>('job');
  const jobs = JOBS.filter((j) => filter === 'all' || j.companyId === filter).sort((a, b) => a.minRank - b.minRank);
  return (
    <div data-tour="job-board">
      <div className="flex gap-1 rounded-full bg-panel p-1" aria-label="Opportunity type">
        {(['job', 'gig'] as const).map((value) => (
          <button
            key={value}
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={'flex-1 rounded-full py-1.5 text-caption font-bold ' + (mode === value ? 'bg-white text-primary shadow-card' : 'text-text-secondary')}
          >
            {value === 'job' ? 'Career roles' : 'One-off gigs'}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-text-secondary">
        {mode === 'job'
          ? 'Apply at the Job Board Plaza or a reception. Companies only hire while they have a free desk.'
          : 'A gig is a single task at a Co-work Café desk. Juggling a gig and a job at low speed slows both.'}
      </p>
      <div className="scroll-thin mt-2 flex gap-1.5 overflow-x-auto pb-1">
        {[{ id: 'all', name: 'All' }, ...COMPANIES].map((c) => (
          <button
            key={c.id}
            onClick={() => setFilter(c.id)}
            className={'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ' + (filter === c.id ? 'border-primary bg-primary-soft text-primary' : 'border-line text-text-secondary')}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="mt-1 divide-y divide-line rounded-md border border-line">
        {jobs.map((j) => (
          <JobRow key={j.id} job={j} gig={mode === 'gig'} onApply={mode === 'gig' ? onGig : onApply} />
        ))}
      </div>
    </div>
  );
}

export function InterviewModal({
  interview,
  onClose,
}: {
  interview: InterviewState | null;
  onClose: () => void;
}) {
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [result, setResult] = useState<{ passed: boolean; correct: number; total: number; answers: number[]; late: boolean; full?: boolean } | null>(null);
  const [now, setNow] = useState(Date.now());
  useInterval(() => setNow(Date.now()), 500);
  if (!interview) return null;
  const job = JOBS.find((j) => j.id === interview.jobId)!;
  const c = company(job.companyId);
  const left = Math.max(0, Math.ceil((interview.endsAt - now) / 1000));
  const all = interview.questions.every((_, i) => answers[i] != null);

  const submit = async () => {
    const res = await call<{ passed: boolean; correct: number; total: number; answers: number[]; late: boolean; full?: boolean }>('interview:submit', { id: interview.id, answers });
    if (res.error) {
      useStore.getState().pushToast({ kind: 'warn', text: res.error });
      return close();
    }
    setResult(res);
  };
  const close = () => {
    setAnswers([]);
    setResult(null);
    onClose();
  };

  return (
    <Modal open onClose={close} width={640} label="Interview">
      <div className="rounded-t-xl bg-banner p-6 text-white">
        <div className="flex items-center justify-between">
          <p className="text-caption text-banner-sub">
            Interview · {c.name}
          </p>
          {!result && (
            <span className={'inline-flex items-center gap-1 rounded-full px-3 py-1 text-caption font-bold ' + (left < 20 ? 'bg-danger-soft text-danger' : 'bg-white/15 text-white')}>
              <Icon name="schedule" size={16} /> {left}s
            </span>
          )}
        </div>
        <h2 className="mt-1 text-h3">{job.title}</h2>
        <p className="mt-1 text-[14px] text-banner-sub">Get 2 of 3 right before the timer ends to be hired.</p>
      </div>
      <div className="flex flex-col gap-5 p-6">
        {interview.questions.map((q, qi) => (
          <QuestionBlock
            key={qi}
            index={qi}
            q={q}
            picked={answers[qi] ?? null}
            correct={result ? result.answers[qi] : null}
            onPick={(a) => !result && setAnswers((prev) => Object.assign([...prev], { [qi]: a }))}
          />
        ))}
        {result ? (
          <div className={'flex items-center justify-between gap-4 rounded-md p-4 ' + (result.passed ? 'bg-success-soft' : 'bg-warning-soft')}>
            <div>
              <p className={'text-title ' + (result.passed ? 'text-success-ink' : 'text-warning-ink')}>
                {result.passed ? `You're hired at ${c.name}!` : result.late ? 'Time ran out' : result.full ? 'Every desk just filled up' : 'Not this time'}
              </p>
              <p className="text-caption text-text-secondary">
                {result.correct} of {result.total} correct.{' '}
                {result.passed ? `Walk to your desk at ${c.name} HQ, sit down and start your first task.` : 'You earned practice XP. Try again or prepare in the Interview Lounge.'}
              </p>
            </div>
            <Button variant={result.passed ? 'success' : 'dark'} onClick={close}>
              {result.passed ? 'Go to my desk' : 'Close'}
            </Button>
          </div>
        ) : (
          <div className="flex justify-end">
            <Button disabled={!all || left === 0} onClick={submit} trailing="arrow_forward">
              Submit answers
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function QuestionBlock({ q, index, picked, correct, onPick }: { q: Question; index: number; picked: number | null; correct: number | null; onPick: (a: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-label font-bold">
        {index + 1}. {q.q}
      </legend>
      <div className="grid gap-2">
        {q.options.map((opt, oi) => {
          const isPicked = picked === oi;
          const isRight = correct === oi;
          const isWrong = correct != null && isPicked && !isRight;
          return (
            <button
              key={oi}
              type="button"
              onClick={() => onPick(oi)}
              className={
                'flex items-center gap-3 rounded-[14px] border px-3.5 py-2.5 text-left text-[14px] transition-colors ' +
                (isRight ? 'border-success bg-success-soft' : isWrong ? 'border-danger bg-danger-soft' : isPicked ? 'border-primary-border bg-primary-soft' : 'border-line hover:bg-panel')
              }
            >
              <span
                className={
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold ' +
                  (isPicked ? 'border-primary bg-primary text-white' : 'border-line-neutral text-text-tertiary')
                }
              >
                {String.fromCharCode(65 + oi)}
              </span>
              {opt}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Live task card: work only progresses while you sit at your desk and aren't on a break. */
export function TaskHud({ onDesk, onBack }: { onDesk: () => void; onBack: () => void }) {
  const shift = useStore((s) => s.shift);
  const setShift = useStore((s) => s.setShift);
  const onBreak = useStore((s) => s.onBreak);
  const [now, setNow] = useState(Date.now());
  useInterval(() => setNow(Date.now()), 250);
  if (!shift) return null;
  const job = JOBS.find((j) => j.id === shift.jobId)!;
  const place = shift.kind === 'gig' ? 'Co-work Café' : company(shift.companyId).name;

  if (shift.done && shift.result) {
    const r = shift.result;
    const pct = Math.round(r.delivered * 100);
    return (
      <div className="flex flex-col gap-2 p-3" data-tour="task-result">
        <div className="flex items-center gap-2">
          <span className={'flex h-8 w-8 items-center justify-center rounded-full ' + (pct >= 100 ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning-ink')}>
            <Icon name={pct >= 100 ? 'task_alt' : 'hourglass_bottom'} filled size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-label font-bold leading-5">{pct >= 100 ? 'Delivered on time' : `Deadline hit · ${pct}% delivered`}</p>
            <p className="truncate text-[11px] text-text-tertiary">
              Task {shift.taskNo}/{shift.tasksPerDay} · {job.title} · {place}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <Stat label="Coins" value={`+${r.coins}`} />
          <Stat label="XP" value={`+${r.xp}`} />
          <Stat label="Reputation" value={`${r.repDelta >= 0 ? '+' : ''}${r.repDelta}`} />
        </div>
        <p className={'rounded p-2 text-[11px] font-bold ' + (r.fired ? 'bg-danger-soft text-danger' : pct < 100 ? 'bg-warning-soft text-warning-ink' : 'bg-success-soft text-success-ink')}>
          {r.fired
            ? `Reputation ${r.reputation}: your employer let you go. Deliver gigs on time and upskill to rebuild it.`
            : pct < 100
              ? `Paid for the ${pct}% you finished. Reputation ${r.reputation}/100 — below ${REPUTATION.fireBelow} you're let go. Upskill to work faster.`
              : `Reputation ${r.reputation}/100. Keep delivering on time.`}
        </p>
        <Button className="!min-h-8 !py-1 !text-caption" onClick={() => setShift(null)}>
          Done
        </Button>
      </div>
    );
  }

  const left = Math.max(0, (shift.endsAt - now) / 1000);
  const pct = Math.min(1, shift.progress / shift.workNeeded);
  const projected = Math.min(1, (shift.progress + (shift.working ? shift.speed * left : 0)) / shift.workNeeded);
  const deadlineShare = Math.min(1, (shift.speed * (shift.endsAt - shift.startedAt)) / 1000 / shift.workNeeded);
  const resting = shift.pausedFor === 'break' || onBreak;
  return (
    <div className="flex flex-col gap-2 p-3" data-tour="task-hud">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: company(shift.companyId).color }}>
            <span className={'h-2 w-2 rounded-full ' + (shift.working ? 'animate-pulse bg-success' : 'bg-streak')} />
            {shift.working ? 'Working' : 'Paused'} · Task {shift.taskNo}/{shift.tasksPerDay}
            {shift.auto ? ' · Autopilot' : ''}
          </p>
          <p className="truncate text-label font-bold leading-5">{job.title}</p>
        </div>
        <span
          className={'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-caption font-bold ' + (left < 30 ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning-ink')}
          title="Time until the task expires"
        >
          <Icon name="timer" size={16} />
          {clock(left)}
        </span>
      </div>
      <div className="relative">
        <Progress value={pct} fill={shift.working ? 'bg-success' : 'bg-streak'} height={8} />
        {deadlineShare < 1 && <span className="absolute -top-0.5 h-3 w-0.5 rounded bg-danger" style={{ left: `${deadlineShare * 100}%` }} title="Where the deadline lands at your speed" />}
      </div>
      <p className="text-[11px] text-text-secondary">
        {Math.round(pct * 100)}% done · speed x{shift.speed.toFixed(2)} · on track for{' '}
        <b className={projected < 1 ? 'text-warning-ink' : 'text-success-ink'}>{Math.round(projected * 100)}%</b>
      </p>
      {!shift.working && (
        <div className="flex items-center gap-2 rounded bg-warning-soft p-2 text-[11px] font-bold text-warning-ink">
          <Icon name={resting ? 'local_cafe' : 'chair'} size={16} />
          <span className="flex-1">{resting ? 'On a break — the deadline keeps running.' : `Sit at your desk in ${place} to keep working.`}</span>
          <button onClick={onBreak ? onBack : onDesk} className="rounded-full bg-white px-2 py-0.5 text-primary">
            {onBreak ? 'Back to work' : 'Go to desk'}
          </button>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-line bg-panel px-1 py-1.5">
      <p className="text-label font-bold">{value}</p>
      <p className="text-[10px] text-text-tertiary">{label}</p>
    </div>
  );
}

export function EnergyMeter({ compact = false }: { compact?: boolean }) {
  const energy = useStore((s) => s.me?.energy ?? 0);
  const low = energy < TASK_ENERGY_COST;
  return (
    <div className={'flex items-center gap-2 ' + (compact ? '' : 'w-full')} title={`Energy: each task uses ${TASK_ENERGY_COST}; breaks at the café or garden refill it`}>
      <Icon name="bolt" filled size={16} className={low ? 'text-streak-text' : 'text-success'} />
      <Progress value={energy / ENERGY_MAX} fill={low ? 'bg-streak' : 'bg-success'} className={compact ? 'w-20' : ''} height={6} />
      <span className="w-7 text-right text-[11px] font-bold">{Math.round(energy)}</span>
    </div>
  );
}

/** Today's remaining tasks for your job or gig, using the server's game-day length. */
export function useTasksLeft(kind: 'job' | 'gig') {
  const me = useStore((s) => s.me);
  const dayMs = useStore((s) => s.dayMs);
  return tasksLeftToday(kind === 'gig' ? me?.gig : me?.job, kind, dayMs);
}
