import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { readOnboarding } from '../../game/store';
import { isMuted, setMuted } from '../../game/sfx';
import { engine, Mover } from '../core/engine';
import { guideAt, mountGuide } from '../core/guide';
import { loadModels } from '../core/models';
import { loadPeople3D } from '../core/person';
import { PLAYERS } from '../game/cast';
import { getOut, getTown } from '../game/life';
import { MAX_LOST, STAR_AT, useShift3 } from '../game/shift';
import { startStory } from '../game/story';
import { LEVEL_NAMES, LEVELS, levelOf, naira, useG, useUI } from '../game/state';
import Sheets, { Ico } from './Sheets';
import './g3.css';

// Handle for tests: step the world by hand with ?manual.
(window as unknown as { __g3: unknown }).__g3 = { engine, guideAt, useG, useUI, useShift3 };

export default function Game3D() {
  const host = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null); const [ready, setReady] = useState(false); const [err, setErr] = useState(''); const created = useG(s => s.created);
  useEffect(() => {
    let live = true; engine.auto = !new URLSearchParams(location.search).has('manual');
    Promise.all([loadPeople3D(), loadModels(), document.fonts?.load('800 20px Figtree').catch(() => null)]).then(() => { if (!live) return; engine.mount(host.current!, layer.current!); mountGuide(layer.current!); setReady(true); }).catch(e => { console.error(e); setErr('The 3D world could not load. Check your connection and try again.'); });
    return () => { live = false; if (engine.renderer) engine.unmount(); };
  }, []);
  useEffect(() => { // the title screen looks over the town
    if (!ready) return; if (created) { startStory(); return; }
    const t = getTown(); engine.player ??= new Mover(PLAYERS[0].look, { x: 0, z: 0 }, t.nav); engine.setLevel(t, { x: -12, z: 0 }); engine.player.p.group.visible = false; engine.player.locked = true; engine.frozen = true;
    engine.focus = () => new THREE.Vector3(Math.sin(engine.time * 0.05) * 26, 1, 2 + Math.cos(engine.time * 0.07) * 10); engine.focusDist = 46; return () => { engine.scene.remove(engine.player.p.group); engine.frozen = false; };
  }, [ready, created]);
  return <div className="g3"><div ref={host} className="g3-host" /><div ref={layer} className="g3-layer" />
    {err ? <div className="g3-load"><p>{err}</p><button className="g3-btn" onClick={() => location.reload()}>Try again</button></div> : !ready ? <div className="g3-load"><div className="g3-spin" /><p>Building the town...</p></div> : created ? <Play /> : <Start />}
  </div>;
}

function Start() {
  const [look, setLook] = useState(0); const [name, setName] = useState(() => readOnboarding()?.first ?? '');
  return <div className="g3-start"><div className="g3-startcard"><img src="/onboarding/assets/iplace-logo.png" alt="" onError={e => (e.currentTarget.style.display = 'none')} /><h1>Career Arena</h1><p>One good day. Then find the work that lets you live like that.</p>
    <div className="g3-pick" role="radiogroup" aria-label="Choose your character">{PLAYERS.map((p, i) => <button key={p.name} role="radio" aria-checked={i === look} aria-label={p.tag} className={i === look ? 'on' : ''} onClick={() => setLook(i)}><img src={engine.portrait(p.look)} alt="" /></button>)}</div>
    <form onSubmit={e => { e.preventDefault(); useG.setState({ look, name: name.trim() || PLAYERS[look].name, created: true }); }}><input aria-label="Your name" placeholder="Your name" maxLength={16} value={name} onChange={e => setName(e.target.value)} /><button className="g3-btn" type="submit">Start</button></form></div></div>;
}

