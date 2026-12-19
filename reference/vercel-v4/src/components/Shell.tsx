import { useState } from 'react';
import { call } from '../lib/socket';
import { RANKS, rankIndexForXp } from '../../shared/game';
import { useStore, unreadCount, type Tab } from '../lib/store';
import { AvatarBadge, Coin, Icon } from './ui';

const TABS: { id: Tab; name: string; short: string; icon: string; purpose: string }[] = [
  { id: 'arena', name: 'Career Arena', short: 'Arena', icon: 'travel_explore', purpose: 'Work, earn & connect' },
  { id: 'upskill', name: 'Team Upskill Space', short: 'Team Upskill', icon: 'school', purpose: 'Learn together' },
  { id: 'chat', name: 'Chat', short: 'Chat', icon: 'forum', purpose: 'Keep the conversation going' },
];
export function Sidebar() {
  return <aside className="fixed inset-y-0 left-0 z-40 hidden w-[220px] flex-col border-r border-line bg-white px-5 py-7 lg:flex">
    <div className="mb-10 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white"><Icon name="explore" /></span><div><p className="text-label font-extrabold">Career Compass</p><p className="text-caption text-text-tertiary">iPlacecareers</p></div></div>
    <nav aria-label="Main app" className="flex flex-col gap-2"><span className="flex items-center gap-3 px-3 py-3 text-label text-text-tertiary"><Icon name="grid_view" />Dashboard</span><span className="flex items-center gap-3 px-3 py-3 text-label text-text-tertiary"><Icon name="menu_book" />Learning Center</span><span aria-current="page" className="flex items-center gap-3 rounded-lg bg-primary-soft px-3 py-3 text-label font-bold text-primary"><Icon name="groups" />Community</span><span className="flex items-center gap-3 px-3 py-3 text-label text-text-tertiary"><Icon name="person" />Profile</span></nav>
    <div className="mt-auto rounded-lg bg-panel p-4"><p className="text-label font-bold">Learn. Practise. Grow.</p><p className="mt-2 text-caption text-text-secondary">Build skills with your team, then put them to work in the Arena.</p><button onClick={() => useStore.getState().setTutorialOpen(true)} className="mt-3 text-caption font-bold text-primary">How Community works</button></div>
  </aside>;
}
export function TopBar() {
  const me = useStore((s) => s.me);
  const requests = useStore((s) => s.requests);
  const people = useStore((s) => s.people);
  const connected = useStore((s) => s.connected);
  const [open, setOpen] = useState(false);
  const incoming = requests.filter((r) => r.to === me?.id);
  const rank = me ? RANKS[rankIndexForXp(me.xp)] : null;

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-line bg-white px-3 md:px-6">
      <div className="flex items-center gap-3 lg:hidden">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white">
          <Icon name="explore" size={20} />
        </div>
        <span className="hidden text-title sm:inline">Career Compass</span>
      </div>
      <label className="relative hidden w-80 max-w-full md:block">
        <span className="sr-only">Search</span>
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" />
        <input
          className="w-full rounded-full border border-line bg-page-bg py-1.5 pl-10 pr-4 text-[13px] placeholder:text-text-tertiary focus:border-primary-border focus:outline-none"
          placeholder="Search fellows, teams, jobs…"
        />
      </label>
      <div className="flex items-center gap-2 md:gap-3">
        {!connected && <span className="rounded-full bg-warning-soft px-3 py-1 text-caption font-bold text-warning-ink">Reconnecting…</span>}
        <button
          onClick={() => useStore.getState().setTour({ active: true, step: 0 })}
          aria-label="Start the tutorial"
          title="Tutorial"
          className="flex h-8 items-center gap-1 rounded-full border border-line px-2 text-caption font-bold text-primary hover:bg-panel"
        >
          <Icon name="school" size={18} />
          <span className="hidden sm:inline">Tutorial</span>
        </button>
        <div className="flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1" aria-label={`${me?.coins ?? 0} coins`}>
          <Coin />
          <span className="text-label font-bold">{me?.coins ?? 0}</span>
          <span className="hidden text-caption text-text-tertiary sm:inline">coins</span>
        </div>
        <div className="relative">
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={`Notifications, ${incoming.length} new`}
            className="relative flex h-8 w-8 items-center justify-center rounded-full border border-line text-text-secondary hover:bg-panel"
          >
            <Icon name="notifications" />
            {incoming.length > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-streak-text" />}
          </button>
          {open && (
            <div className="absolute right-0 top-11 w-80 rounded-md border border-line bg-white p-2">
              <p className="px-2 py-1.5 text-overline uppercase text-text-tertiary">Requests</p>
              {incoming.length === 0 && <p className="px-2 pb-2 text-caption text-text-secondary">Nothing new. Walk up to someone in the Arena to say hi.</p>}
              {incoming.map((r) => (
                <div key={r.id} className="flex items-center gap-3 rounded px-2 py-2 hover:bg-panel">
                  {people[r.from] && <AvatarBadge look={people[r.from].avatar} size={32} />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-label">{people[r.from]?.name ?? 'Someone'}</p>
                    <p className="text-caption text-text-tertiary">{r.kind === 'friend' ? 'Sent a friend request' : 'Wants to talk'}</p>
                  </div>
                  <button aria-label="Accept" onClick={() => call('interact:respond', { id: r.id, accept: true })} className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white">
                    <Icon name="check" size={18} />
                  </button>
                  <button aria-label="Decline" onClick={() => call('interact:respond', { id: r.id, accept: false })} className="flex h-8 w-8 items-center justify-center rounded-full border border-line">
                    <Icon name="close" size={18} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        {me && (
          <div className="flex items-center gap-3 border-l border-line pl-3">
            <AvatarBadge look={me.avatar} size={30} />
            <div className="hidden flex-col sm:flex">
              <span className="text-label font-bold leading-tight">{me.name}</span>
              <span className="text-caption leading-tight text-text-tertiary">{rank?.name}</span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

function TabLinks({ mobile = false }: { mobile?: boolean }) {
  const tab = useStore(state => state.tab), setTab = useStore(state => state.setTab), convos = useStore(state => state.convos);
  useStore(state => state.messages); useStore(state => state.lastRead);
  const unread = Object.keys(convos).reduce((count, id) => count + unreadCount(id), 0);
  return <>{TABS.map(item => <button key={item.id} onClick={() => setTab(item.id)} data-tour={`nav-${item.id}`} aria-current={tab === item.id ? 'page' : undefined} className={mobile ? `flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${tab === item.id ? 'text-primary' : 'text-text-tertiary'}` : `flex h-10 items-center gap-2 rounded-full px-4 ${tab === item.id ? 'bg-primary text-white' : 'text-text-secondary hover:bg-panel hover:text-ink'}`}><Icon name={item.icon} size={mobile ? 20 : 18} /><span className={mobile ? '' : 'text-caption font-bold'}>{mobile ? item.short : item.name}</span>{item.id === 'chat' && unread > 0 && <span className={'rounded-full px-1.5 text-[10px] ' + (tab === item.id && !mobile ? 'bg-white text-primary' : 'bg-primary text-white')}>{unread}</span>}</button>)}</>;
}
/** Desktop: the three Community sections float at the bottom, like SoWork's room bar. */
export function CommunityTabs() { return <nav aria-label="Community sections" className="fixed bottom-3 left-1/2 z-50 hidden -translate-x-1/2 gap-1 rounded-full border border-line bg-white/95 p-1 shadow-lift backdrop-blur md:flex lg:left-[calc(50%+110px)]"><TabLinks /></nav>; }
export function MobileNav() { return <nav aria-label="Community mobile" className="fixed inset-x-0 bottom-0 z-50 flex h-14 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"><TabLinks mobile /></nav>; }
export function Toasts() {
  const items = useStore(state => state.toasts), dismiss = useStore(state => state.dismissToast);
  return <div aria-live="polite" className="pointer-events-none fixed left-1/2 top-[60px] z-[100] flex w-[min(92vw,400px)] -translate-x-1/2 flex-col gap-2 md:top-[68px]">{items.map(item => <button key={item.id} onClick={() => dismiss(item.id)} className={`pointer-events-auto rounded-lg border bg-white px-3 py-2 text-left text-caption font-bold shadow-pop ${item.kind === 'warn' ? 'border-warning-ink text-warning-ink' : 'border-line text-ink'}`}>{item.text}</button>)}</div>;
}

