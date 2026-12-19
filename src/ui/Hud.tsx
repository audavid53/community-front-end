import { useEffect, useRef, useState } from 'react';
import { useGame } from '../game/store';
import { useHud } from '../game/hud';
import { useShift } from '../game/shift';
import { MISSIONS } from '../game/data/missions';
import { SCENES } from '../game/scenes';
import { CITY } from '../game/scenes/city';
import { jobById } from '../game/data/jobs';
import { answerChoice } from '../game/play';
import { NPCS } from '../game/data/npcs';
import { Portrait } from './common';
import Tutorial from './Tutorial';

export default function Hud() {
  const g = useGame();
  const near = useHud(s => s.near);
  const fade = useHud(s => s.fade);
  const requestInteract = useHud(s => s.requestInteract);
  const max = g.maxEnergy();
  const pct = Math.max(0, Math.min(100, (g.energy / max) * 100));
  const rank = g.rank();
  const checkedIn = g.lastCheckin === new Date().toLocaleDateString('en-CA');
  const low = g.energy < 15;
  const secsToNext = Math.ceil((1 - (g.energy % 1)) * 360 / g.previewSpeed);

  return (
    <>
      <div className="hud-top">
        <button className="me-card" onClick={() => g.setPanel({ kind: 'profile' })} aria-label="Open your profile">
          <Portrait look={{ ...g.look, outfit: g.outfit }} size={46} />
          <div className="me-info">
            <div className="me-name">{g.profile.first} <span className="rank-pill">{rank.name}</span></div>
            <div className={'energy' + (low ? ' low' : '')} data-tour="energy"><div className="energy-fill" style={{ width: pct + '%' }} /><span>⚡ {Math.floor(g.energy)}/{max}</span></div>
            {g.energy < max && <div className="regen">+1 in {secsToNext >= 60 ? Math.ceil(secsToNext / 60) + ' min' : secsToNext + 's'}</div>}
          </div>
        </button>
        <FloorBar />
        <div className="hud-right">
          <span className="pill coins" data-tour="coins" title="Coins"><i className="coin" />{g.coins.toLocaleString()}</span>
          <button className={'icon-btn' + (checkedIn ? '' : ' glow')} onClick={() => g.setPanel({ kind: 'checkin' })} aria-label="Daily energy check-in">🔥{g.streak > 0 && <b className="badge soft">{g.streak}</b>}</button>
          <button className="icon-btn" onClick={() => g.setPanel({ kind: 'phone' })} aria-label="Phone">📱{g.unread > 0 && <b className="badge">{g.unread}</b>}</button>
          <button className="icon-btn" onClick={() => g.setPanel({ kind: 'missions' })} aria-label="Missions">🎯</button>
          <button className="icon-btn" onClick={() => g.setPanel({ kind: 'settings' })} aria-label="Settings">⚙️</button>
        </div>
      </div>

      {g.tutorial >= 0 ? <Tutorial /> : <MissionTracker />}
      <ShiftBar />
      {g.profile.admission !== 'admitted' && !g.admittedPreview && <div className="admission-tag" title="Lessons and promotions unlock when Compass University admits you">🎓 Admission under review</div>}
      {low && <div className="low-banner">{g.energy < 1 ? 'Out of energy. Eat, rest on a bench, sit with people at the Cafe, or come back later.' : 'Energy is low. Refuel before more work.'}</div>}
      <BottomCards />
      {near && <button className="prompt" onClick={requestInteract}><kbd>E</kbd>{near.label}</button>}
      <Toasts />
      <Joystick />
      <div className="fade" style={{ opacity: fade }} />
    </>
  );
}

function FloorBar() {
  const scene = useGame(s => s.scene);
  const zoom = useHud(s => s.zoom);
  const setZoom = useHud(s => s.setZoom);
  const [open, setOpen] = useState(false);
  const sc = SCENES[scene];
  const go = (x: number, y: number, to?: string) => {
    setOpen(false);
    if (to && to !== scene) window.dispatchEvent(new CustomEvent('arena:teleport', { detail: { x, y, scene: to } }));
    else useHud.setState({ jump: { x, y } });
  };
  return (
    <div className="floorbar">
      <div className="fb-menu">
        <button className="fb-btn wide" onClick={() => setOpen(o => !o)} aria-expanded={open}><span>{scene === 'city' ? '🏙️' : '🚪'}</span><span className="fb-name">{sc.name}</span><span>▾</span></button>
        {open && (
          <div className="fb-drop">
            <small>Jump to</small>
            {sc.areas.map(a => <button key={a.name} onClick={() => go(a.x, a.y)}><span>{a.icon}</span>{a.name}</button>)}
            {scene !== 'city' && <button onClick={() => go(0, 0, 'city')}><span>🏙️</span>Back to the city</button>}
          </div>
        )}
      </div>
      <span className="fb-sep" />
      <div className="fb-zoom" data-tour="zoom">
        <button className="fb-btn" onClick={() => setZoom(zoom / 1.25)} aria-label="Zoom out">−</button>
        <button className="fb-btn" onClick={() => setZoom(scene === 'city' ? 0.55 : 0.8)} aria-label="Overview" title="Overview">⤢</button>
        <button className="fb-btn" onClick={() => setZoom(zoom * 1.25)} aria-label="Zoom in">+</button>
      </div>
      <span className="fb-sep" />
      <button className="fb-btn" onClick={() => useGame.getState().setPanel({ kind: 'map' })} aria-label="City map">🗺️</button>
    </div>
  );
}

