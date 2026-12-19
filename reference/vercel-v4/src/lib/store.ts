import { create } from 'zustand';
import type {
  AutoReport,
  ChatMessage,
  Conversation,
  InteractionRequest,
  Profile,
  PublicPlayer,
  ShiftState,
  Submission,
  Team,
  Toast,
} from '../../shared/types';
import { socket, getUserId } from './socket';
import { livePositions } from '../world/live';

export type Tab = 'arena' | 'upskill' | 'chat';

interface TeamPayload {
  team: Team;
  submissions: Submission[];
}

interface State {
  connected: boolean;
  ready: boolean;
  me: Profile | null;
  people: Record<string, PublicPlayer>;
  convos: Record<string, Conversation>;
  messages: Record<string, ChatMessage[]>;
  requests: InteractionRequest[];
  team: TeamPayload | null;
  shift: ShiftState | null;
  toasts: Toast[];
  tab: Tab;
  activeConvo: string | null;
  miniChat: string | null;
  lastRead: Record<string, number>;
  typing: Record<string, number>; // convoId -> until timestamp
  tutorialOpen: boolean;
  /** Guided tour progress; lives in this browser so it survives reloads. */
  tour: { active: boolean; step: number };
  /** One-off things the tour waits for that the server doesn't track (e.g. 'moved'). */
  flags: Record<string, boolean>;
  awayReport: AutoReport | null;
  jobBoardOpen: boolean;
  /** Length of a game day on the server; daily task quotas reset each day. */
  dayMs: number;
  /** Camera and microphone choices from the Join screen. Media is previewed locally only. */
  joined: { camera: boolean; mic: boolean } | null;
  joinOpen: boolean;
  /** You chose Take break: Autopilot waits until you choose Back to work. */
  onBreak: boolean;
  statsOpen: boolean;
  /** Left Work panel: open state and tab. */
  workPanel: { open: boolean; tab: 'jobs' | 'people' | 'rooms' };
  setTab: (t: Tab) => void;
  openConvo: (id: string | null) => void;
  setMiniChat: (id: string | null) => void;
  markRead: (convoId: string) => void;
  pushToast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
  setShift: (s: ShiftState | null) => void;
  setTutorialOpen: (v: boolean) => void;
  setTour: (t: { active: boolean; step: number }) => void;
  setFlag: (k: string) => void;
  setAwayReport: (r: AutoReport | null) => void;
  setJobBoardOpen: (v: boolean) => void;
  setJoined: (v: { camera: boolean; mic: boolean } | null) => void;
  setJoinOpen: (v: boolean) => void;
  setOnBreak: (v: boolean) => void;
  setStatsOpen: (v: boolean) => void;
  setWorkPanel: (v: Partial<{ open: boolean; tab: 'jobs' | 'people' | 'rooms' }>) => void;
}

function loadTour(): { active: boolean; step: number } {
  try {
    return JSON.parse(localStorage.getItem('cc_tour') ?? 'null') ?? { active: false, step: 0 };
  } catch {
    return { active: false, step: 0 };
  }
}

function loadLastRead(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem('cc_last_read') ?? '{}');
  } catch {
    return {};
  }
}