function Play() {
  const scene = useUI(s => s.scene); const fade = useUI(s => s.fade); const sheet = useUI(s => s.sheet); const line = useUI(s => s.line); const shift = useShift3(s => s.on); const busy = !!sheet || !!line;
  return <>
    {shift ? <ShiftHud /> : <><Status /><GoalBox /></>}<Side />{!busy && <Prompt />}<HoldRing />{!busy && !fade && <Stick />}{!busy && scene === 'town' && <Drive />}<Talk /><Sheets /><Banners />
    <div className={'g3-fade' + (fade !== null ? ' on' : '')}><p>{fade}</p></div>
  </>;
}
function Status() {
  const g = useG(); const lv = levelOf(g.rep); const lo = LEVELS[lv - 1], hi = LEVELS[lv] ?? lo + 1; const near = useUI(s => s.compass);
  return <div className="g3-status"><img src={engine.portrait(PLAYERS[g.look].look)} alt="" /><div><div className="g3-name1"><b>{g.name}</b><span>Level {lv} · {LEVEL_NAMES[lv - 1]}</span></div><div className="g3-bar"><i style={{ width: `${Math.min(100, ((g.rep - lo) / (hi - lo)) * 100)}%` }} /></div>
    <div className={'g3-energy' + (g.energy < 20 ? ' low' : near && g.energy < 100 ? ' up' : '')}><Ico n="bolt" s={18} /><div className="g3-bar"><i style={{ width: `${g.energy}%` }} /></div><b>{Math.round(g.energy)}</b></div>
    <div className="g3-purse"><span><Ico n="money" s={18} />{naira(g.money)}</span>{g.food > 0 && <span><Ico n="food" s={18} />{g.food}</span>}{!!near && g.energy < 100 && g.chapter !== 'drain' && <em>Good company</em>}</div></div></div>;
}
function GoalBox() { const goal = useUI(s => s.goal); if (!goal) return null; return <div className="g3-goal"><b>{goal.title}</b>{goal.items.map(i => <div key={i.text} className={i.of && i.done! >= i.of ? 'done' : ''}><span>{i.text}</span>{i.done !== undefined && <em>{i.done}{i.of ? ` / ${i.of}` : ''}</em>}</div>)}</div>; }
function Side() {
  const [m, setM] = useState(isMuted()); const open = useUI(s => s.open); const quit = useShift3(s => (s.on ? s.quit : null));
  return <div className="g3-side"><button aria-label="Zoom in" onClick={() => engine.setZoom(engine.zoom * 0.85)}>+</button><button aria-label="Zoom out" onClick={() => engine.setZoom(engine.zoom * 1.18)}>−</button><button aria-label={m ? 'Turn sound on' : 'Turn sound off'} onClick={() => { setMuted(!m); setM(!m); }}>{m ? <svg viewBox="0 0 24 24" width="20"><path fill="currentColor" d="M4 9v6h4l6 5V4L8 9z" /><path stroke="currentColor" strokeWidth="2.2" d="m17 9 5 6m0-6-5 6" /></svg> : <svg viewBox="0 0 24 24" width="20"><path fill="currentColor" d="M4 9v6h4l6 5V4L8 9z" /><path stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" d="M17 8.5c2 2 2 5 0 7m2.5-9.5c3.5 3.5 3.5 8.5 0 12" /></svg>}</button>{quit ? <button aria-label="End this shift" onClick={quit}>×</button> : <button aria-label="Help" onClick={() => open({ kind: 'help' })}>?</button>}</div>;
}
function Prompt() { const p = useUI(s => s.prompt); const car = useUI(s => s.scene) === 'town' && !!engine.vehicle; if (!p) return null; return <button className={'g3-prompt' + (car ? ' up' : '')} onClick={p.act}><kbd>E</kbd>{p.label}</button>; }
function Drive() { const [on, setOn] = useState(false); useEffect(() => { const t = setInterval(() => setOn(!!engine.vehicle), 150); return () => clearInterval(t); }, []); return on ? <button className="g3-prompt dark" onClick={() => { getOut(); setOn(false); }}>Get out of the car</button> : null; }
function HoldRing() { const h = useUI(s => s.hold); if (!h) return null; return <div className="g3-hold"><span>{h.label}</span><div className="g3-bar"><i style={{ width: `${h.t * 100}%` }} /></div></div>; }
function Banners() { const b = useUI(s => s.banners); return <div className="g3-banners" role="status">{b.map(x => <div key={x.id}><b>{x.title}</b>{x.sub && <span>{x.sub}</span>}</div>)}</div>; }
function Talk() {
  const l = useUI(s => s.line); useEffect(() => { if (!l) return; const f = (e: KeyboardEvent) => { if (l.next && (e.key === ' ' || e.key === 'Enter' || e.key === 'e')) { e.preventDefault(); e.stopPropagation(); l.next(); } else if (l.pick && /^[1-4]$/.test(e.key) && +e.key <= l.choices!.length) l.pick(+e.key - 1); }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, [l]);
  if (!l) return null; return <div className="g3-talk" onClick={l.next}><div className="g3-line">{l.face && <img src={l.face} alt="" />}<div className="g3-say"><b>{l.who}</b><p>{l.text}</p>{l.choices ? <div className="g3-choices">{l.choices.map((c, i) => <button key={c} onClick={e => { e.stopPropagation(); l.pick!(i); }}>{c}</button>)}</div> : <button className="g3-next" onClick={e => { e.stopPropagation(); l.next!(); }}>Continue</button>}</div></div></div>;
}
function Stick() {
  const [k, setK] = useState<{ x: number; y: number } | null>(null); const r = useRef<HTMLDivElement>(null); useEffect(() => () => { engine.stick = { x: 0, y: 0 }; }, []);
  const mv = (e: React.PointerEvent) => { const b = r.current!.getBoundingClientRect(); let x = (e.clientX - b.left - b.width / 2) / (b.width / 2), y = (e.clientY - b.top - b.height / 2) / (b.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } setK({ x, y }); engine.stick = { x, y }; }; const up = () => { setK(null); engine.stick = { x: 0, y: 0 }; };
  return <div ref={r} className="g3-stick" onPointerDown={e => { r.current!.setPointerCapture(e.pointerId); mv(e); }} onPointerMove={e => k && mv(e)} onPointerUp={up} onPointerCancel={up}><i style={{ transform: `translate(${(k?.x ?? 0) * 34}px, ${(k?.y ?? 0) * 34}px)` }} /></div>;
}
function ShiftHud() {
  const s = useShift3(); const g = useG(); const f = s.points / s.max; const ICON: Record<string, string> = { form: 'form', book: 'book', draft: 'draft', notes: 'notes', script: 'script', marked: 'marked', broken: 'broken', tablet: 'tablet' };
  return <><div className="g3-top"><div className="g3-clock" style={{ '--t': Math.min(1, s.t / s.total) } as React.CSSProperties} aria-hidden="true" /><div className="g3-score"><div className="g3-bar"><i style={{ width: `${f * 100}%` }} /></div>{STAR_AT.map(a => <span key={a} className={f >= a ? 'on' : ''} style={{ left: `${a * 100}%` }}>★</span>)}</div><div className="g3-lives" aria-label={`${s.lost} walked out of ${MAX_LOST}`}>{Array.from({ length: MAX_LOST }, (_, i) => <span key={i} className={i < MAX_LOST - s.lost ? 'on' : ''}><Ico n="heart" s={20} /></span>)}</div><small>{s.left} to serve</small></div>
    <div className="g3-tray"><div className={'g3-energy v' + (g.energy < 20 ? ' low' : '')}><Ico n="bolt" s={20} /><b>{Math.round(g.energy)}</b><div className="g3-bar"><i style={{ width: `${g.energy}%` }} /></div></div>{Array.from({ length: s.slots }, (_, i) => <span key={i}>{s.tray[i] && <Ico n={ICON[s.tray[i]]} s={34} />}</span>)}</div></>;
}
