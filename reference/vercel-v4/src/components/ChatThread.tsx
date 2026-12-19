import { useEffect, useRef, useState } from 'react';
import { call, socket } from '../lib/socket';
import { useStore } from '../lib/store';
import { AvatarBadge, Icon } from './ui';

const NO_MESSAGES: never[] = [];
const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function convoTitle(convoId: string): string {
  const s = useStore.getState();
  const c = s.convos[convoId];
  if (!c) return 'Chat';
  if (c.kind === 'team') return c.name ?? 'Team';
  const other = c.members.find((m) => m !== s.me?.id);
  return (other && s.people[other]?.name) || 'Chat';
}

export function ChatThread({ convoId, compact = false }: { convoId: string; compact?: boolean }) {
  const me = useStore((s) => s.me);
  const people = useStore((s) => s.people);
  const messages = useStore((s) => s.messages[convoId] ?? NO_MESSAGES);
  const typingUntil = useStore((s) => s.typing[convoId] ?? 0);
  const markRead = useStore((s) => s.markRead);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const lastTyping = useRef(0);
  const [, force] = useState(0);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
    markRead(convoId);
  }, [messages.length, convoId, markRead]);

  // clear the typing indicator once it expires
  useEffect(() => {
    if (typingUntil <= Date.now()) return;
    const id = setTimeout(() => force((n) => n + 1), typingUntil - Date.now() + 50);
    return () => clearTimeout(id);
  }, [typingUntil]);

  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    const res = await call('chat:send', { convoId, text: t });
    setError(res.error ?? '');
  };

  const typingName = typingUntil > Date.now() ? convoTitle(convoId).split(' ')[0] : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={listRef} className={'scroll-thin flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto ' + (compact ? 'p-3' : 'p-5')}>
        {messages.length === 0 && <p className="m-auto max-w-xs text-center text-caption text-text-tertiary">No messages yet. Say hello!</p>}
        {messages.map((m, i) => {
          if (m.system)
            return (
              <p key={m.id} className="mx-auto rounded-full bg-panel px-3 py-1 text-center text-caption text-text-tertiary">
                {m.text}
              </p>
            );
          const mine = m.from === me?.id;
          const author = people[m.from];
          const showHead = i === 0 || messages[i - 1].from !== m.from || messages[i - 1].system;
          return (
            <div key={m.id} className={'flex items-end gap-2 ' + (mine ? 'flex-row-reverse' : '')}>
              {!mine && (showHead && author ? <AvatarBadge look={author.avatar} size={28} /> : <span className="w-7 shrink-0" />)}
              <div className={'flex max-w-[78%] flex-col ' + (mine ? 'items-end' : 'items-start')}>
                {showHead && !mine && <span className="mb-0.5 text-caption font-bold text-text-secondary">{author?.name ?? 'Someone'}</span>}
                <div className={'whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-[14px] ' + (mine ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md bg-panel text-ink')}>
                  {m.text}
                </div>
                <span className="mt-0.5 text-[11px] text-text-tertiary">{time(m.at)}</span>
              </div>
            </div>
          );
        })}
        {typingName && <p className="text-caption text-text-tertiary">{typingName} is typing…</p>}
      </div>
      <form
        className="flex items-center gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (Date.now() - lastTyping.current > 2000) {
              lastTyping.current = Date.now();
              socket.emit('chat:typing', { convoId });
            }
          }}
          placeholder="Write a message…"
          aria-label="Message"
          className="min-w-0 flex-1 rounded-full border border-line bg-page-bg px-4 py-2.5 text-[14px] focus:border-primary-border focus:outline-none"
        />
        <button type="submit" aria-label="Send" disabled={!text.trim()} className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white disabled:opacity-40">
          <Icon name="send" size={18} />
        </button>
      </form>
      {error && <p className="px-4 pb-2 text-caption text-danger">{error}</p>}
    </div>
  );
}
