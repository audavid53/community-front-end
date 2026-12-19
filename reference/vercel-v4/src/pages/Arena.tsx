import { useCallback, useEffect, useRef, useState } from 'react';
import { COMPANIES, JOBS, type Job } from '../../shared/game';
import { canAccessCompany, tasksLeftToday } from '../../shared/career';
import { ARENA, type Zone } from '../../shared/map';
import type { InterviewState, PublicPlayer, ShiftState } from '../../shared/types';
import { AvatarBadge, Button, Coin, Icon, Modal } from '../components/ui';
import { ChatThread, convoTitle } from '../components/ChatThread';
import { clock, InterviewModal, TaskHud } from '../components/Jobs';
import { ActionBar, JoinModal, NavRail, StatsPopover, toggleAutopilot, useAutopilot, WorkPanel } from '../components/ArenaHud';
import { call } from '../lib/socket';
import { useStore } from '../lib/store';
import { WorldView, type WorldApi } from '../world/WorldView';
import { FloorBar } from '../components/ArenaControls';
import { fullPreset, getQuality, onQuality, setPreset } from '../world2d/quality';
import { MiniMode, openMiniWindow } from '../components/MiniMode';
import { GUIDE_ID } from '../components/Tutorial';

// Where each action is allowed (the server checks the same zones).
const APPLY_ZONES = ['jobboard', 'interview', 'cowork'];
const GIG_ZONES = ['jobboard', 'interview', 'cowork', 'company'];

