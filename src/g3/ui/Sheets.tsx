import { useMemo, useState } from 'react';
import { CAREER_TYPES, FIT_FEEL, typeById } from '../../game/data/careerTypes';
import type { TypeId } from '../../game/types';
import { sfx } from '../../game/sfx';
import { engine } from '../core/engine';
import { PEERS, PLAYERS } from '../game/cast';
import { CHAIN, INDUSTRIES, KINDS, SHIFTS, SKILLS, TOOLS, type Kind } from '../game/education';
import { chat, eat, INVITES, invite } from '../game/life';
import { OBJECTS, PULLS, QUIZ, scoreQuiz } from '../game/finder';
import { MAX_LOST, unlocked, useShift3 } from '../game/shift';
import { beginShift, chainDone, finderDone, jobsDone } from '../game/story';
import { fitOf, levelOf, naira, useG, useUI, type Sheet } from '../game/state';
import { icon } from './icons';

export const Ico = ({ n, s = 22 }: { n: string; s?: number }) => <span className="g3-ico" dangerouslySetInnerHTML={{ __html: icon(n, s) }} />;
const close = () => useUI.getState().open(null);
const Card = ({ title, sub, wide, onClose = close, children }: { title: string; sub?: string; wide?: boolean; onClose?: (() => void) | null; children: React.ReactNode }) => (
  <div className="g3-veil"><section className={'g3-card' + (wide ? ' wide' : '')} role="dialog" aria-label={title}><header><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{onClose && <button className="g3-x" aria-label="Close" onClick={onClose}>×</button>}</header>{children}</section></div>
);
const FEEL = { perfect: 'fit-a', good: 'fit-b', neutral: 'fit-c', stretch: 'fit-d' } as const;
const FitTag = ({ k }: { k: Kind }) => { const f = fitOf(KINDS[k].action); return <span className={'g3-fit ' + FEEL[f]}>{{ perfect: 'Gives you energy', good: 'Suits you', neutral: 'Takes some energy', stretch: 'Drains you' }[f]}</span>; };

export default function Sheets() {
  const sheet = useUI(s => s.sheet); if (!sheet) return null;
  switch (sheet.kind) {
    case 'peer': return <Peer id={sheet.id} />; case 'food': return <Food />; case 'board': return <Board />; case 'jobs': return <Jobs />; case 'chain': return <Chain />; case 'finder': return <Finder />;
    case 'puzzle': return <Puzzle s={sheet} />; case 'report': return <ReportCard />; case 'branch': return <BranchSheet />; case 'help': return <Help />; case 'level': return <LevelUp s={sheet} />; default: return null;
  }
}

