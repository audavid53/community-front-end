import { useEffect, useState } from 'react';
import { useShift } from '../game/shift';
import { jobById } from '../game/data/jobs';
import { answerChoice, finishChoice } from '../game/play';
import { Portrait } from './common';

const LETTERS = ['A', 'B', 'C', 'D'];
const HEADLINE = ['', 'Risky move', 'Not bad', 'Great call!'];
const REACT = ['', '😟', '🙂', '😄'];

/** The work decision overlay: someone asked a question, or a notice was read on the board. */
export default function Decision() {
  const choice = useShift(s => s.choice);
  const jobId = useShift(s => s.shift?.jobId);
  const [shown, setShown] = useState(0);
  const open = !!choice?.open;
  const q = choice?.sit.text ?? '';

  // typewriter reveal of the question
  useEffect(() => {
    if (!open) return; setShown(0);
    const id = setInterval(() => setShown(n => { if (n >= q.length) { clearInterval(id); return n; } return n + 2; }), 16);
    return () => clearInterval(id);
  }, [open, choice?.born]);

  // keyboard: 1-4 to pick, Enter to continue
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const c = useShift.getState().choice; if (!c) return;
      if (!c.result) { const n = parseInt(e.key, 10); if (n >= 1 && n <= c.sit.choices.length) { setShown(q.length); answerChoice(n - 1); e.preventDefault(); } }
      else if (e.key === 'Enter' || e.key === ' ') { finishChoice(); e.preventDefault(); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [open, q]);

  if (!choice || !open) return null;
  const job = jobId ? jobById(jobId) : null;
  const task = job?.tasks.find(t => t.id === choice.task);
  const r = choice.result;
  const typing = shown < q.length;
  const who = choice.who;

  return (
    <div className="dq-backdrop">
      <div className={'dq-card' + (r ? ' done s' + r.stars : '')} role="dialog" aria-label="Decision">
        {r?.stars === 3 && <div className="dq-confetti">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 0.06}s`, background: ['#facc15', '#22c55e', '#6225e6', '#f29200', '#ec4899', '#0ba4db'][i % 6] }} />)}</div>}
        <div className="dq-head">
          <div className={'dq-avatar' + (who?.icon ? ' board' : '')}>
            {who?.look ? <Portrait look={who.look} size={58} /> : <span>{who?.icon ?? '🙋'}</span>}
            {r && <em className="dq-react">{REACT[r.stars]}</em>}
          </div>
          <div className="dq-who">
            <b>{who?.name ?? choice.role}</b>
            <small>{choice.src === 'board' ? 'Pinned notice' : choice.src === 'seat' ? 'Raised a hand' : 'Needs your help'}</small>
          </div>
          <div className="dq-chips">
            {task && <span className="dq-chip">{task.category}</span>}
            {job && <span className="dq-chip alt">{job.title}</span>}
          </div>
        </div>

        <div className={'dq-say' + (choice.src === 'board' ? ' note' : '')} onClick={() => setShown(q.length)}>
          {q.slice(0, shown)}<span className="dq-caret">{typing ? '▍' : ''}</span>
        </div>

        <div className={'dq-opts' + (typing ? ' wait' : '')}>
          {choice.sit.choices.map((c, i) => {
            const cls = r ? (i === r.picked ? ' picked t' + r.stars : i === r.best ? ' best' : ' faded') : '';
            return (
              <button key={i} className={'dq-opt' + cls} disabled={!!r || typing} style={{ animationDelay: `${0.05 + i * 0.07}s` }} onClick={() => answerChoice(i)}>
                <span className={'dq-letter l' + i}>{LETTERS[i]}</span>
                <span className="dq-label">{c.label}</span>
                <span className="dq-meta">
                  <span title="Extra effort">{c.energy > 0 ? '⚡'.repeat(Math.min(3, Math.ceil(c.energy))) : '🍃'}</span>
                  <span title="Time it takes">⏱ {c.minutes}m</span>
                </span>
                {r && i === r.best && i !== r.picked && <span className="dq-ribbon">Best call</span>}
              </button>
            );
          })}
        </div>

        {r && (
          <div className="dq-result">
            <div className="dq-stars">{[1, 2, 3].map(n => <span key={n} className={n <= r.stars ? 'on' : ''} style={{ animationDelay: `${n * 0.12}s` }}>★</span>)}</div>
            <div className="dq-verdict">
              <b>{HEADLINE[r.stars]}</b>
              <p>{r.note}</p>
              <div className="dq-gains">
                <span className="g xp">+{r.xp} XP</span>
                {r.extra > 0 && <span className="g en">−⚡{r.extra}</span>}
                {r.streak >= 2 && <span className="g fire">🔥 {r.streak} great calls in a row</span>}
              </div>
            </div>
            <button className="dq-go" onClick={finishChoice} autoFocus>Back to work →</button>
          </div>
        )}
        {!r && <div className="dq-hint">{typing ? 'Tap to skip' : 'Pick an answer · keys 1–' + choice.sit.choices.length}</div>}
      </div>
    </div>
  );
}
