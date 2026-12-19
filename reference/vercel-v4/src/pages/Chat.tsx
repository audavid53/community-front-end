// Chat inbox: requests from the Arena, team chat, DMs and friends.
import { useEffect, useState } from 'react';
import { ChatThread, convoTitle } from '../components/ChatThread';
import { AvatarBadge, Button, Icon } from '../components/ui';
import { call } from '../lib/socket';
import { unreadCount, useStore } from '../lib/store';

export function ChatPage() {
  const me = useStore((s) => s.me);
  const convos = useStore((s) => s.convos);
  const messages = useStore((s) => s.messages);
  const people = useStore((s) => s.people);
  const requests = useStore((s) => s.requests);
  const active = useStore((s) => s.activeConvo);
  const openConvo = useStore((s) => s.openConvo);
  useStore((s) => s.lastRead);
  const [mobileThread, setMobileThread] = useState(false);

  const list = Object.values(convos).sort((a, b) => b.lastAt - a.lastAt);
  useEffect(() => {
    if (!active && list[0]) openConvo(list[0].id);
  }, [active, list, openConvo]);

  if (!me) return null;
  const incoming = requests.filter((r) => r.to === me.id);
  const outgoing = requests.filter((r) => r.from === me.id);
  const activeConvo = active ? convos[active] : undefined;
  const otherId = activeConvo?.kind === 'dm' ? activeConvo.members.find((m) => m !== me.id) : undefined;

  const open = (id: string) => {
    openConvo(id);
    setMobileThread(true);
  };

  const openFriend = async (id: string) => {
    const res = await call<{ convoId: string }>('chat:openDm', { with: id });
    if (res.error) useStore.getState().pushToast({ kind: 'warn', text: res.error });
    else open(res.convoId);
  };

  return (
    <div className="p-3 pb-20 md:p-4 lg:pb-4">
      <div className="grid h-[calc(100dvh-140px)] min-h-[420px] md:h-[calc(100dvh-148px)] overflow-hidden rounded-xl border border-line bg-white md:grid-cols-[300px_1fr]">
        {/* inbox */}
        <aside className={'scroll-thin flex-col overflow-y-auto border-r border-line bg-panel ' + (mobileThread ? 'hidden md:flex' : 'flex')}>
          <div className="flex items-center justify-between border-b border-line p-4">
            <h2 className="text-title">Inbox</h2>
            <span className="text-caption text-text-tertiary">{me.friends.length} friends</span>
          </div>

          {incoming.length > 0 && (
            <Section title={`Requests (${incoming.length})`}>
              {incoming.map((r) => {
                const p = people[r.from];
                return (
                  <div key={r.id} className="flex items-center gap-3 rounded-[14px] bg-white p-2.5">
                    {p && <AvatarBadge look={p.avatar} size={34} />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-label font-bold">{p?.name}</p>
                      <p className="text-caption text-text-tertiary">{r.kind === 'friend' ? 'Friend request' : 'Wants to talk'}</p>
                    </div>
                    <button aria-label="Accept" onClick={() => call('interact:respond', { id: r.id, accept: true })} className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white">
                      <Icon name="check" size={18} />
                    </button>
                    <button aria-label="Decline" onClick={() => call('interact:respond', { id: r.id, accept: false })} className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white">
                      <Icon name="close" size={18} />
                    </button>
                  </div>
                );
              })}
            </Section>
          )}

          <Section title="Conversations">
            {list.length === 0 && (
              <p className="px-2 py-3 text-caption text-text-secondary">
                No chats yet. In the Career Arena, walk up to someone and choose <b>Talk</b> or <b>Add friend</b>.
              </p>
            )}
            {list.map((c) => {
              const last = (messages[c.id] ?? []).at(-1);
              const n = unreadCount(c.id);
              const other = c.kind === 'dm' ? people[c.members.find((m) => m !== me.id) ?? ''] : undefined;
              return (
                <button
                  key={c.id}
                  onClick={() => open(c.id)}
                  className={'flex w-full items-center gap-3 rounded-[14px] p-2.5 text-left transition-colors ' + (active === c.id ? 'bg-primary-soft' : 'hover:bg-white')}
                >
                  {other ? (
                    <span className="relative">
                      <AvatarBadge look={other.avatar} size={38} />
                      {other.online && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-success" />}
                    </span>
                  ) : (
                    <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-primary text-white">
                      <Icon name="groups" size={20} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={'block truncate text-label ' + (n ? 'font-extrabold' : 'font-bold')}>{c.kind === 'team' ? `# ${c.name}` : other?.name ?? 'Chat'}</span>
                    <span className="block truncate text-caption text-text-tertiary">{last ? (last.from === me.id ? 'You: ' : '') + last.text : 'New conversation'}</span>
                  </span>
                  {n > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold leading-[18px] text-white">{n}</span>}
                </button>
              );
            })}
          </Section>

          <Section title="Friends">
            {me.friends.length === 0 && <p className="px-2 py-1 text-caption text-text-secondary">Friends you add in the Arena show up here.</p>}
            {me.friends.map((f) => {
              const p = people[f];
              if (!p) return null;
              return (
                <button key={f} onClick={() => openFriend(f)} className="flex w-full items-center gap-3 rounded-[14px] p-2 text-left hover:bg-white">
                  <AvatarBadge look={p.avatar} size={30} />
                  <span className="flex-1 truncate text-caption font-bold">{p.name}</span>
                  <span className={'h-2 w-2 rounded-full ' + (p.online ? 'bg-success' : 'bg-line-neutral')} />
                </button>
              );
            })}
            {outgoing.length > 0 && <p className="px-2 pt-2 text-caption text-text-tertiary">{outgoing.length} request(s) waiting for a reply</p>}
          </Section>
        </aside>

        {/* thread */}
        <section className={'min-h-0 flex-col ' + (mobileThread ? 'flex' : 'hidden md:flex')}>
          {activeConvo ? (
            <>
              <header className="flex items-center gap-3 border-b border-line px-5 py-3">
                <button aria-label="Back to inbox" onClick={() => setMobileThread(false)} className="md:hidden">
                  <Icon name="arrow_back" />
                </button>
                {otherId && people[otherId] ? (
                  <AvatarBadge look={people[otherId].avatar} size={36} />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white">
                    <Icon name="groups" size={18} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-title">{convoTitle(activeConvo.id)}</p>
                  <p className="text-caption text-text-tertiary">
                    {activeConvo.kind === 'team' ? `${activeConvo.members.length} members · team chat` : otherId && people[otherId]?.online ? 'Online in the Arena' : 'Offline'}
                  </p>
                </div>
              </header>
              <ChatThread convoId={activeConvo.id} />
            </>
          ) : (
            <div className="m-auto max-w-sm p-8 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Icon name="forum" size={28} />
              </span>
              <p className="mt-4 text-title">Your conversations live here</p>
              <p className="mt-1 text-[14px] text-text-secondary">Meet people in the Career Arena. When they accept your request to talk or be friends, a chat opens here.</p>
              <Button className="mt-5" onClick={() => useStore.getState().setTab('arena')} trailing="arrow_forward">
                Go to the Arena
              </Button>
            </div>
          )}
        </section>

      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 p-3">
      <p className="px-2 pb-1 pt-1 text-overline uppercase text-text-tertiary">{title}</p>
      {children}
    </div>
  );
}