function MissionTracker() {
  const g = useGame(); const mission = MISSIONS.find(m => !g.flags[m.flag]);
  const [open, setOpen] = useState(true);
  if (!mission) return <div className="tracker"><div className="tracker-title">✅ Chapter 1 complete</div><div className="tracker-hint">Keep earning, check in daily and grow your rank. Chapter 2 opens with admission.</div></div>;
  const guide = () => {
    if (mission.npc) { const n = NPCS.find(n => n.id === mission.npc); const spot = CITY.npcs.find(s => s.id === mission.npc); if (n && spot) useHud.getState().setWaypoint({ x: spot.x, y: spot.y, label: n.name, scene: 'city' }); }
    else if (mission.place) { const door = CITY.pads.find(p => p.id === 'door_' + mission.place) ?? CITY.pads.find(p => p.id === (mission.place === 'park' ? 'rest_p2' : '')); if (door) useHud.getState().setWaypoint({ x: door.x + 0.6, y: door.y + 0.6, label: mission.title, scene: 'city' }); }
  };
  return (
    <div className={'tracker' + (open ? '' : ' closed')}>
      <button className="tracker-head" onClick={() => setOpen(o => !o)}><span>Chapter 1 · Get connected</span><span>{open ? '–' : '+'}</span></button>
      {open && <><div className="tracker-title">🎯 {mission.title}</div><div className="tracker-hint">{mission.hint}</div>{(mission.npc || mission.place) && <button className="link-btn" onClick={guide}>Show me the way →</button>}</>}
    </div>
  );
}

function ShiftBar() {
  const sh = useShift(s => s.shift); const carry = useShift(s => s.carry); const route = useShift(s => s.route);
  if (!sh) return null;
  return (
    <div className="shiftbar">
      <b>{jobById(sh.jobId).title}</b>
      <div className="progress"><div style={{ width: (sh.units / sh.goal) * 100 + '%' }} /></div>
      <span>{sh.units}/{sh.goal}{sh.done ? ' · done! clock out' : ''}</span>
      {carry && <span className="chip">Carrying {carry.n}</span>}
      {route && <span className="chip">Patrol: marker {route.idx + 1}</span>}
    </div>
  );
}

function BottomCards() {
  const card = useHud(s => s.card);
  const choice = useShift(s => s.choice);
  const feedback = useShift(s => s.feedback);
  const scene = useGame(s => s.scene);
  const shiftJob = useShift(s => s.shift?.jobId);
  if (choice && shiftJob && jobById(shiftJob).place === scene) return (
    <div className="choice-card">
      <small>{jobById(useShift.getState().shift?.jobId ?? 'security').tasks.find(t => t.id === choice.task)?.title}</small>
      <b>{choice.sit.text}</b>
      <div className="choices">{choice.sit.choices.map((c, i) => <button key={i} className="choice" onClick={() => answerChoice(i)}><span>{c.label}</span>{c.energy > 0 && <span className="choice-meta">⚡ more effort</span>}</button>)}</div>
    </div>
  );
  return (
    <>
      {feedback && <div className="feedback-pop">{feedback}</div>}
      {card && (
        <div className={'zone-card tone-' + (card.tone ?? 'info')}>
          <b>{card.title}</b>
          {card.body && <p>{card.body}</p>}
          {card.lines && <ul>{card.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
          {card.progress !== undefined && <div className="progress"><div style={{ width: Math.min(100, card.progress * 100) + '%' }} /></div>}
        </div>
      )}
    </>
  );
}

function Toasts() {
  const toasts = useGame(s => s.toasts);
  return <div className="toasts" aria-live="polite">{toasts.map(t => <div key={t.id} className={'toast ' + (t.tone ?? 'info')}>{t.text}</div>)}</div>;
}

function Joystick() {
  const [touch, setTouch] = useState(false);
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  useEffect(() => { setTouch(matchMedia('(pointer: coarse)').matches); }, []);
  if (!touch) return null;
  const input = useHud.getState().input;
  const move = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy), m = r.width / 2 - 14;
    if (d > m) { dx = dx / d * m; dy = dy / d * m; }
    setKnob({ x: dx, y: dy });
    input.jx = Math.abs(dx) > 6 ? dx / m : 0; input.jy = Math.abs(dy) > 6 ? dy / m : 0;
  };
  const end = () => { setKnob({ x: 0, y: 0 }); input.jx = 0; input.jy = 0; };
  return (
    <div ref={base} className="joystick" onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); move(e); }} onPointerMove={e => { if (e.buttons || e.pointerType === 'touch') move(e); }} onPointerUp={end} onPointerCancel={end}>
      <div className="knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
