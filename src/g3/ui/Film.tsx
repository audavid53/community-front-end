import { useEffect, useRef, useState } from 'react';
import { isMuted, setMuted, sfx } from '../../game/sfx';
import { beatAt, lengthOf } from '../film/text';

export const filmUrl = (n: 1 | 2, look: number) => `/assets/g3/film/${n}_${look}_${window.innerWidth / window.innerHeight < 0.8 ? 'tall' : 'wide'}`;

/** A recorded story film with live subtitles. A video plays smoothly even on a phone that struggles with 3D. */
export default function Film({ n, look, name, onDone }: { n: 1 | 2; look: number; name: string; onDone: () => void }) {
  const v = useRef<HTMLVideoElement>(null); const [t, setT] = useState(0); const [end, setEnd] = useState(false); const [bad, setBad] = useState(false); const [mute, setM] = useState(isMuted()); const [url] = useState(() => filmUrl(n, look)); const done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; v.current?.pause(); if (n === 1) onDone(); else setEnd(true); };
  useEffect(() => { const el = v.current; if (el) { el.muted = isMuted(); el.play().catch(() => { el.muted = true; el.play().catch(() => undefined); }); } }, []);
  useEffect(() => { // subtitles follow the picture; if the video can't load, the words still play over the first picture
    let last = performance.now(), own = 0; const id = setInterval(() => { const now = performance.now(); if (bad) { own += (now - last) / 1000; setT(own); if (own >= lengthOf(n)) finish(); } else if (v.current) setT(v.current.currentTime); last = now; }, 120); return () => clearInterval(id);
  }, [bad]); // eslint-disable-line react-hooks/exhaustive-deps
  const b = beatAt(n, t);
  return <div className="g3-film" style={{ backgroundImage: `url(${url}.jpg)` }}>
    {!bad && <video ref={v} src={url + '.mp4'} poster={url + '.jpg'} playsInline preload="auto" onEnded={finish} onError={() => setBad(true)} />}
    {!end && <><div className="g3-filmtop"><button onClick={() => { setMuted(!mute); setM(!mute); if (v.current) v.current.muted = !mute; }}>{mute ? 'Sound on' : 'Sound off'}</button><button onClick={() => { sfx.tap(); finish(); }}>Skip</button></div>
      {b?.text && <div className="g3-sub" key={b.text}><b>{b.who === 'You' ? name : b.who}</b><p>{b.text}</p></div>}
      <div className="g3-filmbar"><i style={{ width: `${Math.min(100, (t / lengthOf(n)) * 100)}%` }} /></div></>}
    {end && <div className="g3-filmend"><h2>Find the work that fits you</h2><p>Your first lesson is ready: how work is organised, and which of the eight types you are.</p><button className="g3-btn" onClick={() => { sfx.success(); onDone(); }}>Start learning</button></div>}
  </div>;
}
