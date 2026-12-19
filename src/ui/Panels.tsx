import { useEffect, useState } from 'react';
import { useGame } from '../game/store';
import { useHud } from '../game/hud';
import { CITY } from '../game/scenes/city';
import { sx, sy } from '../game/iso/iso';
import { NPCS, npcDef } from '../game/data/npcs';
import { JOBS, jobById, payMultiplier } from '../game/data/jobs';
import { ITEMS, STREAK_COINS } from '../game/data/shop';
import { WINGS, LESSONS, type Lesson } from '../game/data/lessons';
import { MISSIONS, SIDE, RANKS } from '../game/data/missions';
import { OUTFITS, outfitById } from '../game/data/looks';
import { fitFor, typeById, typeByAction, FIT_FEEL } from '../game/data/careerTypes';
import { useShift } from '../game/shift';
import type { Action } from '../game/types';
import { Modal, Tabs, Coin, Lock, Portrait } from './common';

const today = () => new Date().toLocaleDateString('en-CA');

export default function Panels() {
  const panel = useGame(s => s.panel);
  if (!panel) return null;
  switch (panel.kind) {
    case 'npc': return <NpcPanel id={panel.id} />;
    case 'report': return <ReportPanel />;
    case 'lesson': return <LessonPanel id={panel.lessonId} />;
    case 'board': return <BoardPanel />;
    case 'directory': case 'map': return <MapPanel />;
    case 'vacancies': return null;
    case 'jobboard': return <JobBoardPanel />;
    case 'trivia': return <TriviaPanel />;
    case 'bus': return <BusPanel />;
    case 'phone': return <PhonePanel />;
    case 'missions': return <MissionsPanel />;
    case 'checkin': return <CheckinPanel />;
    case 'settings': return <SettingsPanel />;
    case 'profile': return <ProfilePanel />;
    default: return null;
  }
}

/* ---------- helpers ---------- */
const PLACE_DOOR: Record<string, string> = { school: 'door_school', mall: 'door_mall', cafe: 'door_cafe', university: 'door_university', bank: 'door_bank', tech: 'door_tech' };
function goTo(place: string) {
  const id = PLACE_DOOR[place]; const p = CITY.pads.find(p => p.id === id) ?? CITY.pads.find(p => p.id === 'rest_p2')!;
  useHud.getState().setWaypoint({ x: p.x + 0.6, y: p.y + 0.6, label: CITY.areas.find(a => a.name.toLowerCase().includes(place === 'tech' ? 'bytehive' : place === 'mall' ? 'eko' : place === 'school' ? 'lagoon' : place === 'bank' ? 'oakline' : place))?.name ?? p.label, scene: 'city' });
  useGame.getState().setPanel(null);
}

/* ---------- world spots ---------- */
function NpcPanel({ id }: { id: string }) {
  const g = useGame(); const n = npcDef(id);
  const [line, setLine] = useState(0);
  const hasPhone = g.inventory.includes('phone') || g.inventory.includes('phone_pro');
  const saved = g.contacts.includes(id);
  const last = line >= n.lines.length - 1;
  useEffect(() => { if (last && id === 'tobi') useGame.getState().flag('met_tobi'); }, [last, id]);
  const save = () => {
    const s = useGame.getState();
    if (!hasPhone) { s.toast('You need a phone to save numbers. Basic smartphone: 500 coins at Eko Shopping Plaza.', 'warn'); return; }
    useGame.setState(st => ({ contacts: [...st.contacts, id] })); s.flag('saved_contact');
    s.message({ from: n.name, text: n.reply });
  };
  return (
    <Modal title={n.name} sub={n.role}>
      <div className="dialogue">
        <Portrait look={n.look} size={72} artKey={n.id} />
        <div className="bubble">{n.lines[Math.min(line, n.lines.length - 1)]}</div>
      </div>
      {last && n.tip && <div className="tip">💡 {n.tip}</div>}
      <div className="row between">
        {!saved ? <button className="btn ghost" onClick={save}>{hasPhone ? '📱 Save number' : '📵 Ask for their number'}</button> : <span className="chip good">In your contacts</span>}
        {!last ? <button className="btn primary" onClick={() => setLine(line + 1)}>Next</button> : <button className="btn primary" onClick={() => g.setPanel(null)}>Bye</button>}
      </div>
    </Modal>
  );
}

