import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { AvatarLook } from '../../shared/types';
import { characterFull, characterPortrait } from '../world2d/characters';

export function Icon({ name, className = '', filled = false, size = 20 }: { name: string; className?: string; filled?: boolean; size?: number }) {
  return (
    <span
      aria-hidden
      className={'material-symbols-outlined select-none leading-none ' + className}
      style={{ fontSize: size, fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 500` }}
    >
      {name}
    </span>
  );
}

type Variant = 'primary' | 'dark' | 'outline' | 'ghost' | 'white' | 'success';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-deep',
  dark: 'bg-ink text-white hover:bg-black',
  outline: 'border-[1.5px] border-primary text-primary hover:bg-primary-soft',
  ghost: 'text-text-secondary hover:bg-panel border border-line',
  white: 'bg-white text-ink hover:bg-primary-soft',
  success: 'bg-success-ink text-white hover:bg-success',
};

export function Button({
  variant = 'primary',
  icon,
  trailing,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: string; trailing?: string }) {
  return (
    <button
      {...rest}
      className={
        'inline-flex min-h-[40px] items-center justify-center gap-2 rounded px-5 py-2 text-label font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ' +
        VARIANTS[variant] +
        ' ' +
        className
      }
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
      {trailing && <Icon name={trailing} size={18} />}
    </button>
  );
}

export function TextLink({ children, onClick, icon = 'chevron_right' }: { children: ReactNode; onClick?: () => void; icon?: string }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-0.5 text-label font-bold text-primary hover:underline">
      {children}
      <Icon name={icon} size={18} />
    </button>
  );
}

export function Progress({ value, className = '', fill = 'bg-primary', track = 'bg-locked', height = 8 }: { value: number; className?: string; fill?: string; track?: string; height?: number }) {
  return (
    <div className={'w-full overflow-hidden rounded-full ' + track + ' ' + className} style={{ height }}>
      <div className={'h-full rounded-full transition-[width] duration-500 ease-out ' + fill} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export function Coin({ size = 18 }: { size?: number }) {
  return <Icon name="monetization_on" filled size={size} className="text-coin" />;
}

/** Portrait cut from the avatar's sprite sheet ('head' crop by default, 'full' for previews). */
export function usePortrait(look: AvatarLook | undefined, kind: 'head' | 'full' = 'head', px = 128) {
  const [url, setUrl] = useState<string | null>(null);
  const base = look?.base ?? '';
  useEffect(() => {
    if (!base) return;
    let alive = true;
    (kind === 'full' ? characterFull(base) : characterPortrait(base, px)).then((u) => alive && setUrl(u)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [base, kind, px]);
  return url;
}

export function AvatarBadge({ look, size = 40, ring, className = '' }: { look: AvatarLook; size?: number; ring?: string; className?: string }) {
  const url = usePortrait(look, 'head', size > 64 ? 256 : 128);
  return (
    <span
      className={'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#BFE6F7] ' + className}
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 2px ${ring}` : undefined }}
    >
      {url && <img src={url} alt="" draggable={false} style={{ width: size, height: size }} />}
    </span>
  );
}

export function Modal({ open, onClose, children, width = 560, label }: { open: boolean; onClose?: () => void; children: ReactNode; width?: number; label: string }) {
  useEffect(() => {
    if (!open || !onClose) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="max-h-[92vh] w-full animate-fade overflow-y-auto rounded-t-lg border border-line bg-white shadow-lift sm:rounded-lg"
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function Chip({ children, tone = 'neutral', icon }: { children: ReactNode; tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'locked'; icon?: string }) {
  const tones = {
    neutral: 'bg-page-bg text-ink',
    primary: 'bg-primary-soft text-primary',
    success: 'bg-success-soft text-success-ink',
    warning: 'bg-warning-soft text-warning-ink',
    danger: 'bg-danger-soft text-danger',
    locked: 'bg-locked text-text-tertiary',
  };
  return (
    <span className={'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-bold ' + tones[tone]}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}

export function useInterval(fn: () => void, ms: number) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const id = setInterval(() => ref.current(), ms);
    return () => clearInterval(id);
  }, [ms]);
}
