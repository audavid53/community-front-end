// Pick one of the generated characters.
import { CHARACTER_BASES, type AvatarLook } from '../../shared/types';
import { usePortrait } from './ui';

function CharacterTile({ base, selected, onPick }: { base: string; selected: boolean; onPick: () => void }) {
  const url = usePortrait({ base }, 'full');
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={selected}
      aria-label={`Character ${base}`}
      className={'flex aspect-[2/3] items-end justify-center overflow-hidden rounded-[16px] border-2 bg-[#DFF2FB] transition-colors ' + (selected ? 'border-primary bg-primary-soft' : 'border-transparent hover:border-primary-border')}
    >
      {url ? <img src={url} alt="" className="h-full w-full object-contain" draggable={false} /> : <span className="m-auto h-6 w-6 animate-pulse rounded-full bg-white/70" />}
    </button>
  );
}

export function AvatarEditor({ value, onChange }: { value: AvatarLook; onChange: (look: AvatarLook) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-label">Character</span>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {CHARACTER_BASES.map((b) => (
          <CharacterTile key={b} base={b} selected={value.base === b} onPick={() => onChange({ base: b })} />
        ))}
      </div>
      {CHARACTER_BASES.length < 2 && <p className="text-caption text-text-tertiary">More characters are on the way.</p>}
    </div>
  );
}

export function AvatarFull({ look, size = 200 }: { look: AvatarLook; size?: number }) {
  const url = usePortrait(look, 'full');
  return (
    <span className="flex items-end justify-center" style={{ width: size * (2 / 3), height: size }}>
      {url && <img src={url} alt="Your avatar" className="h-full w-full object-contain" draggable={false} />}
    </span>
  );
}