function LevelUp({ s }: { s: Extract<Sheet, { kind: 'level' }> }) {
  return <div className="g3-veil lv"><section className="g3-lvup" role="dialog" aria-label={`Level ${s.lv}`}><div className="rays" aria-hidden="true" /><div className="medal"><small>Level</small><b>{s.lv}</b></div><h2>{s.title}</h2><p>{s.text}</p><button className="g3-btn" autoFocus onClick={s.done}>{s.btn}</button></section></div>;
}
function Peer({ id }: { id: string }) {
  const g = useG(); const p = PLAYERS.find(x => x.name === id)!; const b = g.bond[id] ?? 10;
  return <Card title={id} sub={PEERS.find(x => x.id === id) ? 'Practice player' : ''}>
    <div className="g3-peer"><img src={engine.portrait(p.look)} alt="" /><div><b>Friendship</b><div className="g3-bar pink"><i style={{ width: `${b}%` }} /></div><small>Talk, eat and ride together to grow closer.</small></div></div>
    <div className="g3-list"><button onClick={() => void chat(id)}><Ico n="chat" /><span><b>Talk</b><small>Get to know each other. A little energy back.</small></span></button>
      {INVITES.filter(i => !i.show || i.show()).map(i => { const inGroup = i.id === 'group' && g.group.includes(id); return <button key={i.id} onClick={() => void invite(id, i.id)}><Ico n={i.icon} /><span><b>{inGroup ? 'Leave my group' : i.label}</b><small>{inGroup ? 'They go back to what they were doing.' : i.why}</small></span>{b < i.need && <em>Needs {i.need} friendship</em>}</button>; })}</div>
  </Card>;
}
function Food() {
  const g = useG(); const items = [['snack', 'Puff-puff and water', 600, '+14 energy'], ['meal', 'Jollof rice and chicken', 1500, '+30 energy'], ['packs', '4 food packs to give away', 6000, 'For people who are hungry']] as const;
  return <Card title="Iya Basira's Buka" sub={`You have ${naira(g.money)}`}><div className="g3-list">{items.map(([id, n, c, w]) => <button key={id} disabled={g.money < c} onClick={() => void eat(id)}><Ico n="food" /><span><b>{n}</b><small>{w}</small></span><em>{naira(c)}</em></button>)}</div>{g.money < 600 && <p className="g3-note">No money for food. {g.chapter === 'work' ? 'A shift will change that.' : 'Rest at home is free.'}</p>}<p className="g3-note">Eating with someone gives you half as much again. Invite a player to eat.</p></Card>;
}
function Board() {
  const g = useG(); const mine = g.fed * 10 + g.fixed.length * 18 + g.trained * 30; const rows = [{ n: 'Sunrise Crew', p: 70 + g.served }, { n: 'Mile 2 Movers', p: 130 + Math.round(g.served * 1.6) }, { n: g.group.length ? `You, ${g.group.join(' and ')}` : 'You', p: mine, me: true }].sort((a, b) => b.p - a.p);
  return <Card title="Community board" sub="Which group is doing the most for this town?"><ol className="g3-rank">{rows.map((r, i) => <li key={r.n} className={r.me ? 'me' : ''}><b>{i + 1}</b><span>{r.n}</span><em>{r.p} points</em></li>)}</ol><p className="g3-note">Feeding someone is 10 points, a repair is 18, a free training is 30. The other two groups are practice groups until real players join.</p></Card>;
}
function Jobs() {
  const g = useG(); const go = () => { close(); jobsDone(); };
  return <Card wide title="Fourteen industries" sub="Every one is a value chain, and every link needs people." onClose={go}><div className="g3-inds">{INDUSTRIES.map(i => <div key={i.name} className={i.open ? 'open' : ''}><Ico n={i.icon} s={28} /><b>{i.name}</b><small>{i.play}</small><em>{i.open ? 'Hiring now' : 'Opening later'}</em></div>)}</div>
    <h3>Inside education</h3><div className="g3-chain">{CHAIN.map(l => <div key={l.id}><b>{l.name}</b><small>{l.role}</small>{g.type && <FitTag k={l.kinds[0]} />}</div>)}</div><footer><button className="g3-btn" onClick={go}>Continue</button></footer></Card>;
}
const STEPS = ['Grow the rice', 'Mill it', 'Package it', 'Store it', 'Drive it across the country', 'Sell it to the cook'];
function Chain() {
  const order = useMemo(() => [3, 0, 5, 2, 4, 1], []); const [n, setN] = useState(0); const [bad, setBad] = useState(-1); const [quiz, setQuiz] = useState(false); const [msg, setMsg] = useState('');
  if (quiz) return <Card title="Fill the gap" sub="Sector, value chain, function, ____, task, skill" onClose={null}><div className="g3-list">{['Company', 'Role', 'Certificate'].map((x, i) => <button key={x} onClick={() => { if (i === 1) { sfx.success(); close(); chainDone(); } else { sfx.fail(); setMsg('Not that one. What do you call the position a person holds?'); } }}><span><b>{x}</b></span></button>)}</div>{msg && <p className="g3-note">{msg}</p>}</Card>;
  return <Card title="Build the rice value chain" sub="Tap the steps in the order they happen." onClose={null}><div className="g3-row6">{STEPS.map((s, i) => <span key={s} className={i < n ? 'on' : ''}>{i < n ? s : i + 1}</span>)}</div><div className="g3-tiles">{order.map(i => <button key={i} className={(i < n ? 'used ' : '') + (bad === i ? 'bad' : '')} disabled={i < n} onClick={() => { if (i === n) { sfx.pop(); setBad(-1); if (n === 5) { setTimeout(() => setQuiz(true), 700); sfx.success(); } setN(n + 1); } else { sfx.fail(); setBad(i); } }}>{STEPS[i]}</button>)}</div>{n === 6 && <p className="g3-note">Six links. The farmer is only one of them.</p>}</Card>;
}
function Puzzle({ s }: { s: Extract<Sheet, { kind: 'puzzle' }> }) { return <Card title={s.q} sub="Choose before you continue." onClose={null}><div className="g3-list">{s.opts.map((o, i) => <button key={o} onClick={() => s.done(i)}><i className="abc">{'ABC'[i]}</i><span><b>{o}</b></span></button>)}</div></Card>; }

