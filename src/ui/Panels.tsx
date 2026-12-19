import { useEffect, useState } from 'react';
import { useGame } from '../game/store';
import { useHud } from '../game/hud';
import type { PlaceId } from '../game/types';
import { BUILDINGS, PLACE_INFO, WORLD_W, WORLD_H, PARK, PLAZA } from '../game/data/world';
import { NPCS } from '../game/data/npcs';
import { JOBS, COMPANY, jobById } from '../game/data/jobs';
import { FOODS, ITEMS, MEALS_PER_DAY, COIN_BUNDLES, STREAK_COINS } from '../game/data/shop';
import { WINGS, LESSONS, COURSES, type Lesson } from '../game/data/lessons';
import { MISSIONS, SIDE, RANKS } from '../game/data/missions';
import { OUTFITS, outfitById } from '../game/data/looks';
import { fitFor, typeById, typeByAction, FIT_FEEL } from '../game/data/careerTypes';
import { Modal, Tabs, Coin, Lock, Portrait } from './common';
import JobSim, { promoted } from './JobSim';

const today = () => new Date().toLocaleDateString('en-CA');

export default function Panels() {
  const panel = useGame(s => s.panel);
  if (!panel) return null;
  switch (panel.kind) {
    case 'place': return <PlacePanel place={panel.place} />;
    case 'job': return <JobSim jobId={panel.jobId} />;
    case 'npc': return <NpcPanel id={panel.id} />;
    case 'board': return <BoardPanel />;
    case 'directory': case 'map': return <MapPanel />;
    case 'jobboard': return <JobBoardPanel />;
    case 'rest': return <RestPanel spot={panel.spot} />;
    case 'trivia': return <TriviaPanel />;
    case 'bus': return <BusPanel />;
    case 'phone': return <PhonePanel />;
    case 'missions': return <MissionsPanel />;
    case 'checkin': return <CheckinPanel />;
    case 'settings': return <SettingsPanel />;
    case 'profile': return <ProfilePanel />;
  }
}

/* ---------- helpers ---------- */
function goTo(place: PlaceId) { const p = PLACE_INFO[place]; useHud.getState().setWaypoint({ x: p.x, y: p.y, label: p.name }); useGame.getState().setPanel(null); }

function eat(foodId: string) {
  const s = useGame.getState(); s.ensureDay();
  const f = FOODS.find(f => f.id === foodId)!;
  const d = useGame.getState().daily;
  if (!f.drink && d.meals >= MEALS_PER_DAY) { s.toast(`You've had ${MEALS_PER_DAY} meals today. Your body needs rest, not more food.`, 'warn'); return; }
  if (f.cap && (d.drinks[f.id] ?? 0) >= f.cap) { s.toast(`Limit reached: ${f.cap} ${f.name.toLowerCase()}s a day.`, 'warn'); return; }
  if (s.energy >= s.maxEnergy()) { s.toast('Your energy is already full.', 'info'); return; }
  if (!s.spendCoins(f.price)) { s.toast('Not enough coins.', 'warn'); return; }
  const got = s.addEnergy(f.energy);
  useGame.setState(st => ({ daily: { ...st.daily, meals: st.daily.meals + (f.drink ? 0 : 1), drinks: f.drink ? { ...st.daily.drinks, [f.id]: (st.daily.drinks[f.id] ?? 0) + 1 } : st.daily.drinks } }));
  s.toast(`${f.name}: +${Math.round(got)} energy`, 'good');
  s.flag('ate');
}

function takeJob(jobId: string) {
  const s = useGame.getState();
  if (s.shifts[jobId] === undefined) { useGame.setState(st => ({ shifts: { ...st.shifts, [jobId]: 0 } })); s.toast(`You're hired: ${jobById(jobId).title}!`, 'good'); s.flag('took_job'); }
  s.setPanel({ kind: 'job', jobId });
}

