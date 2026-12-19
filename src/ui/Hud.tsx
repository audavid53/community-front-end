import { useEffect, useRef, useState } from 'react';
import { useGame } from '../game/store';
import { useHud } from '../game/hud';
import { MISSIONS } from '../game/data/missions';
import { PLACE_INFO } from '../game/data/world';
import { NPCS } from '../game/data/npcs';
import { Portrait } from './common';

export default function Hud() {
  const g = useGame();
  const near = useHud(s => s.near);
  const setWaypoint = useHud(s => s.setWaypoint);
  const requestInteract = useHud(s => s.requestInteract);
  const max = g.maxEnergy();
  const pct = Math.max(0, Math.min(100, (g.energy / max) * 100));
  const rank = g.rank();
  const mission = MISSIONS.find(m => !g.flags[m.flag]);
  const checkedIn = g.lastCheckin === new Date().toLocaleDateString('en-CA');
  const [missionOpen, setMissionOpen] = useState(true);
  const low = g.energy < 20;
  const secsToNext = Math.ceil((1 - (g.energy % 1)) * 360 / g.previewSpeed);

  const guide = () => {
    if (!mission) return;
    if (mission.npc) { const n = NPCS.find(n => n.id === mission.npc)!; setWaypoint({ x: n.x, y: n.y, label: n.name }); }
    else if (mission.place) { const p = PLACE_INFO[mission.place]; setWaypoint({ x: p.x, y: p.y, label: p.name }); }
  };

  return (
    <>
      <div className="hud-top">
        <button className="me-card" onClick={() => g.setPanel({ kind: 'profile' })} aria-label="Open your profile">
          <Portrait look={{ ...g.look, outfit: g.outfit }} size={46} />
          <div className="me-info">
            <div className="me-name">{g.profile.first} <span className="rank-pill">{rank.name}</span></div>
            <div className={'energy' + (low ? ' low' : '')} title={`Energy ${Math.floor(g.energy)} of ${max}. +1 every ${Math.round(6 / g.previewSpeed * 10) / 10} min`}>
              <div className="energy-fill" style={{ width: pct + '%' }} />
              <span>⚡ {Math.floor(g.energy)}/{max}</span>
            </div>
            {g.energy < max && <div className="regen">+1 in {secsToNext >= 60 ? Math.ceil(secsToNext / 60) + ' min' : secsToNext + 's'}</div>}
          </div>
        </button>
        <div className="hud-right">
          <button className="pill coins" onClick={() => g.setPanel({ kind: 'place', place: 'mall' })} title="Coins. Tap to visit the shops."><i className="coin" />{g.coins.toLocaleString()}</button>
          <button className={'icon-btn' + (checkedIn ? '' : ' glow')} onClick={() => g.setPanel({ kind: 'checkin' })} aria-label="Daily energy check-in">🔥{g.streak > 0 && <b className="badge soft">{g.streak}</b>}</button>
          <button className="icon-btn" onClick={() => { g.setPanel({ kind: 'phone' }); }} aria-label="Phone">📱{g.unread > 0 && <b className="badge">{g.unread}</b>}</button>
          <button className="icon-btn" onClick={() => g.setPanel({ kind: 'missions' })} aria-label="Missions">🎯</button>
          <button className="icon-btn" onClick={() => g.setPanel({ kind: 'map' })} aria-label="Map">🗺️</button>
          <button className="icon-btn" onClick={() => g.setPanel({ kind: 'settings' })} aria-label="Settings">⚙️</button>
        </div>
      </div>

      {mission && (
        <div className={'tracker' + (missionOpen ? '' : ' closed')}>
          <button className="tracker-head" onClick={() => setMissionOpen(o => !o)}><span>Chapter 1 · Get connected</span><span>{missionOpen ? '–' : '+'}</span></button>
          {missionOpen && <>
            <div className="tracker-title">🎯 {mission.title}</div>
            <div className="tracker-hint">{mission.hint}</div>
            <button className="link-btn" onClick={guide}>Show me the way →</button>
          </>}
        </div>
      )}
      {!mission && <div className="tracker"><div className="tracker-title">✅ Chapter 1 complete</div><div className="tracker-hint">Keep earning, check in daily and grow your rank. Chapter 2 opens with admission.</div></div>}

      {g.profile.admission !== 'admitted' && !g.admittedPreview && <div className="admission-tag" title="Lessons and promotions unlock when Compass University admits you">🎓 Admission under review</div>}

      {low && <div className="low-banner">{g.energy < 1 ? 'You\'re out of energy. Eat, rest in the park, sit with people at the Cafe, or come back later.' : 'Energy is low. Refuel before your next shift.'}</div>}

      {near && <button className="prompt" onClick={requestInteract}><kbd>E</kbd>{near.label}</button>}

      <Toasts />
      <Joystick />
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