// ---------- the first assessment ----------
function Finder() {
  const [i, setI] = useState(-1); const [ans, setAns] = useState<number[]>([]); const [obj, setObj] = useState(''); const [pull, setPull] = useState(''); const res = useMemo(() => (ans.length === QUIZ.length ? scoreQuiz(ans) : null), [ans]); const [text, setText] = useState('');
  const ppl = obj === 'people'; const doing: Record<TypeId, string> = { main: ppl ? 'lead people' : `lead people working on ${obj}`, sweet: ppl ? 'persuade people' : `persuade people with ${obj}`, plug: ppl ? 'connect people' : `connect people through ${obj}`, creative: ppl ? 'create for people' : `create with ${obj}`, brain: ppl ? 'work out what people need' : `analyse ${obj}`, organized: `organise ${obj}`, carer: ppl ? 'look after and grow people' : `help people grow through ${obj}`, fixer: ppl ? 'fix and build for people' : `fix and build ${obj}` };
  const draft = res ? `I come alive when I ${doing[res.main]} so that ${pull}.` : '';
  if (i < 0) return <Card title="Energiser Finder" sub="24 activities, about 3 minutes" onClose={null}><p>For each one, say what it does to your energy. Not whether you are good at it. Not whether it pays.</p><p className="g3-note">Your result is a starting guess. It has not been tested on enough people yet to be treated as a score.</p><footer><button className="g3-btn" onClick={() => setI(0)}>Begin</button></footer></Card>;
  if (i < QUIZ.length) return <Card title={QUIZ[i].text} sub={`${i + 1} of ${QUIZ.length}`} onClose={null}><div className="g3-bar"><i style={{ width: `${(i / QUIZ.length) * 100}%` }} /></div><div className="g3-rate">{[['−2', 'Drains me'], ['−1', 'A bit tiring'], ['0', 'Neutral'], ['+1', 'I like it'], ['+2', 'Charges me']].map(([v, l], k) => <button key={v} className={'r' + k} onClick={() => { sfx.tap(); const a = [...ans]; a[i] = k - 2; setAns(a); setI(i + 1); }}><b><Batt n={k} /></b><small>{l}</small></button>)}</div>{i > 0 && <button className="g3-link" onClick={() => { setAns(ans.slice(0, i - 1)); setI(i - 1); }}>Back</button>}</Card>;
  if (!obj) return <Card title="What do you most like working with?" onClose={null}><div className="g3-tiles">{OBJECTS.map(o => <button key={o} onClick={() => { sfx.tap(); setObj(o.toLowerCase()); }}>{o}</button>)}</div></Card>;
  if (!pull) return <Card title="What makes effort worth it?" onClose={null}><div className="g3-tiles">{PULLS.map(o => <button key={o} onClick={() => { sfx.success(); setPull(o.startsWith('I') ? o : o[0].toLowerCase() + o.slice(1)); }}>{o}</button>)}</div></Card>;
  const r = res!, t = typeById(r.main), sh = typeById(r.shadow); const done = () => { useG.setState({ type: r.main, shadow: r.shadow, scores: r.scores, sentence: (text || draft).trim() }); close(); finderDone(); };
  return <Card wide title={t.name} sub={`${t.superpower}. Second: ${sh.name}.`} onClose={null}><div className="g3-res"><div className="g3-bars">{[...CAREER_TYPES].sort((a, b) => r.scores[b.id]! - r.scores[a.id]!).map(c => <div key={c.id}><span>{c.name}</span><div className="g3-bar"><i style={{ width: `${r.scores[c.id]}%`, background: c.id === r.main ? '#6225e6' : c.id === r.shadow ? '#a685f0' : '#d5cbe6' }} /></div></div>)}</div>
    <div><h3>Your energiser, in one sentence</h3><textarea aria-label="Your energiser sentence" value={text || draft} onChange={e => setText(e.target.value)} rows={3} /><small>Rewrite it until it sounds like you. You will need it in your interview.</small>{r.flat && <p className="g3-note">Your answers were close together, so the daily check-in will tell you more than this can.</p>}</div></div><footer><button className="g3-btn" onClick={done}>This is me</button></footer></Card>;
}
const Batt = ({ n }: { n: number }) => <svg viewBox="0 0 34 20" width="40" height="24" aria-hidden="true"><rect x="1" y="1" width="28" height="18" rx="4" fill="none" stroke="currentColor" strokeWidth="2" /><rect x="30.5" y="6" width="3" height="8" rx="1.5" fill="currentColor" />{Array.from({ length: n + 1 }, (_, i) => <rect key={i} x={4 + i * 4.7} y="4.5" width="3.5" height="11" rx="1" fill="currentColor" />)}</svg>;

