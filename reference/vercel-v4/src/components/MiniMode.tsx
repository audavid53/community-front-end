// Mini mode: a small always-on-top window (Document Picture-in-Picture in Chrome)
// that keeps you present in the Arena while you work in other apps.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { COMPANIES, JOBS } from '../../shared/game';
import { zoneAt, ARENA } from '../../shared/map';
import type { Status } from '../../shared/types';
import { call, socket } from '../lib/socket';
import { unreadCount, useStore } from '../lib/store';
import { livePositions } from '../world/live';
import { AvatarBadge, Coin, Icon, Progress } from './ui';

interface DocPip {
  requestWindow: (opts: { width: number; height: number }) => Promise<Window>;
}

/** Opens the always-on-top window. Must be called from a click handler. */
export async function openMiniWindow(): Promise<Window | null> {
  const dpip = (window as unknown as { documentPictureInPicture?: DocPip }).documentPictureInPicture;
  if (!dpip) return null;
  try {
    const w = await dpip.requestWindow({ width: 340, height: 520 });
    document.querySelectorAll('style, link[rel="stylesheet"]').forEach((n) => w.document.head.appendChild(n.cloneNode(true)));
    w.document.title = 'Career Arena · Mini';
    w.document.body.style.margin = '0';
    return w;
  } catch {
    return null;
  }
}

export function MiniMode({ win, onClose }: { win: Window | null; onClose: () => void }) {
  const host = useMemo(() => win?.document.createElement('div') ?? null, [win]);
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!win || !host) return;
    if (closing.current) clearTimeout(closing.current);
    win.document.body.appendChild(host);
    const closed = () => onClose();
    win.addEventListener('pagehide', closed);
    return () => {
      win.removeEventListener('pagehide', closed);
      host.remove();
      // Strict Mode replays effects in development; allow setup to cancel closure.
      closing.current = setTimeout(() => win.close(), 0);
    };
  }, [win, host, onClose]);

  if (win && host) return createPortal(<MiniView onBack={onClose} />, host);
  return (
    <div className="fixed bottom-20 right-4 z-[85] w-[320px] overflow-hidden rounded-xl border border-line bg-white md:bottom-4">
      <MiniView onBack={onClose} />
    </div>
  );
}

function MiniView({ onBack }: { onBack: () => void }) {
  const me = useStore((s) => s.me);
  const people = useStore((s) => s.people);
  const requests = useStore((s) => s.requests);
  const shift = useStore((s) => s.shift);
  const convos = useStore((s) => s.convos);
  const messages = useStore((s) => s.messages);
  useStore((s) => s.lastRead);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  if (!me) return null;
  const status = people[me.id]?.status ?? 'available';
  const pos = livePositions.map.get(me.id);
  const zone = pos ? zoneAt(ARENA, Math.floor(pos.tx), Math.floor(pos.ty)) : undefined;
  const near = Object.values(people)
    .filter((p) => p.online && p.room === 'arena' && p.id !== me.id && pos)
    .map((p) => {
      const lp = livePositions.map.get(p.id);
      return { p, d: lp && pos ? Math.hypot(lp.tx - pos.tx, lp.ty - pos.ty) : 99 };
    })
    .filter((x) => x.d < 6)
    .sort((a, b) => a.d - b.d)
    .slice(0, 4);
  const incoming = requests.filter((r) => r.to === me.id);
  const unread = Object.keys(convos).reduce((a, id) => a + unreadCount(id), 0);
  const latest = Object.values(convos)
    .sort((a, b) => b.lastAt - a.lastAt)
    .map((c) => (messages[c.id] ?? []).filter((m) => !m.system && m.from !== me.id).at(-1))
    .find(Boolean);
  const job = shift ? JOBS.find((j) => j.id === shift.jobId) : null;
  const left = shift ? Math.max(0, shift.endsAt - now) : 0;

  return (
    <div className="flex min-h-full flex-col gap-3 bg-white p-4 font-sans text-ink">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white">
          <Icon name="explore" size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-label font-bold leading-tight">Career Arena</p>
          <p className="truncate text-caption text-text-tertiary">{zone?.name ?? 'On campus'}</p>
        </div>
        <button onClick={onBack} className="rounded-full border border-line px-3 py-1.5 text-caption font-bold hover:bg-panel">
          Back to Arena
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-lg bg-panel p-3">
        <AvatarBadge look={me.avatar} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-label font-bold">{me.name}</p>
          <select
            value={status}
            onChange={(e) => socket.emit('status', { status: e.target.value as Status })}
            className="mt-0.5 rounded-full border border-line bg-white px-2 py-0.5 text-caption font-bold"
            aria-label="Status"
          >
            <option value="available">Available</option>
            <option value="busy">Busy</option>
            <option value="away">Away</option>
            {status === 'break' && <option value="break">On a break</option>}
          </select>
        </div>
        <span className="flex items-center gap-1 text-caption font-bold">
          <Coin size={16} />
          {me.coins}
        </span>
      </div>

      {shift && job && !shift.done && (
        <div className="rounded-lg bg-warning-soft p-3">
          <p className="flex items-center justify-between text-caption font-bold text-warning-ink">
            <span>{shift.working ? 'Working' : 'Paused'} · {shift.kind === 'gig' ? 'Co-work Café' : COMPANIES.find((c) => c.id === shift.companyId)?.name}</span>
            <span>
              {Math.floor(left / 60000)}:{String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}
            </span>
          </p>
          <Progress value={left / (shift.endsAt - shift.startedAt)} fill="bg-coin" className="mt-2" height={6} />
          <p className="mt-1 text-[11px] text-warning-ink">Task {shift.taskNo}/{shift.tasksPerDay} · {Math.round((shift.progress / shift.workNeeded) * 100)}% done{shift.working ? '' : ' · sit at your desk to continue'}</p>
        </div>
      )}

      {incoming.map((r) => (
        <div key={r.id} className="flex items-center gap-2 rounded-lg border border-primary-border p-2.5">
          {people[r.from] && <AvatarBadge look={people[r.from].avatar} size={30} />}
          <p className="flex-1 text-caption">
            <b>{people[r.from]?.name.split(' ')[0]}</b> {r.kind === 'friend' ? 'wants to be friends' : 'wants to talk'}
          </p>
          <button onClick={() => call('interact:respond', { id: r.id, accept: true })} className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-white">
            Accept
          </button>
        </div>
      ))}

      <div>
        <p className="mb-1.5 text-overline uppercase text-text-tertiary">Near you</p>
        {near.length === 0 && <p className="text-caption text-text-secondary">Nobody close by.</p>}
        <ul className="flex flex-col gap-1">
          {near.map(({ p }) => (
            <li key={p.id} className="flex items-center gap-2">
              <AvatarBadge look={p.avatar} size={28} />
              <span className="flex-1 truncate text-caption font-bold">{p.name}</span>
              <button onClick={() => socket.emit('emote', { kind: 'wave' })} className="rounded-full border border-line px-2.5 py-1 text-[11px] font-bold hover:bg-panel">
                Wave
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto rounded-lg bg-primary-soft p-3">
        <p className="flex items-center gap-2 text-caption font-bold text-primary">
          <Icon name="forum" size={16} /> {unread ? `${unread} unread message${unread === 1 ? '' : 's'}` : 'No unread messages'}
        </p>
        {latest && (
          <p className="mt-1 truncate text-caption text-text-secondary">
            <b>{people[latest.from]?.name.split(' ')[0]}:</b> {latest.text}
          </p>
        )}
      </div>
    </div>
  );
}