function buyItem(id: string) {
  const s = useGame.getState(); const it = ITEMS.find(i => i.id === id)!;
  if (s.inventory.includes(id)) return;
  if (!s.spendCoins(it.price)) { s.toast(`You need ${it.price - s.coins} more coins.`, 'warn'); return; }
  const patch: Partial<ReturnType<typeof useGame.getState>> = { inventory: [...s.inventory, id] };
  if (id === 'phone' || id === 'phone_pro') {
    if (!s.phoneNumber) patch.phoneNumber = '0' + (800 + Math.floor(Math.random() * 99)) + ' ' + String(Math.floor(1000000 + Math.random() * 8999999)).replace(/(\d{3})(\d{4})/, '$1 $2');
  }
  useGame.setState(patch);
  s.toast(`Bought: ${it.name}`, 'good');
  if (id === 'phone' || id === 'phone_pro') {
    s.flag('phone');
    s.message({ from: 'Tobi', text: 'Omo, you got a phone! Now you can save people\'s numbers and follow up. Talk to anyone and tap "Save number".' });
    s.message({ from: 'Compass University', text: 'Your application is still under review. We\'ll notify you here.' });
  }
  if (it.outfit) useGame.setState({ outfit: it.outfit });
}

/* ---------- places ---------- */
function PlacePanel({ place }: { place: PlaceId }) {
  const b = BUILDINGS.find(b => b.id === place);
  useEffect(() => {
    const s = useGame.getState();
    if (place === 'university') s.flag('visited_uni');
    if (place === 'bank') s.flag('visited_bank');
  }, [place]);
  if (place === 'school') return <EmployerPanel place="school" title="Lagoonview College" icon="🏫" sub="Reception · Non-academic and academic staff" intro="A busy secondary school in Lekki. The principal wants better gate security and two more science teachers before exams." />;
  if (place === 'mall') return <MallPanel />;
  if (place === 'cafe') return <CafePanel />;
  if (place === 'university') return <UniversityPanel />;
  if (place === 'bank' || place === 'tech') return <CompanyPanel id={place} />;
  return <Modal title={b?.name ?? PLACE_INFO[place].name}><p>{PLACE_INFO[place].blurb}</p></Modal>;
}

function JobCard({ jobId }: { jobId: string }) {
  const g = useGame(); const job = jobById(jobId);
  const hired = g.shifts[jobId] !== undefined;
  const actions = job.tasks.filter(t => !t.optional).map(t => t.action);
  const main = actions.sort((a, b) => actions.filter(x => x === b).length - actions.filter(x => x === a).length)[0];
  const fit = fitFor(main, g.typeMain, g.typeShadow);
  const isPromoted = promoted(jobId);
  const coursesDone = job.promotion.courses.every(c => g.courses.includes(c));
  const report = g.lastReport[jobId];
  return (
    <div className="card">
      <div className="card-head"><b>{isPromoted ? job.promotion.title : job.title}</b><Coin n={isPromoted ? job.promotion.salary : job.salary} /><span className="muted">/shift</span></div>
      <p className="muted small">{job.summary}</p>
      <div className="row wrap gap-s"><span className={'fit-chip fit-' + fit}>Mostly “{typeByAction(main).actionLabel}” work · likely {FIT_FEEL[fit].replace('Felt ', '')} for you</span>{hired && <span className="chip">Shifts: {g.shifts[jobId]}</span>}{report && <span className="chip">Last: {Math.round(report.perf * 100)}% · ⚡{Math.round(report.spent)}</span>}</div>
      {hired && !isPromoted && (
        <div className="promo">
          <b>Next: {job.promotion.title}</b> (<Coin n={job.promotion.salary} />). Needs {job.promotion.needs}{g.shifts[jobId] < 3 ? ' and 3 shifts' : ''}.
          {!g.admitted() ? <div className="small muted">🔒 Courses open when Compass University admits you. Until then you stay at entry level.</div>
            : coursesDone && g.shifts[jobId] >= 3 ? <button className="btn small primary" onClick={() => { useGame.getState().flag('promo_' + jobId); useGame.getState().addXp(150); useGame.getState().toast(`Promoted to ${job.promotion.title}!`, 'good'); }}>Accept promotion</button>
            : <div className="small muted">Courses done: {job.promotion.courses.filter(c => g.courses.includes(c)).length}/2</div>}
        </div>
      )}
      <div className="row end"><button className="btn primary" onClick={() => takeJob(jobId)}>{hired ? 'Work a shift' : 'Apply and start'}</button></div>
    </div>
  );
}