function ReportPanel() {
  const r = useShift(s => s.report); const g = useGame();
  const [felt, setFelt] = useState<string | null>(null);
  if (!r) return null;
  const job = jobById(r.jobId);
  return (
    <Modal title="Shift report" sub={`${r.title} · ${job.department}`} icon="📋">
      {r.early && <div className="warn-note">You clocked out before finishing, so there's no performance bonus this time.</div>}
      <div className="stats3">
        <div><b>{Math.round(r.perf * 100)}%</b><span>Decisions</span></div>
        <div><b><Coin n={r.base + r.bonus} /></b><span>Pay ({r.bonus ? `incl. ${r.bonus} bonus` : `${Math.round(payMultiplier(r.perf) * 100)}% band`})</span></div>
        <div><b>⚡{Math.round(r.spent)}</b><span>Energy used</span></div>
      </div>
      <h3>How each kind of work felt for you</h3>
      <ul className="feel-list">{Object.entries(r.byAction).map(([a, v]) => <li key={a} className={'fit-' + v.fit}><span className="feel-tag">{FIT_FEEL[v.fit]}</span><b>{typeByAction(a as Action).actionLabel}</b> work · ⚡{Math.round(v.spent * 10) / 10}</li>)}</ul>
      <p className="hint">The game guessed these from your quick energy check. Does it match real life? That's what the daily check-in is for.</p>
      <h3>How did that shift feel to you?</h3>
      <div className="chips">{['Light, I could do more', 'Fine', 'Heavy', 'Drained me'].map(f => <button key={f} className={felt === f ? 'on' : ''} onClick={() => { setFelt(f); g.toast('Saved to your energy log', 'info'); }}>{f}</button>)}</div>
      <div className="row end"><button className="btn primary" onClick={() => g.setPanel(null)}>Done</button></div>
    </Modal>
  );
}

function LessonPanel({ id }: { id: string }) {
  const lesson = LESSONS.find(l => l.id === id)!;
  return <LessonView lesson={lesson} onBack={() => useGame.getState().setPanel(null)} />;
}

function LessonView({ lesson, onBack }: { lesson: Lesson; onBack: () => void }) {
  const [qi, setQi] = useState(-1); const [picked, setPicked] = useState<number | null>(null); const [score, setScore] = useState(0);
  const quiz = lesson.quiz ?? [];
  const complete = () => {
    const s = useGame.getState();
    if (!s.lessons.includes(lesson.id)) { useGame.setState(st => ({ lessons: [...st.lessons, lesson.id] })); s.addXp(100); s.toast(`Lesson ${lesson.n} complete`, 'good'); }
    onBack();
  };
  return (
    <Modal title={`Lesson ${lesson.n}: ${lesson.title}`} sub={WINGS.find(w => w.id === lesson.wing)!.name} icon="🎬" onClose={onBack}>
      {qi < 0 ? (
        <>
          <div className="video-ph">▶ 4–5 minute lesson video plays here</div>
          <p><b>The big idea.</b> {lesson.idea}</p>
          <div className="row end"><button className="btn primary" onClick={() => setQi(0)}>Take the quiz</button></div>
        </>
      ) : qi < quiz.length ? (
        <>
          <p className="muted">Question {qi + 1} of {quiz.length}</p>
          <div className="situation">{quiz[qi].q}</div>
          <div className="choices">{quiz[qi].options.map((o, i) => <button key={i} className={'choice' + (picked !== null ? (i === quiz[qi].answer ? ' right' : i === picked ? ' wrong' : '') : '')} disabled={picked !== null} onClick={() => { setPicked(i); if (i === quiz[qi].answer) setScore(score + 1); }}>{o}</button>)}</div>
          {picked !== null && <div className="feedback">{quiz[qi].why}</div>}
          {picked !== null && <div className="row end"><button className="btn primary" onClick={() => { setPicked(null); setQi(qi + 1); }}>Next</button></div>}
        </>
      ) : (
        <>
          <h3>You got {score} of {quiz.length}</h3>
          <p>Your weekly assignment for this area goes to your Trybe for peer review. Passing it is what moves your rank, not the quiz.</p>
          <div className="row end"><button className="btn primary" onClick={complete}>Finish lesson</button></div>
        </>
      )}
    </Modal>
  );
}

function BoardPanel() {
  return (
    <Modal title="Career Plaza notice board" icon="📌">
      <div className="notice"><b>How energy works.</b> Every task costs energy. Work that fits how you're wired costs less, and the right work can even give some back. Eat (3 meals a day), rest on a park bench or sit with people at the Cafe to recharge. Energy also refills by itself: +1 every 6 minutes.</div>
      <div className="notice"><b>Daily check-in.</b> Tap the 🔥 once a day. Coins grow with your streak: 50, then 75 from day 3, 100 from day 7, up to 150.</div>
      <div className="notice"><b>Compass University.</b> Admission letters go out soon. Admitted students unlock lessons, job skill courses, promotions and Trybes.</div>
      <div className="notice"><b>Phones are back in stock</b> at Eko Shopping Plaza. Save numbers, chat after you walk away, join a Trybe.</div>
      <div className="notice muted"><b>Coming soon:</b> Business District, Residential area, Event Centre, your own shop.</div>
    </Modal>
  );
}

function MapPanel() {
  const g = useGame();
  const corners = (x: number, y: number, w: number, d: number) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(([a, b]) => `${sx(a, b)},${sy(a, b)}`).join(' ');
  const vb = `${sx(0, CITY.h) - 20} ${sy(0, 0) - 40} ${sx(CITY.w, 0) - sx(0, CITY.h) + 40} ${sy(CITY.w, CITY.h) + 60}`;
  const pos = g.scene === 'city' ? g.pos : (() => { const d = CITY.pads.find(p => p.id === 'door_' + g.scene); return d ? { x: d.x + 0.6, y: d.y + 0.6 } : g.pos; })();
  const travel = (x: number, y: number) => { useGame.getState().setPanel(null); if (g.scene !== 'city') window.dispatchEvent(new CustomEvent('arena:teleport', { detail: { x, y, scene: 'city' } })); else useHud.setState({ jump: { x, y } }); };
  return (
    <Modal title="City map" sub="Tap a place to travel there" icon="🗺️" wide>
      <svg className="iso-map" viewBox={vb} role="img" aria-label="Map of Career City">
        <polygon points={corners(0, 0, CITY.w, CITY.h)} fill="#9ad372" />
        {CITY.floors.map((f, i) => <polygon key={i} points={corners(f.x, f.y, f.w, f.d)} fill={f.color ?? { paving: '#f1e4c6', path: '#eadcbd', road: '#4b4f58', water: '#5ab4dc', grass: '#86c760' }[f.pattern as string] ?? '#ddd'} />)}
        {CITY.props.filter(p => p.building).map(p => { const b = p.building!; const area = CITY.areas.find(a => a.name === b.name)!; return (
          <g key={b.scene} className="iso-map-b" onClick={() => travel(area.x, area.y)}>
            <polygon points={corners(p.x, p.y, p.w!, p.d!)} fill={b.roof} stroke="#fff" strokeWidth="3" />
            <text x={sx(p.x + p.w! / 2, p.y + p.d! / 2)} y={sy(p.x + p.w! / 2, p.y + p.d! / 2) + 6} textAnchor="middle" fontSize="22" fontWeight="800" fill="#fff" stroke="rgba(0,0,0,.45)" strokeWidth="4" paintOrder="stroke">{b.name}</text>
          </g>
        ); })}
        <circle cx={sx(pos.x, pos.y)} cy={sy(pos.x, pos.y)} r="16" fill="#f29200" stroke="#fff" strokeWidth="5" className="iso-map-me" />
      </svg>
      <ul className="dir-list">{CITY.areas.map(a => <li key={a.name}><button onClick={() => travel(a.x, a.y)}><b>{a.icon} {a.name}</b></button></li>)}</ul>
    </Modal>
  );
}

function JobBoardPanel() {
  const g = useGame();
  return (
    <Modal title="Job board" sub="Entry jobs open now · no admission needed" icon="📋" wide>
      {JOBS.map(j => { const acts = j.tasks.filter(t => !t.optional).map(t => t.action); const main = acts.sort((a, b) => acts.filter(x => x === b).length - acts.filter(x => x === a).length)[0]; const fit = fitFor(main, g.typeMain, g.typeShadow); return (
        <div key={j.id} className="card"><div className="card-head"><b>{j.title}</b><Coin n={j.salary} /><span className="muted">/shift</span></div>
          <p className="small muted">{j.place === 'mall' ? 'Eko Shopping Plaza' : 'Lagoonview College'} · {j.department}</p>
          <div className="row between"><span className={'fit-chip fit-' + fit}>Mostly {typeByAction(main).actionLabel.toLowerCase()} work · likely {FIT_FEEL[fit].replace('Felt ', '')} for you</span><button className="btn small ghost" onClick={() => goTo(j.place)}>Show me the way</button></div>
        </div>
      ); })}
      <div className="card muted"><b>At company receptions:</b> Oakline Bank and Bytehive Labs list more roles. They need rank, lessons or a phone or laptop.</div>
    </Modal>
  );
}

const TRIVIA = [
  { q: 'Which job mostly uses "fixing and building" energy?', o: ['Electrician', 'Radio presenter', 'Accountant'], a: 0 },
  { q: 'Nigeria\'s biggest employer of graduates is…', o: ['Agriculture', 'Banking', 'Public service and education'], a: 2 },
  { q: 'A Plug gets energy from…', o: ['Working alone on puzzles', 'Connecting people', 'Repairing engines'], a: 1 },
];
function TriviaPanel() {
  const g = useGame(); g.ensureDay();
  const [i, setI] = useState(0); const [score, setScore] = useState(0); const [picked, setPicked] = useState<number | null>(null);
  if (g.daily.trivia) return <Modal title="Trivia with Baba Femi" icon="♟️"><p>"You've played today, my child. Come back tomorrow."</p></Modal>;
  const done = i >= TRIVIA.length;
  return (
    <Modal title="Trivia with Baba Femi" sub="3 quick questions · once a day" icon="♟️">
      {!done ? <>
        <div className="dq-stars small">{[0, 1, 2].map(n => <span key={n} className={n < score ? 'on' : ''}>★</span>)}<em>Question {i + 1} of {TRIVIA.length}</em></div>
        <div className="dq-say">{TRIVIA[i].q}</div>
        <div className="dq-opts">{TRIVIA[i].o.map((o, k) => <button key={i + '-' + k} className={'dq-opt' + (picked !== null ? (k === TRIVIA[i].a ? ' picked t3' : k === picked ? ' picked t1' : ' faded') : '')} style={{ animationDelay: `${k * 0.07}s` }} disabled={picked !== null} onClick={() => { setPicked(k); if (k === TRIVIA[i].a) setScore(score + 1); }}><span className={'dq-letter l' + k}>{'ABCD'[k]}</span><span className="dq-label">{o}</span><span /></button>)}</div>
        {picked !== null && <button className="dq-go" style={{ width: '100%', marginTop: 12 }} onClick={() => { setPicked(null); setI(i + 1); }}>{picked === TRIVIA[i].a ? 'Correct! Next →' : 'Next →'}</button>}
      </> : <>
        <h3>{score}/3. {score === 3 ? '"Sharp!"' : '"Not bad."'}</h3>
        <button className="btn primary" onClick={() => { const s = useGame.getState(); s.addCoins(5 * score + 5, 'trivia'); s.addEnergy(5); useGame.setState(st => ({ daily: { ...st.daily, trivia: true } })); s.flag('trivia'); s.setPanel(null); }}>Collect <Coin n={5 * score + 5} /> and +⚡5</button>
      </>}
    </Modal>
  );
}

function BusPanel() {
  return (
    <Modal title="Bus stop" icon="🚌">
      <p>Danfos to other districts aren't running yet.</p>
      <ul className="soon"><li>🏢 Business District: more companies and real partner offices</li><li>🏘️ Residential area: rent, then buy your own place</li><li>🎉 Event Centre: career fairs and award nights</li><li>🏪 Market street: start your own business</li></ul>
    </Modal>
  );
}

/* ---------- HUD panels ---------- */
function PhonePanel() {
  const g = useGame();
  const [tab, setTab] = useState<'chats' | 'contacts' | 'trybes'>('chats');
  useEffect(() => { useGame.setState({ unread: 0 }); }, []);
  const hasPhone = g.inventory.includes('phone') || g.inventory.includes('phone_pro');
  if (!hasPhone) return (
    <Modal title="No phone yet" icon="📵">
      <p>Without a phone you can only talk to people standing next to you. You can't save numbers, add friends or follow up later.</p>
      <div className="card"><div className="card-head"><b>Basic smartphone</b><Coin n={500} /></div><p className="small muted">You have <Coin n={g.coins} />. {g.coins >= 500 ? 'You can afford it!' : `${500 - g.coins} to go.`}</p></div>
      <div className="row end"><button className="btn primary" onClick={() => goTo('mall')}>Show me the way</button></div>
    </Modal>
  );
  return (
    <Modal title="Your phone" sub={`Your number: ${g.phoneNumber}`} icon="📱">
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'chats', label: 'Messages' }, { id: 'contacts', label: `Contacts (${g.contacts.length})` }, { id: 'trybes', label: 'Trybes' }]} />
      {tab === 'chats' && (g.messages.length ? <ul className="msgs">{[...g.messages].reverse().map((m, i) => <li key={i} className={m.mine ? 'mine' : ''}><b>{m.from}</b><span>{m.text}</span></li>)}</ul> : <p className="muted">No messages yet.</p>)}
      {tab === 'contacts' && (g.contacts.length ? <ul className="contacts">{g.contacts.map(c => { const n = NPCS.find(n => n.id === c)!; return <li key={c}><Portrait look={n.look} size={36} artKey={n.id} /><div><b>{n.name}</b><small>{n.role}</small></div><button className="btn small ghost" onClick={() => { const s = useGame.getState(); s.message({ from: 'You', text: 'Hey ' + n.name + '!', mine: true }); setTimeout(() => s.message({ from: n.name, text: n.reply }), 900); }}>Wave 👋</button></li>; })}</ul> : <p className="muted">Talk to people around the city and tap "Save number".</p>)}
      {tab === 'trybes' && (g.admitted()
        ? <><p>Trybes are groups of 5–8 players with similar real-world interests. Each week your Trybe gets a real project: interview someone in a field, volunteer, or build something, then peer-review each other's work.</p><div className="card"><b>Suggested for you</b><p className="small muted">Matched from your energiser ({typeById(g.typeMain).name}) and onboarding answers.</p><div className="row wrap gap-s"><span className="chip">Tech & Data Trybe</span><span className="chip">Health & Care Trybe</span><span className="chip">Business & Sales Trybe</span></div></div><p className="hint">Matching and group missions connect to the platform's Trybes service in the full build.</p></>
        : <Lock>Trybes open once Compass University admits you. Your phone is ready for it.</Lock>)}
    </Modal>
  );
}