export const useStore = create<State>((set, get) => ({
  connected: false,
  ready: false,
  me: null,
  people: {},
  convos: {},
  messages: {},
  requests: [],
  team: null,
  shift: null,
  toasts: [],
  tab: 'arena',
  activeConvo: null,
  miniChat: null,
  lastRead: loadLastRead(),
  typing: {},
  tutorialOpen: false,
  tour: loadTour(),
  flags: {},
  awayReport: null,
  jobBoardOpen: false,
  dayMs: 86_400_000,
  joined: null,
  joinOpen: false,
  onBreak: false,
  statsOpen: false,
  // phones start with the map uncovered
  workPanel: { open: typeof window === 'undefined' || window.innerWidth >= 768, tab: 'jobs' },
  setTab: (tab) => {
    set({ tab });
    get().setFlag('tab-' + tab);
  },
  openConvo: (id) => {
    set({ activeConvo: id });
    if (id) get().markRead(id);
  },
  setMiniChat: (id) => {
    set({ miniChat: id });
    if (id) get().markRead(id);
  },
  markRead: (convoId) => {
    const lastRead = { ...get().lastRead, [convoId]: Date.now() };
    set({ lastRead });
    try {
      localStorage.setItem('cc_last_read', JSON.stringify(lastRead));
    } catch {
      /* storage unavailable */
    }
  },
  pushToast: (t) => {
    const id = Math.random().toString(36).slice(2);
    set({ toasts: [...get().toasts, { ...t, id }].slice(-4) });
    setTimeout(() => get().dismissToast(id), 4500);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  setShift: (shift) => set({ shift }),
  setTutorialOpen: (tutorialOpen) => set({ tutorialOpen }),
  setTour: (tour) => {
    set({ tour });
    try {
      localStorage.setItem('cc_tour', JSON.stringify(tour));
    } catch {
      /* storage unavailable */
    }
  },
  setFlag: (k) => set({ flags: { ...get().flags, [k]: true } }),
  setAwayReport: (awayReport) => set({ awayReport }),
  setJobBoardOpen: (jobBoardOpen) => set({ jobBoardOpen }),
  setJoined: (joined) => {
    set({ joined });
    if (joined) get().setFlag('joined');
  },
  setJoinOpen: (joinOpen) => set({ joinOpen }),
  setOnBreak: (onBreak) => {
    set({ onBreak });
    if (onBreak) get().setFlag('tookBreak');
  },
  setStatsOpen: (statsOpen) => {
    set({ statsOpen });
    if (statsOpen) get().setFlag('statsOpened');
  },
  setWorkPanel: (v) => {
    const workPanel = { ...get().workPanel, ...v };
    set({ workPanel });
    if (workPanel.open) get().setFlag('panel-' + workPanel.tab);
  },
}));

export function unreadCount(convoId: string): number {
  const s = useStore.getState();
  const me = s.me?.id;
  const since = s.lastRead[convoId] ?? 0;
  return (s.messages[convoId] ?? []).filter((m) => m.at > since && m.from !== me && !m.system).length;
}

let started = false;

/** Run after a reconnect (e.g. the server restarted), so the world can re-send where you are. */
export const reconnectHooks = new Set<() => void>();

export function connect() {
  if (started) return;
  started = true;
  const st = useStore;

  socket.on('connect', () => {
    st.setState({ connected: true });
    const wasReady = st.getState().ready;
    socket.emit('hello', { userId: getUserId() }, (res: any) => {
      if (res?.error) return;
      const people: Record<string, PublicPlayer> = {};
      for (const p of res.people as PublicPlayer[]) {
        people[p.id] = p;
        if (p.online) livePositions.set(p.id, p);
      }
      const convos: Record<string, Conversation> = {};
      for (const c of res.convos as Conversation[]) convos[c.id] = c;
      st.setState({
        ready: true,
        me: res.profile,
        people,
        convos,
        messages: res.messages,
        requests: res.requests,
        team: res.team,
        shift: res.shift,
        tutorialOpen: !res.profile.tutorialDone,
        awayReport: res.autoReport ?? null,
        dayMs: res.dayMs ?? 86_400_000,
      });
      if (wasReady) reconnectHooks.forEach((hook) => hook());
    });
  });
  socket.on('disconnect', () => st.setState({ connected: false }));

  socket.on('profile', (p: Profile) => st.setState({ me: p }));

  socket.on('player:update', (p: PublicPlayer) => {
    st.setState({ people: { ...st.getState().people, [p.id]: p } });
    if (p.online) livePositions.set(p.id, p);
    else livePositions.delete(p.id);
  });

  socket.on('player:move', (m: { id: string; x: number; y: number; dir: number; moving: boolean }) => {
    livePositions.move(m.id, m.x, m.y, m.dir, m.moving);
  });

  socket.on('toast', (t: Toast) => st.getState().pushToast(t));

  socket.on('convo', (c: Conversation) => st.setState({ convos: { ...st.getState().convos, [c.id]: c } }));

  socket.on('chat:message', (m: ChatMessage) => {
    const s = st.getState();
    const list = [...(s.messages[m.convoId] ?? []), m];
    const typing = { ...s.typing };
    delete typing[m.convoId];
    st.setState({ messages: { ...s.messages, [m.convoId]: list }, typing });
    const viewing = (s.tab === 'chat' && s.activeConvo === m.convoId) || s.miniChat === m.convoId;
    if (viewing) s.markRead(m.convoId);
  });

  socket.on('chat:typing', (t: { convoId: string }) => {
    st.setState({ typing: { ...st.getState().typing, [t.convoId]: Date.now() + 3000 } });
  });

  socket.on('interact:incoming', (r: InteractionRequest) => {
    const s = st.getState();
    if (!s.requests.some((x) => x.id === r.id)) st.setState({ requests: [...s.requests, r] });
  });

  socket.on('interact:resolved', (r: { id: string }) => {
    st.setState({ requests: st.getState().requests.filter((x) => x.id !== r.id) });
  });

  socket.on('open:chat', ({ convoId }: { convoId: string }) => {
    const s = st.getState();
    if (s.tab === 'chat') s.openConvo(convoId);
    else s.setMiniChat(convoId);
  });

  socket.on('team', (payload: TeamPayload | null) => st.setState({ team: payload }));
  socket.on('shift', (shift: ShiftState) => {
    st.setState({ shift });
    if (!shift.done) st.getState().setFlag('taskStarted');
  });
  socket.on('seated', () => st.getState().setFlag('seated'));

  socket.connect();
}