function EmployerPanel({ place, title, icon, sub, intro }: { place: PlaceId; title: string; icon: string; sub: string; intro: string }) {
  return (
    <Modal title={title} sub={sub} icon={icon} wide>
      <p>{intro}</p>
      <div className="drama">📣 This week: two phones went missing from the staffroom. The principal wants every visitor logged. Teachers are stretched before exams.</div>
      <h3>Open roles</h3>
      {JOBS.filter(j => j.place === place).map(j => <JobCard key={j.id} jobId={j.id} />)}
      <p className="hint">Entry jobs need no admission. Promotions need courses from Compass University.</p>
    </Modal>
  );
}

function FoodList({ where }: { where: 'cafe' | 'mall' }) {
  const g = useGame(); g.ensureDay();
  return (
    <>
      <p className="muted small">Meals today: {g.daily.meals}/{MEALS_PER_DAY}. Drinks don't count as meals.</p>
      <div className="grid2">
        {FOODS.filter(f => f.where.includes(where)).map(f => (
          <button key={f.id} className="shop-item" onClick={() => eat(f.id)}>
            <span className="shop-name">{f.name}</span>
            <span className="shop-meta"><Coin n={f.price} /> · +⚡{f.energy}{f.cap ? ` · max ${f.cap}/day` : ''}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function MallPanel() {
  const g = useGame();
  const [tab, setTab] = useState<'food' | 'phones' | 'fashion' | 'jobs' | 'coins'>('phones');
  useEffect(() => { if (tab === 'phones') useGame.getState().flag('saw_phone_price'); }, [tab]);
  return (
    <Modal title="Eko Shopping Plaza" sub="Food court · Phones · Fashion · Jobs" icon="🛍️" wide>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'phones', label: 'Phones & gadgets' }, { id: 'food', label: 'Food court' }, { id: 'fashion', label: 'Fashion' }, { id: 'jobs', label: 'Jobs' }, { id: 'coins', label: 'Buy coins' }]} />
      {tab === 'food' && <FoodList where="mall" />}
      {tab === 'phones' && <div className="grid2">{ITEMS.filter(i => i.kind === 'gadget').map(i => <ItemCard key={i.id} id={i.id} />)}</div>}
      {tab === 'fashion' && <><div className="grid2">{ITEMS.filter(i => i.kind === 'outfit').map(i => <ItemCard key={i.id} id={i.id} />)}</div><p className="hint">Clothes change how you look. Only gadgets and skills open doors.</p></>}
      {tab === 'jobs' && JOBS.filter(j => j.place === 'mall').map(j => <JobCard key={j.id} jobId={j.id} />)}
      {tab === 'coins' && (
        <>
          <p>Short on time? You can buy coins to get your phone or take lessons faster. <b>Rank can't be bought</b>: it comes from shifts, lessons and peer-reviewed assignments.</p>
          <div className="grid2">{COIN_BUNDLES.map(b => <button key={b.coins} className="shop-item" onClick={() => { g.addCoins(b.coins, 'preview purchase'); }}><span className="shop-name"><Coin n={b.coins} /></span><span className="shop-meta">₦{b.naira.toLocaleString()}</span></button>)}</div>
          <p className="hint">Test version: no real payment happens. On the platform this opens Paystack.</p>
        </>
      )}
    </Modal>
  );
}

function ItemCard({ id }: { id: string }) {
  const g = useGame(); const it = ITEMS.find(i => i.id === id)!; const owned = g.inventory.includes(id);
  const short = it.price - g.coins;
  return (
    <div className={'card item' + (it.flex ? ' flex' : '')}>
      <div className="card-head"><b>{it.name}</b><Coin n={it.price} /></div>
      <p className="muted small">{it.desc}</p>
      {owned ? <span className="chip good">Owned</span> : <button className="btn small primary" onClick={() => buyItem(id)} disabled={short > 0}>{short > 0 ? `Need ${short} more` : 'Buy'}</button>}
    </div>
  );
}

function CafePanel() {
  const g = useGame(); g.ensureDay();
  const [tab, setTab] = useState<'menu' | 'sit' | 'treat'>('menu');
  const sit = () => {
    const s = useGame.getState();
    if (s.daily.social >= 3) { s.toast('You\'ve hung out enough today. Come back tomorrow.', 'info'); return; }
    if (!s.spendCoins(5)) { s.toast('Even a table needs a drink. You need 5 coins.', 'warn'); return; }
    const got = s.addEnergy(10); useGame.setState(st => ({ daily: { ...st.daily, social: st.daily.social + 1 } }));
    s.toast(`You laughed with the table: +${Math.round(got)} energy`, 'good'); s.flag('recovered');
  };
  const treat = (who: string) => {
    const s = useGame.getState();
    if (s.daily.gifts.includes(who)) return;
    if (!s.spendCoins(10)) { s.toast('Not enough coins.', 'warn'); return; }
    s.addEnergy(4); useGame.setState(st => ({ reputation: Math.min(100, st.reputation + 3), daily: { ...st.daily, gifts: [...st.daily.gifts, who] } }));
    s.toast(`${who} smiles. +3 reputation, +4 energy`, 'good'); s.flag('coffee_gift');
  };
  return (
    <Modal title="Brew & Buka Cafe" sub="Tables of 4 · food · people" icon="☕" wide>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'menu', label: 'Menu' }, { id: 'sit', label: 'Sit with people' }, { id: 'treat', label: 'Buy someone coffee' }]} />
      {tab === 'menu' && <FoodList where="cafe" />}
      {tab === 'sit' && (
        <>
          <p>Tables seat four. Sitting with people recharges you, especially if you're a Plug or a Sweet Mouth.</p>
          <div className="table4">{['Zainab', 'Kemi', 'Seyi', 'You'].map(n => <div key={n} className="seat">{n === 'You' ? '🙂' : '🧑🏾'}<span>{n}</span></div>)}</div>
          <button className="btn primary" onClick={sit}>Join the table (<Coin n={5} />, +⚡10) · {3 - g.daily.social} left today</button>
          <p className="hint">In the full game, real players sit here too and talk on proximity voice chat.</p>
        </>
      )}
      {tab === 'treat' && (
        <div className="grid2">{['Zainab', 'Kemi', 'Seyi'].map(n => <button key={n} className="shop-item" disabled={g.daily.gifts.includes(n)} onClick={() => treat(n)}><span className="shop-name">Coffee for {n}</span><span className="shop-meta">{g.daily.gifts.includes(n) ? 'Done today' : <><Coin n={10} /> · +3 reputation</>}</span></button>)}</div>
      )}
    </Modal>
  );
}

