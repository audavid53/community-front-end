// Floating Arena controls: the Work bar (jobs, people, rooms) on the left, map
// navigation on the right, and the action bar (join, break, autopilot, your stats)
// in the bottom-right corner — SoWork-style overlays that leave the map visible.
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { COMPANIES, JOBS, RANKS, REPUTATION, TASK_ENERGY_COST, rankProgress, workSpeed, type Job } from '../../shared/game';
import { tasksLeftToday } from '../../shared/career';
import type { Zone } from '../../shared/map';
import type { Employment } from '../../shared/types';
import { call } from '../lib/socket';
import { useStore } from '../lib/store';
import type { WorldApi } from '../world/WorldView';
import { RoomsList } from './ArenaControls';
import { SkillStats, ToolKit } from './CareerKit';
import { clock, EnergyMeter, JobBoard, useTasksLeft } from './Jobs';
import { AvatarBadge, Button, Coin, Icon, Modal, Progress } from './ui';
import { AvatarFull } from './AvatarEditor';

type Api = MutableRefObject<WorldApi | null>;
type PanelTab = 'jobs' | 'people' | 'rooms';

const company = (id: string) => COMPANIES.find((c) => c.id === id)!;
const jobOf = (e: Employment | null | undefined) => (e ? JOBS.find((j) => j.id === e.jobId) : undefined);

// ---------------- left: Work bar ----------------

export function WorkPanel({ api, zone, simple, onApply, onGig, onStart }: { api: Api; zone: Zone | undefined; simple: boolean; onApply: (job: Job) => void; onGig: (job: Job) => void; onStart: (kind: 'job' | 'gig') => void }) {
  const panel = useStore((s) => s.workPanel);
  // leave room for the tutorial card underneath
  const touring = useStore((s) => s.tour.active);
  const setPanel = useStore((s) => s.setWorkPanel);
  const tabs: { id: PanelTab; icon: string; label: string }[] = [
    { id: 'jobs', icon: 'work', label: 'Jobs' },
    { id: 'people', icon: 'group', label: 'Friends' },
    ...(simple ? [{ id: 'rooms' as const, icon: 'schema', label: 'Rooms' }] : []),
  ];
  const tab = !simple && panel.tab === 'rooms' ? 'jobs' : panel.tab;
  // entering Simplified view shows the room list, like SoWork's schematic dashboard
  useEffect(() => {
    if (simple) useStore.getState().setWorkPanel({ tab: 'rooms' });
  }, [simple]);

  if (!panel.open)
    return (
      <div className="absolute left-2 top-2 z-20 flex flex-col gap-0.5 rounded-[12px] border border-line bg-white p-1 shadow-pop" data-tour="work-rail">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setPanel({ open: true, tab: t.id })} title={t.label} aria-label={`Open ${t.label}`} data-tour={`rail-${t.id}`} className="flex h-9 w-9 flex-col items-center justify-center rounded-[9px] text-primary hover:bg-primary-soft">
            <Icon name={t.icon} size={18} />
            <span className="text-[9px] font-bold leading-none">{t.label}</span>
          </button>
        ))}
      </div>
    );

  return (
    <aside className={'absolute left-2 top-2 z-20 flex w-[min(300px,calc(100%-16px))] ' + (touring ? 'max-h-[calc(100%-230px)] md:max-h-[calc(100%-250px)]' : 'max-h-[calc(100%-72px)]') + ' flex-col overflow-hidden rounded-lg border border-line bg-white shadow-pop'} aria-label="Work, people and rooms" data-tour="work-panel">
      <div className="flex items-center gap-1 border-b border-line p-1.5">
        <div className="flex flex-1 gap-0.5 rounded-full bg-panel p-0.5" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setPanel({ tab: t.id })}
              data-tour={`tab-${t.id}`}
              className={'flex flex-1 items-center justify-center gap-1 rounded-full py-1 text-[11px] font-bold ' + (tab === t.id ? 'bg-white text-primary shadow-card' : 'text-text-secondary')}
            >
              <Icon name={t.icon} size={15} />
              {t.label}
            </button>
          ))}
        </div>
        <button onClick={() => setPanel({ open: false })} aria-label="Collapse panel" title="Collapse" className="flex h-7 w-7 items-center justify-center rounded text-text-secondary hover:bg-panel">
          <Icon name="left_panel_close" size={18} />
        </button>
      </div>
      <div className="scroll-thin flex-1 overflow-y-auto p-2.5">
        {tab === 'jobs' && (
          <div className="space-y-3">
            <MyWork api={api} onStart={onStart} />
            <JobBoard onApply={onApply} onGig={onGig} />
          </div>
        )}
        {tab === 'people' && <PeopleList />}
        {tab === 'rooms' && <RoomsList zone={zone} api={api} />}
      </div>
    </aside>
  );
}

