import { useEffect } from 'react';
import { useGame } from '../game/store';
import { useHud } from '../game/hud';
import { useShift } from '../game/shift';
import { CITY } from '../game/scenes/city';
import { SCHOOL } from '../game/scenes/interiors';

type S = ReturnType<typeof useGame.getState>;
interface Step { title: string; body: string; tour?: string; done?: (s: S) => boolean; waypoint?: () => { x: number; y: number; label: string; scene?: string } | null }

const pad = (scene: typeof CITY, id: string, label: string) => () => { const p = scene.pads.find(p => p.id === id)!; return { x: p.x + (p.w ?? 1.2) / 2, y: p.y + (p.d ?? 1.2) / 2, label, scene: scene.id }; };

/** Coach-mark tutorial: each step points at something and waits for the real action. */
export const TOUR: Step[] = [
  { title: 'Walk over to Tobi', body: 'Use W A S D or the arrow keys, click the ground, or drag the joystick on a phone. Tobi is standing right by the fountain.', done: s => !!s.flags.tut_walk, waypoint: () => ({ x: 23.6, y: 24.6, label: 'Tobi', scene: 'city' }) },
  { title: 'Say hello', body: 'You meet people by walking up to them. When "Talk to Tobi" appears, press it or hit E.', done: s => !!s.flags.met_tobi },
  { title: 'Watch your energy', body: 'Everything you do costs energy. Work that fits how you\'re wired costs less. Eat, rest and spend time with people to refill it.', tour: 'energy' },
  { title: 'Zoom out and look around', body: 'Scroll, pinch, or use the – and + buttons to see the whole city. The bar at the top jumps you to any area.', tour: 'zoom', done: () => useHud.getState().zoomed },
  { title: 'Go to Lagoonview College', body: 'Walk to the school on the west side and step onto the purple door pad to go in.', done: s => s.scene === 'school' || !!s.flags.took_job, waypoint: pad(CITY, 'door_school', 'Lagoonview College') },
  { title: 'Get hired', body: 'Inside, stand on a yellow "Apply" pad at reception until it fills. No admission needed for entry jobs.', done: s => !!s.flags.took_job, waypoint: pad(SCHOOL, 'apply_security', 'Apply here') },
  { title: 'Work your shift', body: 'Stand on the yellow work pads. Serve the queue at the gate, carry the register to the office, follow the patrol markers. Every so often you\'ll need to make a call.', done: () => !!useShift.getState().shift?.done || !!useGame.getState().flags.first_shift },
  { title: 'Collect your pay and clock out', body: 'Walk over the green pay tray to pocket your coins, then stand on the purple "Clock out" pad to see how the work felt.', done: s => !!s.flags.first_shift, waypoint: pad(SCHOOL, 'clock_school', 'Clock out') },
  { title: 'You\'re on your own now', body: 'Your missions list shows what\'s next: refuel, try another job, and save up for a phone at Eko Shopping Plaza. Compass University stays locked until your admission comes through.' },
];

export default function Tutorial() {
  const g = useGame();
  const step = g.tutorial;
  const s = TOUR[step];
  useEffect(() => {
    if (!s) return;
    const wp = s.waypoint?.(); useHud.getState().setWaypoint(wp ?? null);
    const el = s.tour ? document.querySelector(`[data-tour="${s.tour}"]`) : null;
    el?.classList.add('tour-glow');
    return () => el?.classList.remove('tour-glow');
  }, [step]);
  useEffect(() => { if (s?.done && s.done(g)) useGame.setState({ tutorial: step + 1 }); });
  useEffect(() => { const id = setInterval(() => { const st = useGame.getState(); const cur = TOUR[st.tutorial]; if (cur?.done?.(st)) useGame.setState({ tutorial: st.tutorial + 1 }); }, 400); return () => clearInterval(id); }, []);
  if (step < 0 || !s) return null;
  const last = step === TOUR.length - 1;
  return (
    <div className="coach" role="status">
      <div className="coach-top"><span>Step {step + 1} of {TOUR.length}</span><button className="link-btn small" onClick={() => { useGame.setState({ tutorial: -1 }); useHud.getState().setWaypoint(null); }}>Skip tutorial</button></div>
      <b>{s.title}</b>
      <p>{s.body}</p>
      <div className="coach-dots">{TOUR.map((_, i) => <i key={i} className={i < step ? 'done' : i === step ? 'on' : ''} />)}</div>
      {(!s.done || last) && <div className="row end"><button className="btn small primary" onClick={() => useGame.setState({ tutorial: last ? -1 : step + 1 })}>{last ? 'Let\'s go' : 'Next'}</button></div>}
    </div>
  );
}