function UniversityPanel() {
  const g = useGame(); const admitted = g.admitted();
  const [tab, setTab] = useState<'wings' | 'lessons' | 'courses'>('wings');
  const [lesson, setLesson] = useState<Lesson | null>(null);
  if (lesson) return <LessonView lesson={lesson} onBack={() => setLesson(null)} />;
  const buyLesson = (l: Lesson) => {
    const s = useGame.getState();
    if (s.lessons.includes(l.id)) { setLesson(l); return; }
    if (!s.spendCoins(l.price)) { s.toast(`This lesson costs ${l.price} coins.`, 'warn'); return; }
    setLesson(l);
  };
  return (
    <Modal title="Compass University" sub={admitted ? 'Admitted · lessons open' : 'Admission under review · explore only'} icon="🎓" wide>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'wings', label: 'The four areas' }, { id: 'lessons', label: 'Lessons' }, { id: 'courses', label: 'Job skill courses' }]} />
      {!admitted && <Lock>Your application is <b>under review</b>. You can walk the campus and see each area. Lessons and courses unlock when you are admitted, and without them you can't be promoted past entry level. <span className="muted">(Testers: Settings → Simulate admission.)</span></Lock>}
      {tab === 'wings' && <div className="grid2">{WINGS.map(w => <div key={w.id} className="card wing"><div className="card-head"><b>{w.name}</b><span className="chip">Week {w.week}</span></div><p className="small"><b>{w.stage}.</b> {w.intro}</p><p className="muted small">{LESSONS.filter(l => l.wing === w.id).length} lessons · intro video plays here</p></div>)}</div>}
      {tab === 'lessons' && (
        <ul className="lesson-list">
          {LESSONS.map(l => { const done = g.lessons.includes(l.id); return (
            <li key={l.id} className={done ? 'done' : ''}>
              <span className="ln">{l.n}</span><span className="lt">{l.title}<small>{WINGS.find(w => w.id === l.wing)!.name}</small></span>
              {done ? <span className="chip good">Done</span> : !admitted ? <span className="chip">🔒</span> : !l.quiz ? <span className="chip">Coming soon</span> : <button className="btn small primary" onClick={() => buyLesson(l)}><Coin n={l.price} /></button>}
            </li>
          ); })}
        </ul>
      )}
      {tab === 'courses' && (
        <div className="grid2">{COURSES.map(c => { const done = g.courses.includes(c.id); return (
          <div key={c.id} className="card"><div className="card-head"><b>{c.title}</b></div><p className="muted small">{c.track} · counts toward promotion</p>
            {done ? <span className="chip good">Completed</span> : <button className="btn small primary" disabled={!admitted} onClick={() => { const s = useGame.getState(); if (!s.spendCoins(c.price)) { s.toast('Not enough coins.', 'warn'); return; } useGame.setState(st => ({ courses: [...st.courses, c.id] })); s.addXp(60); s.toast(`Course completed: ${c.title}`, 'good'); }}>{admitted ? <>Take course · <Coin n={c.price} /></> : '🔒 Needs admission'}</button>}
          </div>
        ); })}</div>
      )}
      <p className="hint">Lessons cost coins so nobody speed-runs without thinking. If you can afford them, you can go faster.</p>
    </Modal>
  );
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

