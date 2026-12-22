import { useEffect, useRef, useState } from 'react';
import { useGame } from '../game/store';
import { useHud } from '../game/hud';
import { useShift } from '../game/shift';
import { MISSIONS } from '../game/data/missions';
import { SCENES } from '../game/scenes';
import { CITY } from '../game/scenes/city';
import { jobById } from '../game/data/jobs';
import Decision from './Decision';
import { NPCS } from '../game/data/npcs';
import { Portrait } from './common';
import Tutorial from './Tutorial';
import { sfx } from '../game/sfx';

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
        <div className="hud-right">
          <CoinPill coins={g.coins} />
          <button className={'icon-btn' + (checkedIn ? '' : ' glow')} onClick={() => g.setPanel({ kind: 'checkin' })} aria-label="Daily energy check-in">🔥{g.streak > 0 && <b className="badge soft">{g.streak}</b>}</button>
          <button className="icon-btn" onClick={() => g.setPanel({ kind: 'phone' })} aria-label="Phone">📱{g.unread > 0 && <b className="badge">{g.unread}</b>}</button>
          <button className="icon-btn" onClick={() => g.setPanel({ kind: 'missions' })} aria-label="Missions">🎯</button>
          <button className="icon-btn" onClick={() => g.setPanel({ kind: 'settings' })} aria-label="Settings">⚙️</button>
        </div>
      </div>

      {g.tutorial >= 0 && <Tutorial />}
      {(g.tutorial < 0 || g.tutorial >= 10) && <MissionTracker />}
      <ShiftBar />
      {g.profile.admission !== 'admitted' && !g.admittedPreview && <div className="admission-tag" title="Lessons and promotions unlock when Compass University admits you">🎓 Admission under review</div>}
      {low && <div className="low-banner">{g.energy < 1 ? 'Out of energy. Eat, rest on a bench, sit with people at the Cafe, or come back later.' : 'Energy is low. Refuel before more work.'}</div>}
      <BottomCards />
      <Decision />
      <FloorBar />
      <TapMenu />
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
        <button className="fb-btn wide" onClick={() => setOpen(o => !o)} aria-expanded={open} title={sc.name + ' · jump to'}><span>{scene === 'city' ? '🏙️' : '🚪'}</span><span className="fb-name">{sc.name}</span><span className="fb-caret">▾</span></button>
        {open && (
          <div className="fb-drop">
            <small>Jump to</small>
            {sc.areas.map(a => <button key={a.name} onClick={() => go(a.x, a.y)}><span>{a.icon}</span>{a.name}</button>)}
            {scene !== 'city' && <button onClick={() => go(0, 0, 'city')}><span>🏙️</span>Back to the city</button>}
            <span className="fb-drop-sep" />
            <button className="fb-reset" onClick={() => { if (window.confirm('Start over? This clears your character and all progress on this device.')) { useGame.getState().reset(); location.reload(); } }}><span>↺</span>Start over</button>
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

const MISSION_ICON: Record<string, string> = { m1: '👋', m2: '📱', m3: '💼', m4: '🛡️', m5: '🍲', m6: '🛋️', m7: '🔁', m8: '🔥', m9: '🎓', m10: '📲' };
/** Whiteout-style "next step" button: always shows the next goal and points the way when tapped. */
function MissionTracker() {
  const g = useGame(); const mission = MISSIONS.find(m => !g.flags[m.flag]);
  const [open, setOpen] = useState(false);
  const [pulse, setPulse] = useState(false);
  useEffect(() => { setPulse(true); const t = setTimeout(() => setPulse(false), 1400); return () => clearTimeout(t); }, [mission?.id]);
  if (!mission) return <div className="nextstep done" data-tour="next"><span className="ns-icon">✅</span><div className="ns-text"><small>Chapter 1 complete</small><b>Keep growing your rank</b></div></div>;
  const guide = () => {
    sfx.tap();
    if (mission.npc) { const n = NPCS.find(n => n.id === mission.npc); const spot = CITY.npcs.find(s => s.id === mission.npc); if (n && spot) { useHud.getState().setWaypoint({ x: spot.x, y: spot.y, label: n.name, scene: 'city' }); if (g.scene === 'city') useHud.setState({ jump: { x: spot.x, y: spot.y } }); } }
    else if (mission.place) { const door = CITY.pads.find(p => p.id === 'door_' + mission.place) ?? CITY.pads.find(p => p.id === (mission.place === 'park' ? 'rest_p2' : '')); if (door) { useHud.getState().setWaypoint({ x: door.x + 0.6, y: door.y + 0.6, label: mission.title, scene: 'city' }); if (g.scene === 'city') useHud.setState({ jump: { x: door.x + 0.6, y: door.y + 0.6 } }); } }
    else setOpen(o => !o);
  };
  return (
    <div className={'nextstep' + (pulse ? ' pulse' : '')} data-tour="next">
      <button className="ns-main" onClick={guide} aria-label={'Next: ' + mission.title}>
        <span className="ns-icon">{MISSION_ICON[mission.id] ?? '🎯'}<i className="ns-dot" /></span>
        <span className="ns-text"><small>Next</small><b>{mission.title}</b></span>
        <span className="ns-go">Go ▸</span>
      </button>
      <button className="ns-more" onClick={() => { sfx.tap(); setOpen(o => !o); }} aria-label="Details">{open ? '–' : 'i'}</button>
      {open && <div className="ns-detail"><p>{mission.hint}</p><div className="ns-rewards">{mission.xp > 0 && <span>⭐ {mission.xp} XP</span>}{mission.coins > 0 && <span><i className="coin" /> {mission.coins}</span>}</div></div>}
    </div>
  );
}

/** Buttons around a tapped building (positioned by the world loop). */
function TapMenu() {
  const m = useHud(s => s.tapMenu);
  const [info, setInfo] = useState(false);
  useEffect(() => setInfo(false), [m?.name]);
  if (!m) return null;
  const act = (a: string) => { sfx.tap(); window.dispatchEvent(new CustomEvent('arena:tapmenu', { detail: a })); };
  return (
    <div id="tapmenu" className="tapmenu">
      <div className="tm-inner">
        <div className="tm-name">{m.name}</div>
        <div className="tm-btns">
          <button className="tm-btn go" onClick={() => act('go')}><span>🚶</span>Go in</button>
          <button className="tm-btn" onClick={() => { sfx.tap(); setInfo(i => !i); }}><span>ℹ️</span>Inside</button>
          <button className="tm-btn x" onClick={() => act('close')} aria-label="Close"><span>✕</span></button>
        </div>
        {info && <ul className="tm-info">{m.inside.map(a => <li key={a}>{a}</li>)}</ul>}
      </div>
    </div>
  );
}

/** Coin total that counts up and bumps when flying coins land. */
function CoinPill({ coins }: { coins: number }) {
  const [shown, setShown] = useState(coins);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (shown === coins) return;
    const id = requestAnimationFrame(() => setShown(v => { const d = coins - v; const step = Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) / 12)); return Math.abs(d) <= Math.abs(step) ? coins : v + step; }));
    return () => cancelAnimationFrame(id);
  }, [shown, coins]);
  useEffect(() => { const on = () => setBump(b => b + 1); window.addEventListener('arena:land', on); return () => window.removeEventListener('arena:land', on); }, []);
  return <span className={'pill coins' + (bump ? ' bump' : '')} key={bump} data-tour="coins" title="Coins"><i className="coin" />{shown.toLocaleString()}</span>;
}

function ShiftBar() {
  const sh = useShift(s => s.shift); const carry = useShift(s => s.carry); const route = useShift(s => s.route);
  if (!sh) return null;
  return (
    <div className="shiftbar">
      <b>{jobById(sh.jobId).title}</b>
      <div className="progress"><div style={{ width: (sh.units / sh.goal) * 100 + '%' }} /></div>
      <span>{sh.units}/{sh.goal}{sh.done ? ' · done! clock out' : ''}</span>
      {sh.stars > 0 && <span className="stars">★ {sh.stars}</span>}
      {carry && <span className="chip">Carrying {carry.n}</span>}
      {route && <span className="chip">Patrol: marker {route.idx + 1}</span>}
    </div>
  );
}

function BottomCards() {
  const card = useHud(s => s.card);
  const feedback = useShift(s => s.feedback);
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
