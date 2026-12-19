import { useMemo, useState } from 'react';
import { useGame } from '../game/store';
import { jobById, payMultiplier, type Situation, type Task } from '../game/data/jobs';
import { fitFor, FIT_COST, FIT_FEEL, typeByAction } from '../game/data/careerTypes';
import type { Action, Fit } from '../game/types';
import { Modal, Coin } from './common';

/** Tuned so a full shift costs about 27 energy at a perfect fit, 45 neutral, 54 stretch: two shifts a day plus food. */
const SHIFT_SCALE = 0.55;

interface Step { task: Task; sit: Situation }
interface Log { action: Action; spent: number; fit: Fit }

function shuffle<T>(a: T[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

export const promoted = (jobId: string) => !!useGame.getState().flags['promo_' + jobId];

export default function JobSim({ jobId }: { jobId: string }) {
  const job = jobById(jobId);
  const g = useGame();
  const steps = useMemo<Step[]>(() => job.tasks.flatMap(t => shuffle(t.pool).slice(0, t.pick).map(sit => ({ task: t, sit }))), [jobId]);
  const [i, setI] = useState(-1);
  const [quality, setQuality] = useState<number[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [extra, setExtra] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [done, setDone] = useState<null | { pay: number; perf: number; early: boolean }>(null);
  const [felt, setFelt] = useState<string | null>(null);
  const salary = promoted(jobId) ? job.promotion.salary : job.salary;
  const title = promoted(jobId) ? job.promotion.title : job.title;

  const costOf = (task: Task, energy: number) => {
    const fit = fitFor(task.action, g.typeMain, g.typeShadow);
    const raw = (task.baseEnergy / task.pick + energy) * FIT_COST[fit] * SHIFT_SCALE;
    return { fit, cost: Math.max(0, Math.round(raw * 10) / 10) };
  };

  const finish = (q: number[], early: boolean, ex = extra, lg: Log[] = logs) => {
    const perf = q.length ? q.reduce((a, b) => a + b, 0) / q.length : 0;
    const share = early ? q.length / steps.length : 1;
    const pay = Math.round(salary * payMultiplier(perf) * share) + ex;
    const s = useGame.getState();
    s.addCoins(pay);
    s.addXp(Math.round((30 + perf * 50) * share));
    const shifts = { ...s.shifts, [jobId]: (s.shifts[jobId] ?? 0) + 1 };
    const spent = lg.reduce((a, l) => a + l.spent, 0);
    useGame.setState({ shifts, lastReport: { ...s.lastReport, [jobId]: { spent, perf, pay } }, reputation: Math.max(0, Math.min(100, s.reputation + (perf >= 0.8 ? 2 : perf < 0.5 ? -2 : 0))) });
    s.flag('first_shift');
    if (Object.values(shifts).filter(n => n > 0).length >= 2) s.flag('second_job');
    setDone({ pay, perf, early });
  };

  const choose = (ci: number) => {
    const step = steps[i]; const c = step.sit.choices[ci];
    const { fit, cost } = costOf(step.task, c.energy);
    const s = useGame.getState();
    if (s.energy < cost) { setFeedback('You don\'t have the energy for this. Your shift ends early.'); finish(quality, true); return; }
    s.spendEnergy(cost);
    // tasks that fit you perfectly give a little energy back: the "charging" effect
    if (fit === 'perfect' && c.energy > 0) s.addEnergy(1);
    const q = [...quality, c.quality]; setQuality(q);
    const lg = [...logs, { action: step.task.action, spent: cost - (fit === 'perfect' && c.energy > 0 ? 1 : 0), fit }]; setLogs(lg);
    const ex = extra + (c.coins ?? 0); setExtra(ex);
    setFeedback(c.note ?? (c.quality >= 0.9 ? 'Good call.' : c.quality >= 0.6 ? 'That works, but there was a better option.' : 'That could cause problems later.'));
    if (i + 1 >= steps.length) finish(q, false, ex, lg);
  };

  const byAction = logs.reduce<Record<string, { spent: number; fit: Fit; n: number }>>((acc, l) => { const a = acc[l.action] ?? { spent: 0, fit: l.fit, n: 0 }; a.spent += l.spent; a.n++; acc[l.action] = a; return acc; }, {});

  if (done) {
    return (
      <Modal title="Shift report" sub={`${title} · ${job.department}`} icon="📋" onClose={() => g.setPanel({ kind: 'place', place: job.place })}>
        {done.early && <div className="warn-note">You ran out of energy and went home early. You were paid for the part you finished.</div>}
        <div className="stats3">
          <div><b>{Math.round(done.perf * 100)}%</b><span>Performance</span></div>
          <div><b><Coin n={done.pay} /></b><span>Pay ({Math.round(payMultiplier(done.perf) * 100)}% of <Coin n={salary} />)</span></div>
          <div><b>⚡{Math.round(logs.reduce((a, l) => a + l.spent, 0))}</b><span>Energy used</span></div>
        </div>
        <h3>How each kind of work felt for you</h3>
        <ul className="feel-list">
          {Object.entries(byAction).map(([a, v]) => (
            <li key={a} className={'fit-' + v.fit}><span className="feel-tag">{FIT_FEEL[v.fit]}</span><b>{typeByAction(a as Action).actionLabel}</b> tasks · ⚡{Math.round(v.spent * 10) / 10}</li>
          ))}
        </ul>
        <p className="hint">The game guessed these from your quick energy check. Does it match real life? That's what the daily check-in is for.</p>
        <h3>How did that shift feel to you?</h3>
        <div className="chips">
          {['Light, I could do more', 'Fine', 'Heavy', 'Drained me'].map(f => <button key={f} className={felt === f ? 'on' : ''} onClick={() => { setFelt(f); g.toast('Saved to your energy log', 'info'); }}>{f}</button>)}
        </div>
        <div className="row end"><button className="btn primary" onClick={() => g.setPanel({ kind: 'place', place: job.place })}>Done</button></div>
      </Modal>
    );
  }

  if (i < 0) {
    const estimate = steps.reduce((a, s) => a + costOf(s.task, s.sit.choices[0].energy).cost, 0);
    return (
      <Modal title={title} sub={`${job.department} · boss: ${job.boss}`} icon="💼">
        <p>{job.summary}</p>
        <div className="stats3">
          <div><b><Coin n={salary} /></b><span>Full pay</span></div>
          <div><b>⚡~{Math.round(estimate)}</b><span>Energy for you</span></div>
          <div><b>{steps.length}</b><span>Situations</span></div>
        </div>
        <h3>Today's tasks</h3>
        <ul className="task-list">
          {job.tasks.map(t => { const fit = fitFor(t.action, g.typeMain, g.typeShadow); return <li key={t.id}><span>{t.title}{t.optional ? ' (optional)' : ''}</span><span className={'fit-chip fit-' + fit}>{typeByAction(t.action).actionLabel} · {FIT_FEEL[fit].replace('Felt ', '')}</span></li>; })}
        </ul>
        {g.energy < estimate && <div className="warn-note">You have ⚡{Math.floor(g.energy)}. You may run out before the shift ends. Eat or rest first, or go in anyway.</div>}
        <div className="row between">
          <button className="btn ghost" onClick={() => g.setPanel({ kind: 'place', place: job.place })}>Not now</button>
          <button className="btn primary" disabled={g.energy < 3} onClick={() => setI(0)}>Start shift</button>
        </div>
      </Modal>
    );
  }

  const step = steps[i];
  const answered = quality.length > i;
  return (
    <Modal title={step.task.title} sub={`${title} · situation ${i + 1} of ${steps.length}`} icon="💼" onClose={() => finish(quality, true)}>
      <div className="progress"><div style={{ width: ((i + (answered ? 1 : 0)) / steps.length) * 100 + '%' }} /></div>
      <p className="muted">{step.task.intro}</p>
      <div className="situation">{step.sit.text}</div>
      <div className="choices">
        {step.sit.choices.map((c, ci) => { const { cost } = costOf(step.task, c.energy); return (
          <button key={ci} className="choice" disabled={answered} onClick={() => choose(ci)}>
            <span>{c.label}</span><span className="choice-meta">⏱ {c.minutes}m · ⚡{cost}</span>
          </button>
        ); })}
      </div>
      {answered && feedback && <div className="feedback">{feedback}</div>}
      <div className="row between">
        <span className="muted">⚡ {Math.floor(g.energy)} left</span>
        {answered && i + 1 < steps.length && <button className="btn primary" onClick={() => { setFeedback(null); setI(i + 1); }}>Next</button>}
      </div>
    </Modal>
  );
}