function MissionsPanel() {
  const g = useGame(); const r = g.rank();
  const nextXp = r.next?.xp ?? g.xp;
  const prevXp = RANKS[r.index].xp;
  return (
    <Modal title="Missions & rank" icon="🎯" wide>
      <div className="rank-box">
        <div><b>{r.name}</b> · {g.xp} XP</div>
        {r.next && <><div className="progress"><div style={{ width: Math.min(100, ((g.xp - prevXp) / (nextXp - prevXp)) * 100) + '%' }} /></div><p className="small muted">Next: {r.next.name} at {r.next.xp} XP{r.next.needs ? ` · ${r.next.needs}` : ''}</p></>}
        {!g.admitted() && <p className="small">🔒 Without admission you can reach Junior but not Associate.</p>}
      </div>
      <h3>Chapter 1 · Get connected</h3>
      <ul className="mission-list">{MISSIONS.map(m => <li key={m.id} className={g.flags[m.flag] ? 'done' : ''}><span>{g.flags[m.flag] ? '✅' : '⬜'}</span><div><b>{m.title}</b><small>{m.hint}</small></div><span className="muted small">+{m.xp} XP</span></li>)}</ul>
      <h3>Side missions</h3>
      <ul className="mission-list">{SIDE.map(m => <li key={m.id} className={g.flags[m.flag] ? 'done' : ''}><span>{g.flags[m.flag] ? '✅' : '⬜'}</span><div><b>{m.title}</b><small>{m.hint}</small></div><span className="muted small">+{m.xp} XP</span></li>)}</ul>
      <p className="hint">After the 4-week course, rank, missions and Trybe missions keep going.</p>
    </Modal>
  );
}