function MyWork({ api, onStart }: { api: Api; onStart: (kind: 'job' | 'gig') => void }) {
  const me = useStore((s) => s.me)!;
  const shift = useStore((s) => s.shift);
  const seated = useStore((s) => !!s.people[s.me?.id ?? '']?.seated);
  const jobLeft = useTasksLeft('job');
  const busy = !!shift && !shift.done;
  const card = (kind: 'job' | 'gig', e: Employment, left: number) => {
    const job = jobOf(e)!;
    const c = company(e.companyId);
    const speed = workSpeed(me.skills, job, me.energy);
    return (
      <div key={kind} className="rounded-md border border-primary-ring bg-primary-soft p-2.5" data-tour={`my-${kind}`}>
        <p className="text-[11px] font-bold text-primary">{kind === 'job' ? `Your role · ${c.name}` : `Gig for ${c.name} · Co-work Café`}</p>
        <p className="text-caption font-bold">{job.title}</p>
        <p className="mt-0.5 text-[11px] text-text-secondary">
          Desk {(e.seat ?? 0) + 1} · {kind === 'job' ? `${job.tasksPerDay - left}/${job.tasksPerDay} tasks today` : '1 task'} · {clock(job.deadlineSeconds)} deadline · x{speed.toFixed(2)}
        </p>
        {left === 0 && <p className="mt-1 text-[11px] font-bold text-success-ink">Today's tasks are done. New ones arrive tomorrow.</p>}
        <div className="mt-2 flex gap-1.5">
          <Button variant="white" className="!min-h-7 flex-1 !px-2 !py-1 !text-[11px]" icon="chair" onClick={() => api.current?.walkToDesk(kind)}>
            Go to desk
          </Button>
          <Button className="!min-h-7 flex-1 !px-2 !py-1 !text-[11px]" disabled={busy || left === 0 || !seated} onClick={() => onStart(kind)} title={seated ? '' : 'Sit at your desk first'}>
            Start task
          </Button>
        </div>
      </div>
    );
  };
  if (!me.job && !me.gig)
    return (
      <div className="rounded-md bg-panel p-2.5">
        <p className="text-caption font-bold">You're job hunting</p>
        <p className="mt-0.5 text-[11px] text-text-secondary">Receptions are open to visitors. Apply below — you'll walk to the Job Board Plaza first if you aren't there.</p>
        <Button variant="white" className="mt-2 !min-h-7 w-full !py-1 !text-[11px]" icon="signpost" onClick={() => api.current?.walkToZone('jobboard')}>
          Walk to the Job Board
        </Button>
      </div>
    );
  return (
    <div className="space-y-2">
      {me.job && card('job', me.job, jobLeft)}
      {me.gig && card('gig', me.gig, 1)}
    </div>
  );
}

/** Online count, then only your friends and team. Strangers are met by passing by them in the world. */
function PeopleList() {
  const me = useStore((s) => s.me)!;
  const people = useStore((s) => s.people);
  const team = useStore((s) => s.team?.team);
  const online = Object.values(people).filter((p) => p.online && p.room === 'arena').length + 1;
  const ids = [...new Set([...me.friends, ...(team?.members ?? [])])].filter((id) => id !== me.id && people[id]);
  const list = ids.map((id) => people[id]).sort((a, b) => Number(b.online) - Number(a.online));
  async function message(id: string) {
    const s = useStore.getState();
    const isFriend = me.friends.includes(id);
    const convoId = isFriend ? (await call<{ convoId: string }>('chat:openDm', { with: id })).convoId : team ? 'team:' + team.id : undefined;
    if (!convoId) return;
    s.openConvo(convoId);
    s.setTab('chat');
  }
  return (
    <div>
      <p className="flex items-center gap-1.5 text-caption font-bold">
        <span className="h-2 w-2 rounded-full bg-success" />
        {online} online in the Arena
      </p>
      <p className="mb-2 mt-1 text-[11px] text-text-secondary">Meet new people by walking past them and pressing Talk. Friends and teammates appear here.</p>
      <ul className="space-y-1">
        {list.map((person) => (
          <li key={person.id} className="flex items-center gap-2 rounded p-1.5 hover:bg-panel">
            <span className="relative">
              <AvatarBadge look={person.avatar} size={30} />
              <span className={'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ' + (person.online ? 'bg-success' : 'bg-locked')} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-caption font-bold">{person.name}</p>
              <p className="truncate text-[11px] text-text-tertiary">
                {[me.friends.includes(person.id) ? 'Friend' : '', team?.members.includes(person.id) ? 'Teammate' : ''].filter(Boolean).join(' · ')} · {person.online ? (person.seated ? 'At their desk' : person.status === 'break' ? 'On a break' : 'Online') : 'Offline'}
              </p>
            </div>
            <button onClick={() => message(person.id)} aria-label={`Message ${person.name}`} className="flex h-7 w-7 items-center justify-center rounded-full text-primary hover:bg-primary-soft">
              <Icon name="chat" size={16} />
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="rounded bg-panel p-2.5 text-caption text-text-secondary">No friends yet. Pass by someone in the Arena and press Add friend.</li>}
      </ul>
    </div>
  );
}

// ---------------- right: map navigation ----------------

export function NavRail({ api, simple, onSimple }: { api: Api; simple: boolean; onSimple: () => void }) {
  const item = (icon: string, label: string, action: () => void, pressed?: boolean, tour?: string) => (
    <button
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={action}
      data-tour={tour}
      className={'flex h-8 w-8 items-center justify-center rounded-[9px] ' + (pressed ? 'bg-primary text-white' : 'text-text-secondary hover:bg-panel')}
    >
      <Icon name={icon} size={18} />
    </button>
  );
  return (
    <nav className="absolute right-2 top-2 z-20 flex flex-col gap-0.5 rounded-[12px] border border-line bg-white p-1 shadow-pop" aria-label="Map navigation">
      {item('my_location', 'Find me', () => api.current?.recenter())}
      {item('add', 'Zoom in', () => api.current?.zoomBy(1.25))}
      {item('remove', 'Zoom out (far out switches to Simplified view)', () => api.current?.zoomBy(1 / 1.25))}
      <span className="mx-1 my-0.5 h-px bg-line" />
      {item(simple ? 'view_in_ar' : 'schema', simple ? 'Back to the full world' : 'Simplified view · faster travel', onSimple, simple, 'simplified')}
    </nav>
  );
}

// ---------------- bottom-right: action bar ----------------

export function ActionBar({ onBreak, onAutopilot }: { onBreak: () => void; onAutopilot: () => void }) {
  const me = useStore((s) => s.me)!;
  const joined = useStore((s) => s.joined);
  const breaking = useStore((s) => s.onBreak);
  const statsOpen = useStore((s) => s.statsOpen);
  const btn = 'flex h-11 min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-1.5 text-white/90 hover:bg-white/15';
  return (
    <div className="absolute bottom-2 right-2 z-30 flex items-center gap-0.5 rounded-[14px] bg-night/90 p-1 shadow-pop" role="toolbar" aria-label="Your actions">
      <button className={btn} onClick={() => useStore.getState().setJoinOpen(true)} data-tour="act-join" aria-label={joined ? 'Camera and microphone settings' : 'Join with camera'}>
        <span className="relative">
          <Icon name={joined?.camera ? 'videocam' : 'videocam_off'} size={18} />
          {joined && <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-accent" />}
        </span>
        <span className="text-[10px] font-bold leading-none">{joined ? 'Joined' : 'Join'}</span>
      </button>
      <button className={btn + (breaking ? ' bg-white/20' : '')} onClick={onBreak} aria-pressed={breaking} data-tour="act-break">
        <Icon name={breaking ? 'work' : 'local_cafe'} size={18} />
        <span className="text-[10px] font-bold leading-none">{breaking ? 'Back' : 'Break'}</span>
      </button>
      <button className={btn + (me.autoMode ? ' !bg-accent !text-night' : '')} onClick={onAutopilot} aria-pressed={!!me.autoMode} data-tour="act-auto" title="Autopilot walks you to your desk and works through today's tasks, even while you're away">
        <Icon name="smart_toy" size={18} filled={!!me.autoMode} />
        <span className="text-[10px] font-bold leading-none">{me.autoMode ? 'Auto on' : 'Auto off'}</span>
      </button>
      <button className={'ml-0.5 rounded-full p-0.5 ' + (statsOpen ? 'ring-2 ring-accent' : 'hover:ring-2 hover:ring-white/40')} onClick={() => useStore.getState().setStatsOpen(!statsOpen)} aria-label="Your stats" aria-expanded={statsOpen} data-tour="act-stats">
        <AvatarBadge look={me.avatar} size={36} />
      </button>
    </div>
  );
}

export function StatsPopover() {
  const me = useStore((s) => s.me)!;
  const open = useStore((s) => s.statsOpen);
  const dayMs = useStore((s) => s.dayMs);
  if (!open) return null;
  const rank = rankProgress(me.xp);
  const reputation = me.reputation ?? REPUTATION.start;
  const job = jobOf(me.job);
  const close = () => useStore.getState().setStatsOpen(false);
  return (
    <div className="absolute bottom-[60px] right-2 z-30 flex max-h-[calc(100%-120px)] w-[min(300px,calc(100%-16px))] flex-col overflow-hidden rounded-lg bg-white shadow-lift" role="dialog" aria-label="Your stats" data-tour="stats">
      <div className="flex items-center gap-2.5 border-b border-line p-3">
        <AvatarBadge look={me.avatar} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-label font-bold">{me.name}</p>
          <p className="text-[11px] text-text-tertiary">
            {rank.cur.name} · {me.job ? me.job.title : me.gig ? 'Gig worker' : 'Job hunting'}
          </p>
        </div>
        <button onClick={close} aria-label="Close stats" className="flex h-7 w-7 items-center justify-center rounded hover:bg-panel">
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="scroll-thin space-y-3 overflow-y-auto p-3">
        <div>
          <Progress value={rank.pct} height={6} />
          <p className="mt-1 flex justify-between text-[11px] text-text-tertiary">
            <span>{me.xp} XP</span>
            <span>{rank.next ? `Next: ${rank.next.name}` : 'Top rank'}</span>
          </p>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <Tile label="Coins">
            <span className="inline-flex items-center gap-0.5">
              <Coin size={13} />
              {me.coins}
            </span>
          </Tile>
          <Tile label="Speed">{job ? `x${workSpeed(me.skills, job, me.energy).toFixed(2)}` : '—'}</Tile>
          <Tile label="Tasks today">{job ? `${job.tasksPerDay - tasksLeftToday(me.job, 'job', dayMs)}/${job.tasksPerDay}` : '—'}</Tile>
        </div>
        <div>
          <p className="mb-1 flex justify-between text-[11px] font-bold">
            <span>Reputation</span>
            <span className={reputation < REPUTATION.fireBelow + 10 ? 'text-danger' : 'text-success-ink'}>{reputation}/100</span>
          </p>
          <div className="relative">
            <Progress value={reputation / 100} fill={reputation < REPUTATION.fireBelow + 10 ? 'bg-danger' : 'bg-success'} height={6} />
            <span className="absolute -top-0.5 h-2.5 w-0.5 bg-ink/60" style={{ left: `${REPUTATION.fireBelow}%` }} title={`Below ${REPUTATION.fireBelow} you're let go`} />
          </div>
          <p className="mt-1 text-[10px] text-text-tertiary">Late or partial deliveries lower it; below {REPUTATION.fireBelow} you're let go. On-time tasks and approved missions raise it.</p>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-bold">Energy</p>
          <EnergyMeter />
          <p className="mt-1 text-[10px] text-text-tertiary">Each task uses {TASK_ENERGY_COST}. Low energy slows you down — rest at the café.</p>
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-bold">Skills</p>
          <SkillStats />
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-bold">Tools</p>
          <ToolKit compact />
        </div>
        <Button className="!min-h-8 w-full !py-1 !text-caption" icon="school" onClick={() => { close(); useStore.getState().setTab('upskill'); }}>
          Upskill with your team
        </Button>
      </div>
    </div>
  );
}

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded border border-line bg-panel px-1 py-1.5">
      <p className="text-caption font-bold">{children}</p>
      <p className="text-[10px] text-text-tertiary">{label}</p>
    </div>
  );
}

// ---------------- Join: camera & microphone ----------------

/** SoWork-style pre-join check: preview your camera and mic before joining people nearby. */
export function JoinModal() {
  const open = useStore((s) => s.joinOpen);
  const me = useStore((s) => s.me);
  const joined = useStore((s) => s.joined);
  const [camera, setCamera] = useState(joined?.camera ?? true);
  const [mic, setMic] = useState(joined?.mic ?? true);
  const [state, setState] = useState<'idle' | 'asking' | 'ready' | 'blocked'>('idle');
  const [level, setLevel] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  useEffect(() => {
    if (!open) {
      stop();
      setState('idle');
    }
    return stop;
  }, [open]);
  // live microphone level so people can see their mic works
  useEffect(() => {
    const stream = streamRef.current;
    if (state !== 'ready' || !stream?.getAudioTracks().length) return;
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    let raf = 0;
    const loop = () => {
      analyser.getByteFrequencyData(data);
      setLevel(data.reduce((a, b) => a + b, 0) / data.length / 128);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      ctx.close();
    };
  }, [state]);
  useEffect(() => {
    streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = camera));
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = mic));
  }, [camera, mic, state]);

  const ask = async () => {
    setState('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      setState('ready');
      requestAnimationFrame(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      });
    } catch {
      setState('blocked');
    }
  };
  const close = () => useStore.getState().setJoinOpen(false);
  const join = () => {
    useStore.getState().setJoined({ camera: state === 'ready' && camera, mic: state === 'ready' && mic });
    useStore.getState().pushToast({ kind: 'info', text: 'You joined. People near you can see you are available to talk.' });
    close();
  };
  if (!me) return null;
  const toggle = (on: boolean, set: (v: boolean) => void, iconOn: string, iconOff: string, label: string) => (
    <button onClick={() => set(!on)} disabled={state !== 'ready'} aria-pressed={on} aria-label={label} className="flex h-10 w-10 items-center justify-center rounded-[12px] hover:bg-white/15 disabled:opacity-50">
      <Icon name={on ? iconOn : iconOff} size={20} className={on ? '' : 'text-[#F87171]'} />
    </button>
  );
  return (
    <Modal open={open} onClose={close} width={560} label="Join with camera and microphone">
      <div className="flex flex-col gap-4 p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-title">{joined ? 'Camera & microphone' : 'Join the Arena'}</h2>
            <p className="mt-0.5 text-caption text-text-secondary">Check your camera and mic. Talk with people when you walk up to them.</p>
          </div>
          <button aria-label="Close" onClick={close} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-[20px] bg-black">
          {state === 'ready' && camera ? (
            <video ref={videoRef} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-2 px-6 text-center text-caption text-white/80">
              <AvatarFull look={me.avatar} size={96} />
              {state === 'idle' && <span>Your browser will ask to use your camera and microphone.</span>}
              {state === 'asking' && <span>Waiting for permission…</span>}
              {state === 'blocked' && <span>Camera or microphone is blocked. Allow it from the address bar, or join without them.</span>}
              {state === 'ready' && !camera && <span>Your camera is off</span>}
            </div>
          )}
          {state === 'ready' && (
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-[14px] bg-night/90 p-1 text-white">
              {toggle(mic, setMic, 'mic', 'mic_off', mic ? 'Mute microphone' : 'Unmute microphone')}
              {toggle(camera, setCamera, 'videocam', 'videocam_off', camera ? 'Turn camera off' : 'Turn camera on')}
              <span className="mx-1 flex h-6 w-12 items-end gap-0.5" aria-hidden>
                {[0.15, 0.35, 0.55, 0.75, 0.95].map((t) => (
                  <span key={t} className={'w-1.5 flex-1 rounded-sm ' + (mic && level > t ? 'bg-accent' : 'bg-white/25')} style={{ height: `${30 + t * 70}%` }} />
                ))}
              </span>
            </div>
          )}
        </div>
        {state === 'ready' ? (
          <Button onClick={join} trailing="arrow_forward">
            {joined ? 'Save' : 'Join'}
          </Button>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="flex-1" icon="videocam" disabled={state === 'asking'} onClick={ask}>
              Allow camera & microphone
            </Button>
            <Button className="flex-1" variant="ghost" onClick={join}>
              Join without them
            </Button>
          </div>
        )}
        {joined && (
          <button onClick={() => { useStore.getState().setJoined(null); close(); }} className="text-caption font-bold text-danger">
            Leave call
          </button>
        )}
      </div>
    </Modal>
  );
}

