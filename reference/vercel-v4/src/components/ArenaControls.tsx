import { useEffect, useState } from 'react';
import { COMPANIES } from '../../shared/game';
import { ARENA, zoneAt, type Zone } from '../../shared/map';
import { AvatarBadge, Icon } from './ui';
import { useStore } from '../lib/store';
import { livePositions } from '../world/live';
import type { WorldApi } from '../world/WorldView';
import { getQuality, LAYER_LABEL, onQuality, PRESET_LABEL, setLayer, setPreset, type Layer, type Preset } from '../world2d/quality';
const ZONE_ICON: Record<string,string> = { company:'apartment',jobboard:'work',cafe:'restaurant',garden:'park',interview:'record_voice_over',cowork:'coffee' };
export function FloorBar({ mini = false, onMini }: { mini?: boolean; onMini: () => void }) {
  const setTab = useStore((s) => s.setTab);
  const team = useStore((s) => s.team);
  const [menu, setMenu] = useState(false);
  const btn = 'flex h-8 w-8 items-center justify-center rounded-[9px] text-white/85 hover:bg-white/15 hover:text-white';
  return (
    <div className="absolute left-1/2 top-2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-[12px] bg-night/90 p-1 text-white shadow-pop">
      <div className="relative">
        <button onClick={() => setMenu((m) => !m)} className="flex h-8 items-center gap-1.5 rounded-[9px] px-2 text-caption font-bold hover:bg-white/15" aria-expanded={menu}>
          <Icon name="door_open" size={18} />
          <span className="hidden sm:inline">Career Arena</span>
          <span className="sm:hidden">Arena</span>
          <Icon name="expand_more" size={16} />
        </button>
        {menu && (
          <div className="absolute left-0 top-10 w-56 rounded-md bg-white p-1.5 text-ink shadow-pop">
            <p className="px-3 py-1.5 text-overline uppercase text-text-tertiary">Spaces</p>
            <button className="flex w-full items-center gap-2 rounded bg-primary-soft px-3 py-2 text-left text-caption font-bold text-primary">
              <Icon name="travel_explore" size={18} /> Career Arena · Lagos
            </button>
            <button
              onClick={() => setTab('upskill')}
              className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-caption font-bold hover:bg-panel"
            >
              <Icon name="school" size={18} /> {team ? `${team.team.name} training room` : 'Team training room'}
            </button>
          </div>
        )}
      </div>
      <span className="mx-1 h-6 w-px bg-white/20" />
      <GraphicsMenu btn={btn} />
      <button className={btn + (mini ? ' bg-white/20 text-white' : '')} onClick={onMini} title={mini ? 'Close mini view' : 'Mini mode'} aria-label="Mini mode" aria-pressed={mini}>
        <Icon name="picture_in_picture_alt" size={18} />
      </button>
      <button
        className={btn}
        title="Full screen"
        aria-label="Full screen"
        onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
      >
        <Icon name="fullscreen" size={18} />
      </button>
    </div>
  );
}

function GraphicsMenu({ btn }: { btn: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(getQuality);
  useEffect(() => onQuality(setQ), []);
  return (
    <div className="relative">
      <button className={btn} onClick={() => setOpen((o) => !o)} title="Graphics" aria-label="Graphics settings" aria-expanded={open}>
        <Icon name="tune" size={18} />
      </button>
      {open && (
        <div className="absolute left-1/2 top-10 w-60 -translate-x-1/2 rounded-md bg-white p-3 text-ink shadow-pop">
          <p className="text-overline uppercase text-text-tertiary">Graphics quality</p>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-panel p-1">
            {(Object.keys(PRESET_LABEL) as Preset[]).map((p) => (
              <button
                key={p}
                onClick={() => setPreset(p)}
                className={'rounded-full py-1.5 text-caption font-bold ' + (q.preset === p ? 'bg-white text-primary' : 'text-text-secondary')}
              >
                {PRESET_LABEL[p]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-text-tertiary">Lite uses smaller art and 30 fps for phones. Schematic shows only rooms and people.</p>
          <p className="mt-3 text-overline uppercase text-text-tertiary">Layers</p>
          <div className="mt-1 flex flex-col">
            {(Object.keys(LAYER_LABEL) as Layer[]).map((l) => (
              <label key={l} className="flex items-center justify-between py-1.5 text-caption font-bold">
                {LAYER_LABEL[l]}
                <input type="checkbox" checked={q.layers[l]} onChange={(e) => setLayer(l, e.target.checked)} className="h-4 w-4 accent-[#5C6AD6]" />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Rooms and who is in them, for Simplified view. Clicking a room walks you there. */
export function RoomsList({ zone, api }: { zone: Zone | undefined; api: React.MutableRefObject<WorldApi | null> }) {
  const people = useStore((s) => s.people);
  const me = useStore((s) => s.me);
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const occupants = (z: Zone) =>
    Object.values(people).filter((p) => {
      if (!p.online || p.room !== 'arena' || p.id === me?.id) return false;
      const lp = livePositions.map.get(p.id);
      return lp && zoneAt(ARENA, Math.floor(lp.tx), Math.floor(lp.ty))?.id === z.id;
    });

  return (
    <ul className="flex flex-col gap-0.5">
      {ARENA.zones.map((z) => {
        const here = zone?.id === z.id;
        const inside = occupants(z);
        const company = z.companyId ? COMPANIES.find((c) => c.id === z.companyId) : undefined;
        return (
          <li key={z.id}>
            <button
              onClick={() => api.current?.walkToZone(z.id)}
              disabled={here}
              className={'flex w-full items-center gap-2.5 rounded p-1.5 text-left transition-colors ' + (here ? 'bg-primary-soft' : 'hover:bg-panel')}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-white" style={{ background: company?.color ?? z.color }}>
                <Icon name={ZONE_ICON[z.kind] ?? 'place'} size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-caption font-bold">{z.name}</span>
                <span className="block truncate text-[11px] text-text-tertiary">{here ? "You're here" : inside.length ? `${inside.length} here` : 'Empty'}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------- auto mode & idle ----------------

/** SoWork-style idle mode: no input for a while sets you Away; coming back sets you Available. */

