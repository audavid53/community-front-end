import { useEffect, useState } from 'react';
import { useGame, readOnboarding } from './game/store';
import { loadManifest } from './game/engine/assets';
import { loadPeople } from './game/iso/sprites';
import World from './game/engine/World';
import Entry from './ui/Entry';
import Hud from './ui/Hud';
import Panels from './ui/Panels';
import { useShift } from './game/shift';

// Debug handle for testers and the integrating developer (e.g. __arena.getState()).
(window as unknown as { __arena: typeof useGame }).__arena = useGame;
(window as unknown as { __arenaShift: typeof useShift }).__arenaShift = useShift;

export default function App() {
  const created = useGame(s => s.created);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([loadManifest(), loadPeople()]).finally(() => setReady(true));
    // Coming back from the onboarding: refresh the profile (name, age group, admission status).
    const params = new URLSearchParams(location.search);
    // Preview an imported character sheet on the player: ?sprite=kene (empty value goes back to the layered base).
    if (params.has('sprite')) {
      const sprite = params.get('sprite') || undefined;
      useGame.setState(s => ({ look: { ...s.look, sprite } }));
    }
    if (params.get('from') === 'onboarding') {
      const ob = readOnboarding();
      if (ob) useGame.setState(s => ({ profile: { ...s.profile, ...ob, first: s.created && s.profile.first ? s.profile.first : ob.first ?? '' } }));
      history.replaceState(null, '', '/');
    } else if (params.has('skip')) history.replaceState(null, '', '/');
    const id = setInterval(() => useGame.getState().tick(), 5000);
    return () => clearInterval(id);
  }, []);

  if (!ready) return <div className="loading"><div className="spinner" />Loading the Arena…</div>;
  if (!created) return <Entry />;
  return (
    <div className="game">
      <World />
      <Hud />
      <Panels />
    </div>
  );
}
