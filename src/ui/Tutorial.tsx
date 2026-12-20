import { useEffect, useLayoutEffect, useState } from 'react';
import { useGame } from '../game/store';
import { useHud } from '../game/hud';
import { useShift } from '../game/shift';
import { CITY } from '../game/scenes/city';
import { SCHOOL } from '../game/scenes/interiors';
import { NPCS } from '../game/data/npcs';
import { Portrait } from './common';
import { sfx } from '../game/sfx';
import type { Anim } from '../game/iso/sprites';

/**
 * Tutorial kit (Whiteout-style): a small set of step types played as story moments in the world.
 *  talk     coach dialogue with an animated portrait; the world is paused behind a tap-to-continue blocker
 *  go       a hand points at a place in the world (with an edge arrow when it is off screen)
 *  tap      a spotlight dims everything except one button, with a tapping finger on it
 *  gesture  a hand shows the gesture to use (drag to walk, pinch to zoom)
 * Each step waits for the real action, then hands control back.
 */
type S = ReturnType<typeof useGame.getState>;
type Mood = 'happy' | 'point' | 'think' | 'proud';
interface Step {
  kind: 'talk' | 'go' | 'tap' | 'gesture';
  text: string;
  title?: string;
  mood?: Mood;
  spot?: string;                 // data-tour target for a spotlight
  gesture?: 'drag' | 'pinch';
  done?: (s: S) => boolean;
  waypoint?: () => { x: number; y: number; label: string; scene?: string } | null;
}

const pad = (scene: typeof CITY, id: string, label: string) => () => { const p = scene.pads.find(p => p.id === id)!; return { x: p.x + (p.w ?? 1.2) / 2, y: p.y + (p.d ?? 1.2) / 2, label, scene: scene.id }; };
const MOOD: Record<Mood, { emoji: string; anim: Anim }> = {
  happy: { emoji: '😄', anim: 'wave' },
  point: { emoji: '👉', anim: 'talk' },
  think: { emoji: '🤔', anim: 'talk' },
  proud: { emoji: '🎉', anim: 'cheer' },
};

export const TOUR: Step[] = [
  { kind: 'talk', mood: 'happy', text: 'Welcome to Career Arena! I\'m Tobi, final year at Compass University. I\'ll show you around.' },
  { kind: 'talk', mood: 'point', spot: 'energy', text: 'This is your energy. Every job costs some. Work that fits how you\'re wired costs less, and food, rest and friends fill it back up.' },
  { kind: 'gesture', gesture: 'drag', title: 'Walk over to me', text: 'Drag anywhere, tap the ground, or use W A S D.', done: s => !!s.flags.tut_walk, waypoint: () => ({ x: 23.6, y: 24.6, label: 'Tobi', scene: 'city' }) },
  { kind: 'go', title: 'Say hello', text: 'When "Talk to Tobi" pops up, tap it or press E.', done: s => !!s.flags.met_tobi },
  { kind: 'tap', spot: 'zoom', title: 'See the whole city', text: 'Zoom out with these buttons, a pinch, or your mouse wheel.', done: () => useHud.getState().zoomed },
  { kind: 'talk', mood: 'think', text: 'Your first goal is a phone. That takes coins, and coins take work. Lagoonview College on the west side is hiring today.' },
  { kind: 'go', title: 'Go to Lagoonview College', text: 'Follow the hand and step on the purple door.', done: s => s.scene === 'school' || !!s.flags.took_job, waypoint: pad(CITY, 'door_school', 'Lagoonview College') },
  { kind: 'go', title: 'Get hired', text: 'Stand on a yellow Apply spot at reception until it fills.', done: s => !!s.flags.took_job, waypoint: pad(SCHOOL, 'apply_security', 'Apply here') },
  { kind: 'talk', mood: 'proud', text: 'You\'re hired! Work spots now show a bubble. Stand on one to work. People will come up with questions, and your answers earn stars.' },
  { kind: 'go', title: 'Work your shift', text: 'Stand on the work spots with a bubble until the shift bar is full.', done: () => !!useShift.getState().shift?.done || !!useGame.getState().flags.first_shift },
  { kind: 'go', title: 'Collect your pay and clock out', text: 'Walk over the green pay bubble, then stand on the purple Clock out spot.', done: s => !!s.flags.first_shift, waypoint: pad(SCHOOL, 'clock_school', 'Clock out') },
  { kind: 'talk', mood: 'proud', spot: 'next', text: 'That\'s your first day done! The Next button always shows your next goal. Tap it and I\'ll point the way.' },
];

