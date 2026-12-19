import { useEffect, useRef, type ReactNode } from 'react';
import type { Look } from '../game/types';
import { drawPortrait } from '../game/engine/character';
import { useGame } from '../game/store';

export function Portrait({ look, size = 56, artKey }: { look: Look; size?: number; artKey?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) drawPortrait(ref.current, look, artKey); }, [look.skin, look.hair, look.hairColor, look.outfit, look.body, artKey]);
  return <canvas ref={ref} width={128} height={128} style={{ width: size, height: size }} className="portrait" />;
}

export function Modal({ title, sub, children, onClose, wide, icon }: { title: string; sub?: string; children: ReactNode; onClose?: () => void; wide?: boolean; icon?: string }) {
  const close = onClose ?? (() => useGame.getState().setPanel(null));
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  return (
    <div className="overlay" onPointerDown={e => { if (e.target === e.currentTarget) close(); }}>
      <section className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head">
          {icon && <span className="modal-icon" aria-hidden>{icon}</span>}
          <div><h2>{title}</h2>{sub && <p className="sub">{sub}</p>}</div>
          <button className="x" onClick={close} aria-label="Close">✕</button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return <div className="tabs" role="tablist">{tabs.map(t => <button key={t.id} role="tab" aria-selected={value === t.id} className={value === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>{t.label}</button>)}</div>;
}

export const Coin = ({ n }: { n: number }) => <span className="coin-amt"><i className="coin" />{n.toLocaleString()}</span>;
export const Bolt = ({ n }: { n: number }) => <span className="bolt-amt">⚡{n}</span>;

export function Lock({ children }: { children: ReactNode }) { return <div className="lock-note"><span aria-hidden>🔒</span><div>{children}</div></div>; }
