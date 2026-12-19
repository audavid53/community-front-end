// Graphics quality presets and per-layer toggles (modelled on SoWork's m2 / lite /
// schematicOnly modes). The first visit picks a preset from a quick device check.

export type Preset = 'normal' | 'lite' | 'schematic';
export type Layer = 'ground' | 'furniture' | 'shadows' | 'characters' | 'zones';

export interface Quality {
  preset: Preset;
  resolution: number; // cap on device pixel ratio
  maxFps: number;
  liteTiles: boolean; // half-size ground art
  layers: Record<Layer, boolean>;
}

export const PRESETS: Record<Preset, Omit<Quality, 'preset'>> = {
  normal: { resolution: 2, maxFps: 60, liteTiles: false, layers: { ground: true, furniture: true, shadows: true, characters: true, zones: false } },
  lite: { resolution: 1, maxFps: 30, liteTiles: true, layers: { ground: true, furniture: true, shadows: false, characters: true, zones: false } },
  schematic: { resolution: 1, maxFps: 30, liteTiles: true, layers: { ground: false, furniture: false, shadows: false, characters: true, zones: true } },
};

export const PRESET_LABEL: Record<Preset, string> = { normal: 'Normal', lite: 'Lite', schematic: 'Simplified' };
export const LAYER_LABEL: Record<Layer, string> = { ground: 'Floors & walls', furniture: 'Furniture & trees', shadows: 'Shadows', characters: 'People', zones: 'Room outlines' };

const KEY = 'cc_graphics';
const listeners = new Set<(q: Quality) => void>();

function webglOk(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** A ~50 ms CPU check plus device hints, like SoWork's startup benchmark. */
export function detectPreset(): Preset {
  if (!webglOk()) return 'schematic';
  const nav = navigator as Navigator & { deviceMemory?: number };
  const start = performance.now();
  let n = 0;
  let acc = 0;
  while (performance.now() - start < 50) {
    for (let i = 0; i < 2000; i++) acc += Math.sqrt(i * n);
    n++;
  }
  void acc;
  const score = n; // loops completed in 50 ms
  const lowMemory = (nav.deviceMemory ?? 8) <= 2;
  const fewCores = (navigator.hardwareConcurrency ?? 8) <= 4;
  if (score < 40 || (lowMemory && fewCores)) return 'schematic';
  if (score < 120 || lowMemory || fewCores || matchMedia('(pointer: coarse)').matches) return 'lite';
  return 'normal';
}

export function getQuality(): Quality {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Quality | null;
    if (saved?.preset !== 'schematic' && localStorage.getItem('cc_simple_mode') === '1') return { preset: 'schematic', ...PRESETS.schematic, layers: { ...PRESETS.schematic.layers } };
    if (saved?.preset && PRESETS[saved.preset]) return { ...PRESETS[saved.preset], ...saved, layers: { ...PRESETS[saved.preset].layers, ...saved.layers } };
  } catch {
    /* storage unavailable */
  }
  const preset = detectPreset();
  const q = { preset, ...PRESETS[preset] };
  save(q);
  return q;
}

function save(q: Quality) {
  try {
    localStorage.setItem(KEY, JSON.stringify(q));
  } catch {
    /* storage unavailable */
  }
}

export function setPreset(preset: Preset) {
  const previous = getQuality().preset;
  const q = { preset, ...PRESETS[preset], layers: { ...PRESETS[preset].layers } };
  save(q);
  try {
    localStorage.setItem('cc_simple_mode', preset === 'schematic' ? '1' : '0');
    if (preset === 'schematic' && previous !== 'schematic') localStorage.setItem('cc_full_preset', previous);
  } catch { /* storage unavailable */ }
  listeners.forEach((l) => l(q));
}

/** The full-world preset to return to when leaving Simplified view. */
export function fullPreset(): Preset {
  try {
    const saved = localStorage.getItem('cc_full_preset') as Preset | null;
    if (saved === 'normal' || saved === 'lite') return saved;
  } catch { /* storage unavailable */ }
  return 'normal';
}

export function setLayer(layer: Layer, on: boolean) {
  const q = getQuality();
  q.layers[layer] = on;
  save(q);
  listeners.forEach((l) => l(q));
}

export function onQuality(fn: (q: Quality) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