function CompanyPanel({ id }: { id: 'bank' | 'tech' }) {
  const c = COMPANY[id]; const b = BUILDINGS.find(b => b.id === id)!;
  const [tab, setTab] = useState<'about' | 'jobs' | 'watch'>('about');
  const [shown, setShown] = useState(0);
  const watch = () => {
    const s = useGame.getState();
    if (shown === 0) { if (s.energy < 5) { s.toast('Too tired to focus. Rest first.', 'warn'); return; } s.spendEnergy(5); }
    const n = shown + 1; setShown(n); if (n >= c.watch.length) s.flag('watched_shift');
  };
  return (
    <Modal title={b.name} sub="Reception · explore departments and vacancies" icon={id === 'bank' ? '🏦' : '💻'} wide>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'about', label: 'About & departments' }, { id: 'jobs', label: 'Vacancies' }, { id: 'watch', label: 'Watch a shift' }]} />
      {tab === 'about' && <><p>{c.about}</p><div className="grid2">{c.departments.map(d => <div key={d.name} className="card"><b>{d.name}</b><p className="muted small">{d.does}</p></div>)}</div></>}
      {tab === 'jobs' && <><p className="muted">You can look at any job. Applying needs the requirements below.</p>{c.vacancies.map(v => <div key={v.title} className="card"><div className="card-head"><b>{v.title}</b><Coin n={v.pay} /><span className="muted">/shift</span></div><p className="small">Suits: {v.type}</p><Lock>{v.needs}</Lock></div>)}</>}
      {tab === 'watch' && (
        <>
          <p>Shadow a day here in a few minutes. Costs ⚡5. Notice which moments sound exciting and which sound draining.</p>
          <ol className="watch-log">{c.watch.slice(0, shown).map((w, i) => <li key={i}>{w}</li>)}</ol>
          {shown < c.watch.length ? <button className="btn primary" onClick={watch}>{shown === 0 ? 'Start watching (⚡5)' : 'Next moment'}</button> : <p className="good-note">Shift over. Which moment would you want to do yourself?</p>}
        </>
      )}
    </Modal>
  );
}