function CheckinPanel() {
  const g = useGame();
  const done = g.lastCheckin === today();
  const [mood, setMood] = useState<number | null>(null);
  const [charged, setCharged] = useState('');
  const projected = STREAK_COINS(g.lastCheckin === new Date(Date.now() - 864e5).toLocaleDateString('en-CA') ? g.streak + 1 : 1);
  return (
    <Modal title="Daily energy check-in" sub={`Streak: ${g.streak} day${g.streak === 1 ? '' : 's'}`} icon="🔥">
      {done ? <p>You've checked in today. Come back tomorrow to keep your streak. Today you also get +10 max energy.</p> : <>
        <p>How is your <b>real-life</b> energy today?</p>
        <div className="chips">{['😫 Drained', '😕 Low', '😐 OK', '🙂 Good', '🤩 Buzzing'].map((m, i) => <button key={m} className={mood === i ? 'on' : ''} onClick={() => setMood(i)}>{m}</button>)}</div>
        <label className="field">What gave you energy yesterday? (optional)<input value={charged} onChange={e => setCharged(e.target.value)} placeholder="e.g. helping my cousin with maths" maxLength={80} /></label>
        <div className="row between"><span>Reward: <Coin n={projected} /> + ⚡10 max today</span><button className="btn primary" disabled={mood === null} onClick={() => { const c = useGame.getState().checkIn(); useGame.getState().toast(`Checked in: +${c} coins`, 'good'); useGame.getState().setPanel(null); }}>Check in</button></div>
        <p className="hint">Over 14 days, your check-ins become evidence for (or against) your energiser hypothesis.</p>
      </>}
    </Modal>
  );
}

