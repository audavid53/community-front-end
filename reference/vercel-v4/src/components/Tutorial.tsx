// Newcomer tutorial: a short welcome (name + character), then five guided steps that
// have you meet the guide and play the core work loop. Each step highlights a
// `data-tour` anchor and waits for the real action.
import { useEffect, useRef, useState } from 'react';
import type { AvatarLook, Profile } from '../../shared/types';
import { call, socket } from '../lib/socket';
import { useStore, type Tab } from '../lib/store';
import { currentWorld } from '../world/WorldView';
import { AvatarEditor, AvatarFull } from './AvatarEditor';
import { Button, Icon, Modal } from './ui';

type State = ReturnType<typeof useStore.getState>;

interface Step {
  tab: Tab;
  title: string;
  body: string;
  /** data-tour anchors to highlight; the first visible one wins. */
  targets: string[];
  /** Finished when this returns true. Steps without it advance with a Next button. */
  done?: (s: State, me: Profile) => boolean;
  help?: { label: string; run: () => void };
}

export const GUIDE_ID = 'bot-guide';

// Five steps, SoWork-style: meet the guide standing beside you, then the core work loop.
export const TOUR: Step[] = [
  {
    tab: 'arena',
    title: 'Walk over to Guide Kemi',
    body: 'Click the floor or use W A S D to walk. Kemi is standing right next to you.',
    targets: [],
    done: (s) => !!s.flags.metGuide,
  },
  {
    tab: 'arena',
    title: 'Say hello',
    body: 'You meet people by passing by them. When their card appears, press Talk to start a conversation.',
    targets: ['guide-card', 'person-card'],
    done: (_s, me) => !!me.quests.sayHi,
  },
  {
    tab: 'arena',
    title: 'Get a job',
    body: 'Open Jobs and apply for a role you can deliver on time (green). Companies only hire while they have a free desk.',
    targets: ['tab-jobs', 'rail-jobs'],
    done: (_s, me) => !!me.job,
    help: { label: 'Open Jobs', run: () => useStore.getState().setWorkPanel({ open: true, tab: 'jobs' }) },
  },
  {
    tab: 'arena',
    title: 'Sit at your desk and work',
    body: 'Work only counts while you’re seated. Start a task and stay put: leaving pauses the work but not the deadline, and late work lowers your reputation.',
    targets: ['desk-ready', 'task-hud', 'my-job'],
    done: (s) => !!s.flags.taskStarted,
    help: { label: 'Go to my desk', run: () => currentWorld.current?.walkToDesk('job') },
  },
  {
    tab: 'arena',
    title: 'Let Autopilot keep working',
    body: 'Turn on Autopilot before you leave: it works through today’s tasks for you. Tap your avatar for reputation and speed — upskill with your team to work faster.',
    targets: ['act-auto'],
    done: (_s, me) => !!me.autoMode,
  },
];

export function Tutorial() {
  const open = useStore((state) => state.tutorialOpen);
  const me = useStore((state) => state.me);
  if (!me) return null;
  return (
    <>
      {open && <Welcome key={me.id} />}
      <Tour />
    </>
  );
}

/** First sign-in: pick a name and character, then the tour starts. */
function Welcome() {
  const me = useStore((state) => state.me)!;
  const [name, setName] = useState(me.name === 'New Fellow' ? '' : me.name),
    [look, setLook] = useState<AvatarLook>(me.avatar),
    [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  async function enter(tour: boolean) {
    setSaving(true);
    const result = await call('profile:update', { name, avatar: look });
    setSaving(false);
    if (result.error) return setError(result.error);
    socket.emit('tutorial:done');
    const s = useStore.getState();
    s.setTour({ active: tour, step: 0 });
    s.setTutorialOpen(false);
    s.setTab('arena');
  }
  return (
    <Modal open width={460} label="Welcome to Community" onClose={me.tutorialDone ? () => useStore.getState().setTutorialOpen(false) : undefined}>
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          enter(true);
        }}
      >
        <div className="flex items-center gap-4">
          <div className="flex h-28 w-24 shrink-0 items-end justify-center rounded-lg bg-primary-soft">
            <AvatarFull look={look} size={104} />
          </div>
          <div>
            <h2 className="text-title">Welcome to the Arena</h2>
            <p className="mt-1 text-caption text-text-secondary">Get hired, work, and grow your career with others.</p>
          </div>
        </div>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} aria-label="Your name" placeholder="Your name" className="w-full rounded-md border border-line px-3 py-2" />
        <AvatarEditor value={look} onChange={setLook} />
        {error && (
          <p role="alert" className="text-caption text-danger">
            {error}
          </p>
        )}
        <Button type="submit" disabled={!name.trim() || saving} trailing="arrow_forward">
          {saving ? 'Joining…' : 'Enter the Arena'}
        </Button>
        <button type="button" disabled={!name.trim() || saving} onClick={() => enter(false)} className="text-caption font-bold text-text-tertiary hover:text-ink disabled:opacity-50">
          Skip the tutorial
        </button>
      </form>
    </Modal>
  );
}