// ---------------- Autopilot (client side) ----------------

/**
 * Online Autopilot: walks you to your desk (or the café when energy is low). The server
 * starts each task once you are seated, and keeps working while you're offline.
 */
export function useAutopilot(api: Api, zone: MutableRefObject<Zone | undefined>) {
  const resting = useRef(false);
  useEffect(() => {
    const id = setInterval(() => {
      const s = useStore.getState();
      const me = s.me;
      const world = api.current;
      if (!me?.autoMode || s.onBreak || !world || world.isWalking()) return;
      const seated = !!s.people[me.id]?.seated;
      const active = s.shift && !s.shift.done ? s.shift : null;
      if (active) {
        if (!seated) world.walkToDesk(active.kind);
        return;
      }
      const kind = tasksLeftToday(me.job, 'job', s.dayMs) > 0 ? 'job' : me.gig ? 'gig' : null;
      if (!kind) return;
      if (me.energy < TASK_ENERGY_COST || (resting.current && me.energy < 90)) {
        resting.current = true;
        if (zone.current?.kind !== 'cafe') world.walkToZone('cafe');
        return;
      }
      resting.current = false;
      if (!seated) world.walkToDesk(kind);
    }, 1000);
    return () => clearInterval(id);
  }, [api, zone]);
}

export async function toggleAutopilot() {
  const me = useStore.getState().me;
  if (!me) return;
  const on = !me.autoMode;
  const res = await call('auto:set', { on });
  const s = useStore.getState();
  if (res.error) return s.pushToast({ kind: 'warn', text: res.error });
  if (!on) return s.pushToast({ kind: 'info', text: 'Autopilot off. You are in control.' });
  const hasWork = tasksLeftToday(me.job, 'job', s.dayMs) > 0 || !!me.gig;
  s.setOnBreak(false);
  s.pushToast({ kind: 'info', text: hasWork ? 'Autopilot on: heading to your desk to work through today’s tasks.' : 'Autopilot on. It will work as soon as you have a job or gig with tasks left.' });
}