function SettingsPanel() {
  const g = useGame();
  return (
    <Modal title="Settings" sub="Test version controls" icon="⚙️">
      <div className="setting"><div><b>Energy refill speed</b><small>Real game: +1 every 6 minutes. Speed it up to test.</small></div><div className="chips">{[1, 10, 60].map(n => <button key={n} className={g.previewSpeed === n ? 'on' : ''} onClick={() => useGame.setState({ previewSpeed: n })}>×{n}</button>)}</div></div>
      <div className="setting"><div><b>Simulate admission</b><small>See what unlocks when Compass University admits the player.</small></div><button className={'toggle' + (g.admittedPreview ? ' on' : '')} onClick={() => { useGame.setState({ admittedPreview: !g.admittedPreview }); if (!g.admittedPreview) g.message({ from: 'Compass University', text: 'Congratulations! You have been admitted. Lessons and courses are now open.' }); }} aria-pressed={g.admittedPreview}><span /></button></div>
      <div className="setting"><div><b>Refill energy</b><small>Testing only.</small></div><button className="btn small ghost" onClick={() => useGame.setState({ energy: g.maxEnergy() })}>Fill</button></div>
      <div className="setting"><div><b>Onboarding</b><small>Go back to the admission flow.</small></div><a className="btn small ghost" href="/onboarding/index.html">Open</a></div>
      <div className="setting"><div><b>Start over</b><small>Clears your character and progress on this device.</small></div><button className="btn small danger" onClick={() => { g.reset(); location.reload(); }}>Reset</button></div>
      <p className="hint">Controls: WASD or arrow keys to walk, click or tap to walk somewhere, E or Space to talk or enter. On phones, use the joystick.</p>
    </Modal>
  );
}

