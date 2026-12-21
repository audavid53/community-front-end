import { useMemo, useState } from 'react';
import { useGame, readOnboarding } from '../game/store';
import type { Look, TypeId } from '../game/types';
import { PLAYER_PRESETS } from '../game/data/looks';
import { CAREER_TYPES, typeById } from '../game/data/careerTypes';
import { FullBody } from './common';

type Step = 'welcome' | 'look' | 'main' | 'shadow' | 'prologue';

const PROLOGUE = [
  { art: '📜', title: 'Results day', text: 'WAEC results are out. You passed. Everyone at home is asking the same question: "So, which course? Which university?" You smile, but you don\'t really know.' },
  { art: '🏫', title: 'The application', text: 'You applied to Compass University. The reply says: "Application under review." Until it comes through, lessons stay locked. You can still walk the campus.' },
  { art: '🏙️', title: 'The Arena', text: 'Aunty says: "Don\'t sit at home. Go out, find work, see how the world works." You get on a danfo to Career Plaza with 200 coins in your pocket.' },
  { art: '⚡', title: 'One rule', text: 'Watch your energy. Work that fits how you\'re wired costs less. Work that doesn\'t drains you fast. Eat, rest and spend time with people to recharge. Your goal: earn enough for a phone, then build the life you want.' },
];

export default function Entry() {
  const ob = useMemo(() => readOnboarding(), []);
  const g = useGame();
  const [step, setStep] = useState<Step>('welcome');
  const [first, setFirst] = useState(ob?.first || g.profile.first || '');
  const [look, setLook] = useState<Look>(g.look.sprite ? g.look : { ...g.look, ...PLAYER_PRESETS[0] });
  const [main, setMain] = useState<TypeId | null>(null);
  const [shadow, setShadow] = useState<TypeId | null>(null);
  const [slide, setSlide] = useState(0);
  const set = (p: Partial<Look>) => setLook(l => ({ ...l, ...p }));

  const finish = () => {
    useGame.setState(s => ({
      created: true, prologueSeen: true, look, outfit: look.outfit, typeMain: main!, typeShadow: shadow!,
      profile: { ...s.profile, ...(ob ?? {}), first: first.trim() || 'Player' },
      lastTick: Date.now(),
    }));
    useGame.getState().toast('Find Tobi by the fountain. He\'ll show you around.', 'info');
  };

  return (
    <div className="entry">
      <div className="entry-bg" aria-hidden />
      <div className="entry-card">
        <img className="entry-logo" src="/onboarding/assets/iplace-logo.png" alt="iPlace Careers" />
        {step === 'welcome' && (
          <>
            <p className="eyebrow">Career Arena · test version</p>
            <h1>{ob?.first ? `Welcome, ${ob.first}.` : 'Welcome to the Career Arena.'}</h1>
            <p className="lead">{ob ? 'Your application to Compass University is in. While it\'s under review you can explore the city, take an entry-level job, earn coins and work towards your first phone.' : 'An open world where you find out what kind of work gives you energy, before you choose a course or a career.'}</p>
            {ob ? (
              <div className="admission-chip"><span className="dot" /> Admission: under review</div>
            ) : (
              <p className="hint">New players start in the admission onboarding. For a quick look you can skip straight in.</p>
            )}
            <div className="row gap">
              <button className="btn primary" onClick={() => setStep('look')}>{ob ? 'Create my character' : 'Skip and preview the Arena'}</button>
              {!ob && <a className="btn ghost" href="/onboarding/index.html">Start with the onboarding</a>}
            </div>
          </>
        )}

        {step === 'look' && (
          <div className="creator">
            <div className="creator-preview">
              <div className="preview-stage"><FullBody look={look} height={210} /></div>
              <label className="field">Name in the Arena<input value={first} maxLength={18} onChange={e => setFirst(e.target.value)} placeholder="Your first name" /></label>
            </div>
            <div className="creator-opts">
              <h2>Pick your character</h2>
              <div className="chips char-picks">{PLAYER_PRESETS.map(p => (
                <button key={p.sprite} className={look.sprite === p.sprite ? 'on' : ''} onClick={() => set({ sprite: p.sprite, body: p.body, skin: p.skin })}>{p.name}</button>
              ))}</div>
              <p className="hint">Wardrobe and work wear come later. For now you play as one of these four.</p>
              <div className="row end"><button className="btn primary" disabled={!first.trim()} onClick={() => setStep('main')}>Next: quick energy check</button></div>
            </div>
          </div>
        )}

        {(step === 'main' || step === 'shadow') && (
          <>
            <p className="eyebrow">Quick energy check · {step === 'main' ? '1 of 2' : '2 of 2'}</p>
            <h2>{step === 'main' ? 'Which of these would leave you buzzing, not tired?' : 'And which one comes second?'}</h2>
            <p className="hint">Go with your gut. This is a starting guess, not a label. The game tests it against how jobs actually feel.</p>
            <div className="type-grid">
              {CAREER_TYPES.filter(t => step === 'main' || t.id !== main).map(t => (
                <button key={t.id} className={'type-card' + ((step === 'main' ? main : shadow) === t.id ? ' on' : '')} style={{ ['--tc' as string]: t.color }} onClick={() => step === 'main' ? setMain(t.id) : setShadow(t.id)}>
                  <span className="type-pick">{t.pick}</span>
                </button>
              ))}
            </div>
            <div className="row between">
              <button className="btn ghost" onClick={() => setStep(step === 'main' ? 'look' : 'main')}>Back</button>
              {step === 'main'
                ? <button className="btn primary" disabled={!main} onClick={() => setStep('shadow')}>Next</button>
                : <button className="btn primary" disabled={!shadow} onClick={() => setStep('prologue')}>See my result</button>}
            </div>
          </>
        )}

        {step === 'prologue' && main && shadow && (
          slide === 0 ? (
            <>
              <p className="eyebrow">Your starting hypothesis</p>
              <h2>You might be <span style={{ color: typeById(main).color }}>{typeById(main).name}</span>, with a side of {typeById(shadow).name}.</h2>
              <p className="lead">{typeById(main).superpower}. In the Arena, tasks where you <b>{typeById(main).actionLabel.toLowerCase()}</b> should cost you less energy. Let's find out if that's true.</p>
              <p className="hint">This is a guess from two taps. Your shift reports and daily check-ins will show whether it holds up.</p>
              <div className="row end"><button className="btn primary" onClick={() => setSlide(1)}>Begin the story</button></div>
            </>
          ) : (
            <div className="prologue">
              <div className="prologue-art" aria-hidden>{PROLOGUE[slide - 1].art}</div>
              <p className="eyebrow">Prologue · {slide} of {PROLOGUE.length}</p>
              <h2>{PROLOGUE[slide - 1].title}</h2>
              <p className="lead">{PROLOGUE[slide - 1].text}</p>
              <div className="row between">
                <button className="btn ghost" onClick={finish}>Skip</button>
                {slide < PROLOGUE.length ? <button className="btn primary" onClick={() => setSlide(slide + 1)}>Next</button> : <button className="btn primary" onClick={finish}>Enter Career Plaza</button>}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
