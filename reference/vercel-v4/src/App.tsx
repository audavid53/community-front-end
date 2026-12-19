import { CommunityTabs, MobileNav, Sidebar, Toasts, TopBar } from './components/Shell';
import { Tutorial } from './components/Tutorial';
import { useStore } from './lib/store';
import { ArenaPage } from './pages/Arena';
import { ChatPage } from './pages/Chat';
import { UpskillPage } from './pages/Upskill';
export function App() {
  const ready = useStore(state => state.ready), tab = useStore(state => state.tab);
  return <div className="min-h-full"><Sidebar />{import.meta.env.VITE_HOSTED_PREVIEW && <div className="fixed bottom-16 left-3 z-[80] max-w-[220px] rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 md:bottom-3">v4 hosted preview · progress may reset. Shared persistent storage is not connected.</div>}<div className="min-h-[100dvh] pb-14 md:pb-0 lg:pl-[220px]"><TopBar /><CommunityTabs /><main>{!ready ? <div role="status" className="flex h-[60vh] items-center justify-center text-label text-text-secondary">Connecting to your community…</div> : tab === 'arena' ? <ArenaPage /> : tab === 'upskill' ? <UpskillPage /> : <ChatPage />}</main></div><MobileNav /><Toasts /><Tutorial /></div>;
}