function ProfilePanel() {
  const g = useGame(); const r = g.rank();
  const owned = OUTFITS.filter(o => o.starter || g.inventory.includes(o.id) || (o.id === 'security' && g.shifts.security !== undefined) || (o.id === 'teacher' && g.shifts.teacher !== undefined));
  return (
    <Modal title={g.profile.first} sub={`${r.name} · ${g.xp} XP · reputation ${g.reputation}`} icon="🪪" wide>
      <div className="profile">
        <div className="profile-left">
          <Portrait look={{ ...g.look, outfit: g.outfit }} size={140} />
          <div className="card"><small className="muted">Energiser hypothesis</small><b style={{ color: typeById(g.typeMain).color }}>{typeById(g.typeMain).name}</b><small>with a side of {typeById(g.typeShadow).name}</small></div>
        </div>
        <div className="profile-right">
          <h3>Wardrobe</h3>
          <div className="chips">{owned.map(o => <button key={o.id} className={g.outfit === o.id ? 'on' : ''} onClick={() => useGame.setState({ outfit: o.id })}>{o.name}</button>)}</div>
          <h3>Work history</h3>
          {Object.keys(g.shifts).length ? <ul className="plain">{Object.entries(g.shifts).map(([j, n]) => <li key={j}>{jobById(j).title}: {n} shift{n === 1 ? '' : 's'}{g.lastReport[j] ? ` · last ${Math.round(g.lastReport[j].perf * 100)}%, ⚡${Math.round(g.lastReport[j].spent)} used` : ''}</li>)}</ul> : <p className="muted">No shifts yet.</p>}
          <h3>Owned</h3>
          <p>{g.inventory.length ? g.inventory.map(i => ITEMS.find(x => x.id === i)?.name).join(', ') : 'Nothing yet. First goal: a phone.'}</p>
          <h3>Learning</h3>
          <p>{g.lessons.length} of 16 lessons · {g.courses.length} courses{!g.admitted() && ' · admission under review'}</p>
          <p className="small muted">Currently wearing: {outfitById(g.outfit).name}</p>
        </div>
      </div>
    </Modal>
  );
}