/* ---------- world spots ---------- */
function NpcPanel({ id }: { id: string }) {
  const g = useGame(); const n = NPCS.find(n => n.id === id)!;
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
  const places: PlaceId[] = ['plaza', 'university', 'school', 'cafe', 'park', 'bank', 'tech', 'mall'];
  return (
    <Modal title="Map & directory" sub="Tap a place to get directions" icon="🗺️" wide>
      <div className="minimap" style={{ aspectRatio: `${WORLD_W} / ${WORLD_H}` }}>
        <div className="mm-zone park" style={pct(PARK)} /><div className="mm-zone plaza" style={pct(PLAZA)} />
        {BUILDINGS.map(b => <button key={b.id} className="mm-b" style={{ ...pct(b), background: b.roof }} onClick={() => goTo(b.id)}><span>{b.short}</span></button>)}
        <div className="mm-road" style={{ left: (1910 / WORLD_W) * 100 + '%', width: (90 / WORLD_W) * 100 + '%' }} />
        <div className="mm-me" style={{ left: (g.pos.x / WORLD_W) * 100 + '%', top: (g.pos.y / WORLD_H) * 100 + '%' }} title="You" />
      </div>
      <ul className="dir-list">{places.map(p => <li key={p}><button onClick={() => goTo(p)}><b>{PLACE_INFO[p].name}</b><span>{PLACE_INFO[p].blurb}</span></button></li>)}</ul>
    </Modal>
  );
}
const pct = (r: { x: number; y: number; w: number; h: number }) => ({ left: (r.x / WORLD_W) * 100 + '%', top: (r.y / WORLD_H) * 100 + '%', width: (r.w / WORLD_W) * 100 + '%', height: (r.h / WORLD_H) * 100 + '%' });

function JobBoardPanel() {
  const g = useGame();
  return (
    <Modal title="Job board" sub="Entry jobs open now · no admission needed" icon="📋" wide>
      {JOBS.map(j => { const acts = j.tasks.filter(t => !t.optional).map(t => t.action); const main = acts.sort((a, b) => acts.filter(x => x === b).length - acts.filter(x => x === a).length)[0]; const fit = fitFor(main, g.typeMain, g.typeShadow); return (
        <div key={j.id} className="card"><div className="card-head"><b>{j.title}</b><Coin n={j.salary} /><span className="muted">/shift</span></div>
          <p className="small muted">{BUILDINGS.find(b => b.id === j.place)!.name} · {j.department}</p>
          <div className="row between"><span className={'fit-chip fit-' + fit}>Likely {FIT_FEEL[fit].replace('Felt ', '')} for you</span><button className="btn small ghost" onClick={() => goTo(j.place)}>Show me the way</button></div>
        </div>
      ); })}
      <div className="card muted"><b>At company receptions:</b> Oakline Bank and Bytehive Labs list more roles. They need rank, lessons or a phone or laptop.</div>
    </Modal>
  );
}

function RestPanel({ spot }: { spot: string }) {
  const g = useGame(); g.ensureDay();
  const left = 3 - g.daily.rest;
  const rest = () => {
    const s = useGame.getState();
    if (s.daily.rest >= 3) return;
    const got = s.addEnergy(8); useGame.setState(st => ({ daily: { ...st.daily, rest: st.daily.rest + 1 } }));
    s.toast(`You sit, breathe and watch the pond: +${Math.round(got)} energy`, 'good'); s.flag('recovered');
  };
  return (
    <Modal title={spot} sub="Unity Park" icon="🌳">
      <p>A quiet bench under the trees. Resting is free, but your body only takes so much in a day.</p>
      <button className="btn primary" disabled={left <= 0} onClick={rest}>{left > 0 ? `Rest a while (+⚡8) · ${left} left today` : 'Rested enough today'}</button>
      <p className="hint">The real recharge is coming back tomorrow. Energy refills by itself while you're away.</p>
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
        <div className="situation">{TRIVIA[i].q}</div>
        <div className="choices">{TRIVIA[i].o.map((o, k) => <button key={k} className={'choice' + (picked !== null ? (k === TRIVIA[i].a ? ' right' : k === picked ? ' wrong' : '') : '')} disabled={picked !== null} onClick={() => { setPicked(k); if (k === TRIVIA[i].a) setScore(score + 1); }}>{o}</button>)}</div>
        {picked !== null && <div className="row end"><button className="btn primary" onClick={() => { setPicked(null); setI(i + 1); }}>Next</button></div>}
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
      <div className="row end"><button className="btn primary" onClick={() => goTo('mall')}>Show me the phone shop</button></div>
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
