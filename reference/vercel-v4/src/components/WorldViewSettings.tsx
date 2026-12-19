import { useEffect, useState } from 'react';
import { getQuality, onQuality, setPreset, type Preset } from '../world2d/quality';

export function WorldViewSettings() {
  const [preset, update] = useState<Preset>(() => getQuality().preset);
  useEffect(() => onQuality(quality => update(quality.preset)), []);
  return <label className="flex items-center gap-2 text-caption font-semibold text-text-secondary">View
    <select aria-label="World view" value={preset} onChange={event => setPreset(event.target.value as Preset)} className="max-w-[140px] rounded-md border border-line bg-white px-2 py-2 text-caption font-semibold text-ink">
      <option value="normal">Detailed</option><option value="lite">Lite</option><option value="schematic">Simplified</option>
    </select>
  </label>;
}