// ---------- planning a shift, upgrading, reporting ----------
function BranchSheet() {
  const g = useG(); const max = unlocked(); const [tab, setTab] = useState<'shift' | 'skills' | 'tools'>('shift'); const [id, setId] = useState(max); const sh = SHIFTS[id - 1]; const kinds = Object.keys(sh.kinds) as Kind[];
  const mates = [...(sh.colleagues || g.stars[2] ? ['Uche'] : []), ...(g.tools.hire ? ['Ngozi'] : [])].slice(0, 2); if (!mates.length && g.helper) mates.push('Uche'); const [cover, setCover] = useState<(Kind | null)[]>([null, null]); const pick = (i: number) => (cover[i] && kinds.includes(cover[i]!) ? cover[i] : null); const level = 1 + Math.min(4, Math.floor(g.served / 40));
  return <Card wide title="BrightPath Learning" sub={`Branch level ${level} · ${g.served} people served`}>
    <div className="g3-stats"><div><small>Families trust us</small><div className={'g3-bar ' + (g.trust < 30 ? 'red' : 'green')}><i style={{ width: `${g.trust}%` }} /></div></div><div><small>Your energy</small><div className={'g3-bar ' + (g.energy < 30 ? 'red' : 'gold')}><i style={{ width: `${g.energy}%` }} /></div></div><div><small>Your money</small><b>{naira(g.money)}</b></div></div>
    <nav className="g3-tabs">{(['shift', 'skills', 'tools'] as const).map(t => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{{ shift: 'Next shift', skills: `Skills${g.points ? ` (${g.points})` : ''}`, tools: 'Tools and team' }[t]}</button>)}</nav>
    {tab === 'shift' && <><div className="g3-shifts">{SHIFTS.map(s => <button key={s.id} disabled={s.id > max} className={s.id === id ? 'on' : ''} onClick={() => setId(s.id)} aria-label={`Shift ${s.id}, ${s.title}`}><b>{s.id}</b><span>{[1, 2, 3].map(n => <i key={n} className={(g.stars[s.id] ?? 0) >= n ? 'on' : ''}>★</i>)}</span></button>)}</div>
      <h3>{sh.title}</h3><p>{sh.brief}</p><small>Value chain link: {CHAIN.find(l => l.id === sh.link)!.name}. {CHAIN.find(l => l.id === sh.link)!.what}</small>
      <div className="g3-kinds">{kinds.map(k => <div key={k}><Ico n={KINDS[k].icon} s={26} /><span><b>{KINDS[k].name}</b><small>{KINDS[k].how}</small></span><FitTag k={k} /></div>)}</div>
      {mates.map((m, i) => <div key={m} className="g3-cover"><b>{m} covers</b><div>{kinds.map(k => <button key={k} className={pick(i) === k ? 'on' : ''} onClick={() => setCover(c => { const n = [...c]; n[i] = n[i] === k ? null : k; return n; })}><Ico n={KINDS[k].icon} s={18} />{KINDS[k].name}</button>)}</div></div>)}
      {mates.length > 0 && <small>Hand over the work that drains you.</small>}{g.energy < 30 && <p className="g3-note warn">You have very little energy. You will be slow, and people will leave. Eat, rest or spend time with friends first.</p>}
      <footer><button className="g3-btn" onClick={() => void beginShift(id, mates.map((_, i) => pick(i)))}>Start shift</button></footer></>}
    {tab === 'skills' && <><p>You have <b>{g.points}</b> practice {g.points === 1 ? 'point' : 'points'}. Each new star gives one. A stronger skill is faster and costs less energy.</p><div className="g3-list">{SKILLS.map(s => <button key={s.id} disabled={!g.points || g.skills[s.id] >= 4} onClick={() => { sfx.success(); useG.setState({ points: g.points - 1, skills: { ...g.skills, [s.id]: g.skills[s.id] + 1 } }); }}><Ico n={s.icon} /><span><b>{s.name}</b><small>{s.what}</small></span><span className="g3-pips">{[1, 2, 3, 4].map(n => <i key={n} className={g.skills[s.id] >= n ? 'on' : ''} />)}</span></button>)}</div></>}
    {tab === 'tools' && <div className="g3-list two">{TOOLS.map(t => { const own = !!g.tools[t.id], lock = max <= t.after; return <button key={t.id} disabled={own || lock || g.money < t.cost} onClick={() => { useG.setState({ money: g.money - t.cost, tools: { ...g.tools, [t.id]: 1 } }); sfx.levelUp(); }}><Ico n={t.icon} /><span><b>{t.name}</b><small>{t.what}</small></span><em>{own ? 'Yours' : lock ? `After shift ${t.after}` : naira(t.cost)}</em></button>; })}</div>}
  </Card>;
}
function ReportCard() {
  const r = useShift3(s => s.report); const g = useG(); if (!r) return null; const worst = r.drains.map(d => ({ ...d, f: fitOf(d.action) })); const NAMES: Record<string, string> = { connect: 'Enrolling', organise: 'Finding books', create: 'Writing notes', analyse: 'Marking', fix: 'Repairing', care: 'Explaining', persuade: 'Persuading', lead: 'Leading classes' }; const top = Math.max(1, ...worst.map(w => w.energy)); const heavy = worst.find(w => w.f === 'stretch' || w.f === 'neutral');
  return <Card title={r.failed ? 'Shift failed' : r.stars === 3 ? 'Excellent shift' : r.stars === 2 ? 'Good shift' : 'You got through it'} sub={r.why || `Shift ${r.shift.id}: ${r.shift.title}`}>
    <div className="g3-bigstars">{[1, 2, 3].map(n => <span key={n} className={r.stars >= n ? 'on' : ''}>★</span>)}</div>
    <div className="g3-sum"><div><b>{r.served}</b><small>served</small></div><div className={r.lost ? 'bad' : ''}><b>{r.lost}</b><small>walked out</small></div><div><b>{naira(r.pay)}</b><small>your pay</small></div><div className={r.trust < 0 ? 'bad' : ''}><b>{r.trust > 0 ? '+' : ''}{r.trust}</b><small>branch trust</small></div><div className={r.rep < 0 ? 'bad' : ''}><b>{r.rep > 0 ? '+' : ''}{r.rep}</b><small>reputation</small></div></div>
    <h3>Where your energy went</h3><div className="g3-bars">{worst.map(w => <div key={w.action}><span>{NAMES[w.action]}</span><div className="g3-bar"><i style={{ width: `${(w.energy / top) * 100}%`, background: w.f === 'perfect' || w.f === 'good' ? '#1f9d63' : w.f === 'neutral' ? '#f2b431' : '#e5484d' }} /></div><small>{FIT_FEEL[w.f]}</small></div>)}</div>
    {heavy && <p className="g3-note">{NAMES[heavy.action]} took {Math.round(heavy.energy)} energy. {r.shift.id >= 2 ? 'Give it to a colleague next time, or train that skill.' : 'Train that skill, and from shift 3 a colleague can take it.'}</p>}<p className="g3-note">You have {Math.round(g.energy)} energy left for the rest of your life today.</p>
    <footer><button className="g3-btn" onClick={close}>Continue</button></footer></Card>;
}
function Help() {
  const g = useG(); const [sure, setSure] = useState(false);
  return <Card title="How to play" sub={g.type ? `${typeById(g.type as TypeId).name}, level ${levelOf(g.rep)}` : `Level ${levelOf(g.rep)}`}><ul className="g3-help"><li>Tap the ground to walk, or use W A S D, the arrow keys or the on-screen stick.</li><li>Tap a person, a car or a sign to use it. E does the same when you are close.</li><li>Stand still on a floor marker to pay for a repair or an event. Step off early and you keep your money.</li><li>At work, tap several places in a row and you will do them in order.</li><li>Staying near other players gives energy back. Eating, resting and riding together gives more.</li><li>If {MAX_LOST} people walk out, the shift fails.</li></ul>{g.sentence && <p className="g3-quote">{g.sentence}</p>}<footer>{sure ? <><span>Erase everything and begin again?</span><button className="g3-btn ghost" onClick={() => setSure(false)}>Keep playing</button><button className="g3-btn red" onClick={g.reset}>Start over</button></> : <button className="g3-btn ghost" onClick={() => setSure(true)}>Start over</button>}</footer></Card>;
}