export function ArenaPage() {
  const me = useStore(state => state.me)!, people = useStore(state => state.people), shift = useStore(state => state.shift), miniChat = useStore(state => state.miniChat);
  const seated = !!people[me.id]?.seated;
  const panelOpen = useStore(state => state.workPanel.open);
  const [zone, setZone] = useState<Zone>(), [nearby, setNearby] = useState<string[]>([]), [interview, setInterview] = useState<InterviewState | null>(null);
  const api = useRef<WorldApi | null>(null);
  const zoneRef = useRef<Zone | undefined>(undefined);
  zoneRef.current = zone;
  const [quality, updateQuality] = useState(getQuality);
  useEffect(() => onQuality(updateQuality), []);
  const simple = quality.preset === 'schematic';
  const toggleSimple = () => setPreset(simple ? fullPreset() : 'schematic');
  useEffect(() => { if (simple) useStore.getState().setFlag('simplified'); }, [simple]);
  const [miniOpen, setMiniOpen] = useState(false), [miniWindow, setMiniWindow] = useState<Window | null>(null);
  const miniAttempt = useRef(0);
  const closeMini = useCallback(() => { miniAttempt.current++; setMiniOpen(false); setMiniWindow(null); }, []);
  async function openMini() {
    const attempt = ++miniAttempt.current;
    setMiniWindow(null); setMiniOpen(true);
    const win = await openMiniWindow();
    if (attempt !== miniAttempt.current) { win?.close(); return; }
    if (win && !win.closed) setMiniWindow(win);
  }
  useAutopilot(api, zoneRef);
  useEffect(() => { if (nearby.includes(GUIDE_ID)) useStore.getState().setFlag('metGuide'); }, [nearby]);

  // Person cards linger a few seconds after someone walks out of range, so they stay clickable.
  const [cards, setCards] = useState<string[]>([]);
  const seen = useRef(new Map<string, number>());
  useEffect(() => {
    const refresh = () => {
      const t = Date.now();
      for (const id of nearby) seen.current.set(id, t);
      for (const [id, at] of seen.current) if (t - at > 5000) seen.current.delete(id);
      const next = [...seen.current.keys()].slice(-2);
      setCards(prev => (prev.join() === next.join() ? prev : next));
    };
    refresh();
    const id = setInterval(refresh, 1000);
    return () => clearInterval(id);
  }, [nearby]);

  // Applying needs you at the Job Board Plaza (or a matching reception): walk there first, then apply on arrival.
  const pending = useRef<{ job: Job; kind: 'job' | 'gig' } | null>(null);
  const canApplyHere = (job: Job, kind: 'job' | 'gig', z = zoneRef.current) => !!z && ((kind === 'job' ? APPLY_ZONES : GIG_ZONES).includes(z.kind) || z.companyId === job.companyId);
  async function apply(job: Job) {
    if (!canApplyHere(job, 'job')) return walkThenApply(job, 'job');
    const response = await call<{ interview: InterviewState }>('job:apply', { jobId: job.id });
    if (response.error) return useStore.getState().pushToast({ kind: 'warn', text: response.error });
    setInterview(response.interview);
  }
  async function takeGig(job: Job) {
    if (!canApplyHere(job, 'gig')) return walkThenApply(job, 'gig');
    const response = await call('gig:accept', { jobId: job.id });
    if (response.error) return useStore.getState().pushToast({ kind: 'warn', text: response.error });
    useStore.getState().pushToast({ kind: 'info', text: 'Gig accepted. Walking to your desk at the Co-work Café.' });
    setTimeout(() => api.current?.walkToDesk('gig'), 300);
  }
  function walkThenApply(job: Job, kind: 'job' | 'gig') {
    pending.current = { job, kind };
    api.current?.walkToZone('jobboard');
    useStore.getState().pushToast({ kind: 'info', text: `Walking to the Job Board Plaza to ${kind === 'job' ? 'apply' : 'take the gig'}…` });
  }
  useEffect(() => {
    const next = pending.current;
    if (!next || !canApplyHere(next.job, next.kind, zone)) return;
    pending.current = null;
    if (next.kind === 'job') apply(next.job); else takeGig(next.job);
  }, [zone]); // eslint-disable-line react-hooks/exhaustive-deps

  // a new role: head to the assigned desk
  const jobId = me.job?.jobId;
  const lastJob = useRef(jobId);
  useEffect(() => {
    if (jobId && jobId !== lastJob.current) {
      // retry once: the map only opens the work area after the new role arrives
      for (const ms of [400, 1600]) setTimeout(() => { const s = useStore.getState(); if (!s.people[s.me?.id ?? '']?.seated && !api.current?.isWalking()) api.current?.walkToDesk('job'); }, ms);
    }
    lastJob.current = jobId;
  }, [jobId]);

  async function start(kind: 'job' | 'gig') {
    const response = await call<{ shift: ShiftState }>('shift:start', { kind });
    if (response.error) useStore.getState().pushToast({ kind: 'warn', text: response.error });
    else useStore.getState().setShift(response.shift);
  }
  const workKind = (): 'job' | 'gig' | null => (shift && !shift.done ? shift.kind : me.job ? 'job' : me.gig ? 'gig' : null);
  function toggleBreak() {
    const s = useStore.getState();
    if (!s.onBreak) {
      s.setOnBreak(true);
      api.current?.walkToZone('cafe');
      s.pushToast({ kind: 'info', text: 'Taking a break at Mama Put Café. Task time pauses while you are away from your desk — deadlines keep running.' });
    } else {
      s.setOnBreak(false);
      const kind = workKind();
      if (kind) api.current?.walkToDesk(kind);
    }
  }

  const activeShift = shift && !shift.done;
  const readyKind = !activeShift && seated ? (me.job && tasksLeftToday(me.job, 'job', useStore.getState().dayMs) > 0 ? 'job' : me.gig ? 'gig' : null) : null;
  const readyJob = readyKind ? JOBS.find(job => job.id === (readyKind === 'gig' ? me.gig : me.job)!.jobId) : undefined;
  const place = zone?.kind === 'company' && !canAccessCompany(me, zone) ? `${COMPANIES.find(company => company.id === zone.companyId)?.name} reception` : zone?.name ?? 'Campus paths';
  const online = Object.values(people).filter(person => person.online && person.room === 'arena' && person.id !== me.id);

  return <div className="community-arena h-[calc(100dvh-112px)] min-h-[420px] md:h-[calc(100dvh-56px)] md:p-2">
    <section className="relative h-full overflow-hidden bg-white md:rounded-lg md:border md:border-line">
      <WorldView def={ARENA} room="arena" initialOverview={simple} autoSimplify apiRef={api} onZone={setZone} onNearby={setNearby} className="h-full">
        <FloorBar mini={miniOpen} onMini={miniOpen ? closeMini : openMini} />
        <WorkPanel api={api} zone={zone} simple={simple} onApply={apply} onGig={takeGig} onStart={start} />
        <NavRail api={api} simple={simple} onSimple={toggleSimple} />
        <p className="pointer-events-none absolute left-1/2 top-12 z-10 max-w-[calc(100%-112px)] -translate-x-1/2 truncate rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold shadow-card">{place} · {online.length + 1} online{simple ? ' · fast travel' : ''}</p>
        <div className={'pointer-events-none absolute left-14 right-12 top-[84px] z-20 flex flex-col gap-1.5 md:left-auto md:w-[300px] ' + (panelOpen ? 'max-md:hidden' : '')}>
          {shift && <div className="pointer-events-auto w-full rounded-lg border border-line bg-white shadow-pop"><TaskHud onDesk={() => api.current?.walkToDesk(shift.kind)} onBack={toggleBreak} /></div>}
          {readyKind && readyJob && <div className="pointer-events-auto w-full rounded-lg border border-primary-ring bg-white p-3 shadow-pop" data-tour="desk-ready"><p className="text-caption font-bold">You're at your desk</p><p className="mt-0.5 text-[11px] text-text-secondary">{readyJob.title} · {clock(readyJob.deadlineSeconds)} to deliver once you start. Stay seated — leaving pauses your work.</p><Button className="mt-2 !min-h-8 w-full !py-1 !text-caption" icon="play_arrow" onClick={() => start(readyKind)}>Start task</Button></div>}
        </div>
        <div className="pointer-events-none absolute bottom-[60px] right-2 z-20 flex w-[min(280px,calc(100%-16px))] flex-col gap-2"><IncomingRequests />{!miniChat && cards.map(id => people[id] && <PersonCard key={id} person={people[id]} />)}{miniChat && <div className="pointer-events-auto flex h-[300px] flex-col overflow-hidden rounded-lg border border-line bg-white shadow-lift"><div className="flex items-center justify-between border-b border-line px-3 py-2"><p className="text-caption font-bold">{convoTitle(miniChat)}</p><button aria-label="Close conversation" onClick={() => useStore.getState().setMiniChat(null)}><Icon name="close" size={18} /></button></div><ChatThread convoId={miniChat} /><button className="border-t border-line py-2 text-caption font-bold text-primary" onClick={() => { useStore.getState().openConvo(miniChat); useStore.getState().setTab('chat'); }}>Open in Chat</button></div>}</div>
        <ActionBar onBreak={toggleBreak} onAutopilot={toggleAutopilot} />
        <StatsPopover />
      </WorldView>
    </section>
    {miniOpen && <MiniMode win={miniWindow} onClose={closeMini} />}
    <InterviewModal key={interview?.id ?? 'none'} interview={interview} onClose={() => setInterview(null)} />
    <JoinModal />
    <AwayReport />
  </div>;
}
async function request(person: PublicPlayer, kind: 'talk' | 'friend') {
  const response = await call('interact:request', { to: person.id, kind });
  useStore.getState().pushToast(response.error ? { kind: 'warn', text: response.error } : { kind: 'info', text: kind === 'talk' ? 'Talk request sent.' : 'Friend request sent.' });
}
function PersonCard({ person }: { person: PublicPlayer }) {
  const me = useStore(state => state.me)!;
  return <div className="pointer-events-auto rounded-lg border border-line bg-white p-2.5 shadow-pop" data-tour={person.id === GUIDE_ID ? 'guide-card' : 'person-card'}><div className="flex items-center gap-2"><AvatarBadge look={person.avatar} size={30} /><div className="min-w-0"><p className="truncate text-caption font-bold">{person.name}</p><p className="truncate text-[11px] text-text-tertiary">{person.id === GUIDE_ID ? 'Arena guide' : person.isBot ? 'Practice NPC' : person.jobTitle ?? 'Exploring opportunities'}</p></div></div><div className="mt-2 flex gap-1.5"><Button className="!min-h-8 flex-1 !px-2 !py-1 !text-caption" icon="forum" onClick={() => request(person, 'talk')}>Talk</Button>{!me.friends.includes(person.id) && <Button className="!min-h-8 flex-1 !px-2 !py-1 !text-caption" variant="outline" onClick={() => request(person, 'friend')}>Add friend</Button>}</div></div>;
}
function IncomingRequests() {
  const me = useStore(state => state.me)!, requests = useStore(state => state.requests), people = useStore(state => state.people);
  return <>{requests.filter(request => request.to === me.id).slice(0, 2).map(request => <div key={request.id} className="pointer-events-auto rounded-lg border border-primary-ring bg-white p-2.5 shadow-pop"><p className="text-caption"><b>{people[request.from]?.name ?? 'A fellow'}</b> {request.kind === 'talk' ? 'wants to talk.' : 'sent a friend request.'}</p><div className="mt-2 flex gap-2"><Button className="!min-h-8 !px-3 !text-caption" onClick={() => call('interact:respond', { id: request.id, accept: true })}>Accept</Button><Button className="!min-h-8 !px-3 !text-caption" variant="ghost" onClick={() => call('interact:respond', { id: request.id, accept: false })}>Decline</Button></div></div>)}</>;
}
/** What Autopilot earned while you were offline. */
function AwayReport() {
  const report = useStore(state => state.awayReport);
  if (!report) return null;
  const close = () => useStore.getState().setAwayReport(null);
  return <Modal open onClose={close} width={400} label="While you were away"><div className="flex flex-col gap-3 p-5 text-center"><Icon name="smart_toy" size={36} className="mx-auto text-primary" /><h2 className="text-title">While you were away</h2><p className="text-caption text-text-secondary">Autopilot worked through {report.shifts} task{report.shifts === 1 ? '' : 's'} at your desk.</p><p className="flex items-center justify-center gap-3 text-label font-bold"><span className="inline-flex items-center gap-1"><Coin size={16} />+{report.coins}</span><span>+{report.xp} XP</span></p><Button onClick={close}>Back to work</Button></div></Modal>;
}