function visibleTarget(names: string[]): HTMLElement | null {
  for (const name of names) {
    for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
    }
  }
  return null;
}

function Tour() {
  const tour = useStore((s) => s.tour);
  const tutorialOpen = useStore((s) => s.tutorialOpen);
  const tab = useStore((s) => s.tab);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [cheer, setCheer] = useState(false);
  const [modal, setModal] = useState(false);
  const scrolled = useRef(-1);
  const step = TOUR[tour.step];
  const active = tour.active && !!step && !tutorialOpen;

  // watch for the step's action and keep the highlight on its anchor
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      const s = useStore.getState();
      // step aside while a dialog (interview, join, …) is open
      setModal(!!document.querySelector('[aria-modal="true"]'));
      const el = s.tab === step.tab ? visibleTarget(step.targets) : visibleTarget([`nav-${step.tab}`]);
      const r = el?.getBoundingClientRect() ?? null;
      // bring the step's target on screen once (e.g. the mission card below the training room)
      if (el && r && scrolled.current !== tour.step && (r.top < 56 || r.bottom > window.innerHeight)) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (el) scrolled.current = tour.step;
      setRect(r);
      if (s.me && step.done?.(s, s.me)) {
        clearInterval(id);
        setCheer(true);
        setTimeout(() => {
          setCheer(false);
          s.setTour({ active: tour.step + 1 < TOUR.length, step: tour.step + 1 });
        }, 900);
      }
    }, 400);
    return () => clearInterval(id);
  }, [active, step, tour.step]);

  if (!active || modal) return null;
  const go =(n: number) => useStore.getState().setTour({ active: n < TOUR.length, step: Math.max(0, n) });
  const wrongTab = tab !== step.tab;
  return (
    <>
      {rect && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[90] rounded-lg border-2 border-primary shadow-[0_0_0_4px_rgba(92,106,214,0.25)] transition-all duration-150"
          style={{ left: rect.left - 4, top: rect.top - 4, width: rect.width + 8, height: rect.height + 8 }}
        >
          <span className="absolute -inset-1 animate-ping rounded-lg border-2 border-primary/40" />
        </div>
      )}
      <div
        role="dialog"
        aria-label="Tutorial"
        className="fixed inset-x-2 bottom-[118px] z-[95] rounded-lg border border-primary-ring bg-white p-3 shadow-lift md:inset-x-auto md:bottom-[68px] md:left-4 md:w-[316px] lg:left-[232px]"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold text-primary">
            Tutorial · {tour.step + 1} of {TOUR.length}
          </p>
          <button onClick={() => go(TOUR.length)} className="text-[11px] font-bold text-text-tertiary hover:text-ink">
            End tutorial
          </button>
        </div>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-locked">
          <div className="h-full bg-primary transition-all" style={{ width: `${((tour.step + (cheer ? 1 : 0)) / TOUR.length) * 100}%` }} />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-label font-bold">
          {cheer && <Icon name="check_circle" filled size={18} className="text-success" />}
          {step.title}
        </p>
        <p className="mt-1 text-caption text-text-secondary">{step.body}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {wrongTab ? (
            <Button className="!min-h-8 !px-3 !py-1 !text-caption" onClick={() => useStore.getState().setTab(step.tab)}>
              Go to {step.tab === 'arena' ? 'the Arena' : step.tab === 'upskill' ? 'Team Upskill' : 'Chat'}
            </Button>
          ) : step.help ? (
            <Button className="!min-h-8 !px-3 !py-1 !text-caption" variant="outline" onClick={step.help.run}>
              {step.help.label}
            </Button>
          ) : null}
          {!step.done && (
            <Button className="!min-h-8 !px-3 !py-1 !text-caption" onClick={() => go(tour.step + 1)}>
              Got it
            </Button>
          )}
          <span className="flex-1" />
          {tour.step > 0 && (
            <button onClick={() => go(tour.step - 1)} className="text-[11px] font-bold text-text-tertiary hover:text-ink">
              Back
            </button>
          )}
          {step.done && (
            <button onClick={() => go(tour.step + 1)} className="text-[11px] font-bold text-text-tertiary hover:text-ink">
              {tour.step + 1 < TOUR.length ? 'Skip step' : 'Finish'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
