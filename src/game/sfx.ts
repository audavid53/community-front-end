/**
 * Small synthesised sound kit (WebAudio, no files). Every visible change gets a sound:
 * screens opening and closing, taps, coins landing, success and fail, footsteps per surface.
 * Muted until the first user gesture (browser rule) and when the player turns sound off.
 */
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem('arena.mute') === '1';

function ctx() {
  if (!ac) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ac = new AC(); master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
  }
  if (ac.state === 'suspended') void ac.resume();
  return ac;
}
window.addEventListener('pointerdown', () => ctx(), { once: true });
window.addEventListener('keydown', () => ctx(), { once: true });

export const isMuted = () => muted;
export function setMuted(m: boolean) { muted = m; localStorage.setItem('arena.mute', m ? '1' : '0'); }

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; at?: number; slide?: number; attack?: number } = {}) {
  const a = ctx(); if (!a || muted || !master) return;
  const t0 = a.currentTime + (opts.at ?? 0);
  const o = a.createOscillator(); const g = a.createGain();
  o.type = opts.type ?? 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opts.slide), t0 + dur);
  const v = opts.vol ?? 0.25;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + (opts.attack ?? 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur: number, opts: { vol?: number; at?: number; freq?: number; q?: number } = {}) {
  const a = ctx(); if (!a || muted || !master) return;
  const t0 = a.currentTime + (opts.at ?? 0);
  const n = Math.floor(a.sampleRate * dur); const buf = a.createBuffer(1, n, a.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(); s.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = opts.freq ?? 1200; f.Q.value = opts.q ?? 1.2;
  const g = a.createGain(); g.gain.value = opts.vol ?? 0.2;
  s.connect(f); f.connect(g); g.connect(master); s.start(t0);
}

export type Surface = 'wood' | 'tile' | 'stone' | 'grass';
let lastStep = 0;
export const sfx = {
  tap: () => tone(880, 0.06, { type: 'triangle', vol: 0.18 }),
  open: () => { tone(520, 0.09, { type: 'triangle', vol: 0.18, slide: 1.6 }); tone(780, 0.12, { type: 'sine', vol: 0.12, at: 0.05, slide: 1.3 }); },
  close: () => { tone(700, 0.09, { type: 'triangle', vol: 0.15, slide: 0.6 }); },
  coin: (i = 0) => { tone(1320 + (i % 4) * 90, 0.07, { type: 'square', vol: 0.06, at: i * 0.045 }); tone(1980 + (i % 4) * 120, 0.12, { type: 'sine', vol: 0.08, at: i * 0.045 + 0.03 }); },
  success: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.16, at: i * 0.07 })); },
  fail: () => { tone(300, 0.18, { type: 'sawtooth', vol: 0.08, slide: 0.6 }); tone(220, 0.22, { type: 'sawtooth', vol: 0.06, at: 0.1, slide: 0.6 }); },
  pop: () => tone(600, 0.08, { type: 'sine', vol: 0.16, slide: 2 }),
  work: () => noise(0.06, { vol: 0.12, freq: 2400, q: 2 }),
  levelUp: () => { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.24, { type: 'triangle', vol: 0.14, at: i * 0.06 })); },
  type: () => tone(1400 + Math.random() * 300, 0.025, { type: 'square', vol: 0.025 }),
  door: () => { noise(0.18, { vol: 0.16, freq: 500, q: 0.8 }); tone(180, 0.2, { type: 'sine', vol: 0.12, slide: 0.7 }); },
  step: (surface: Surface) => {
    const now = performance.now(); if (now - lastStep < 230) return; lastStep = now;
    const f = surface === 'wood' ? 700 : surface === 'tile' ? 2200 : surface === 'grass' ? 3200 : 1500;
    noise(0.05, { vol: surface === 'grass' ? 0.05 : 0.07, freq: f, q: surface === 'tile' ? 3 : 1.4 });
  },
};