const advance = () => { const st = useGame.getState(); const n = st.tutorial + 1; useGame.setState({ tutorial: n >= TOUR.length ? -1 : n }); if (n >= TOUR.length) useHud.getState().setWaypoint(null); };

function useRect(sel?: string) {
  const [r, setR] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    if (!sel) { setR(null); return; }
    let raf = 0;
    const tick = () => { const el = document.querySelector(`[data-tour="${sel}"]`); const b = el?.getBoundingClientRect() ?? null; setR(p => (p && b && p.x === b.x && p.y === b.y && p.width === b.width ? p : b)); raf = requestAnimationFrame(tick); };
    tick(); return () => cancelAnimationFrame(raf);
  }, [sel]);
  return r;
}

export default function Tutorial() {
  const g = useGame();
  const step = g.tutorial;
  const s = TOUR[step];
  const rect = useRect(s?.spot);
  const tobi = NPCS.find(n => n.id === 'tobi')!;
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!s) return;
    const wp = s.waypoint?.(); useHud.getState().setWaypoint(wp ?? null);
    setShown(0); sfx.open();
  }, [step]);
  // typewriter for coach lines
  useEffect(() => {
    if (!s || s.kind !== 'talk' || shown >= s.text.length) return;
    const id = setTimeout(() => { setShown(n => Math.min(s.text.length, n + 2)); if (shown % 6 === 0) sfx.type(); }, 18);
    return () => clearTimeout(id);
  }, [shown, step]);
  useEffect(() => { const id = setInterval(() => { const st = useGame.getState(); const cur = TOUR[st.tutorial]; if (cur?.done?.(st)) { sfx.success(); advance(); } }, 400); return () => clearInterval(id); }, []);
  useEffect(() => {
    if (!s || s.kind !== 'talk') return;
    const k = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); next(); } };
    window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true);
  });

  if (step < 0 || !s) return null;
  const skip = () => { useGame.setState({ tutorial: -1 }); useHud.getState().setWaypoint(null); sfx.close(); };
  const next = () => { if (shown < s.text.length) { setShown(s.text.length); return; } sfx.tap(); advance(); };
  const mood = MOOD[s.mood ?? 'happy'];

  const spot = rect && (
    <>
      <div className="tut-spot" style={{ left: rect.left - 8, top: rect.top - 8, width: rect.width + 16, height: rect.height + 16 }} />
      <div className="tut-finger" style={{ left: rect.left + rect.width / 2, top: rect.bottom + 4 }}>👆</div>
    </>
  );

  if (s.kind === 'talk') return (
    <div className="tut-block" onPointerDown={e => { e.stopPropagation(); next(); }}>
      {spot}
      <div className="tut-talk" role="dialog" aria-live="polite">
        <div className="tut-coach">
          <Portrait look={tobi.look} size={118} anim={mood.anim} live />
          <span className="tut-mood" key={step}>{mood.emoji}</span>
        </div>
        <div className="tut-say">
          <b>Tobi</b>
          <p>{s.text.slice(0, shown)}<span className="tut-caret" /></p>
          <small>{shown < s.text.length ? 'Tap to skip' : 'Tap to continue ▸'}</small>
        </div>
      </div>
      <button className="tut-skip" onPointerDown={e => { e.stopPropagation(); skip(); }}>Skip tutorial</button>
    </div>
  );

  return (
    <>
      {spot}
      {s.kind === 'gesture' && <div className={'tut-gesture ' + s.gesture} aria-hidden><span className="hand">👆</span><span className="trail" /></div>}
      <div className="tut-goal" role="status">
        <Portrait look={tobi.look} size={44} anim="talk" />
        <div>
          <b>{s.title}</b>
          <p>{s.text}</p>
        </div>
        <button className="tut-skip inline" onClick={skip}>Skip</button>
      </div>
    </>
  );
}
