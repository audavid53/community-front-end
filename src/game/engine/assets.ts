/**
 * Optional art loader. Every visual has a procedural fallback, so the game runs with no image files.
 * When the GPT asset agent delivers art, it adds entries to /public/assets/arena/manifest.json:
 *   { "version": 1, "assets": { "building.cafe": "buildings/cafe.png", ... } }
 * Keys and sizes are listed in ASSET-BRIEF.md.
 */
const images = new Map<string, HTMLImageElement>();
let loaded = false;

export async function loadManifest(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const res = await fetch('/assets/arena/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return;
    const json = await res.json() as { assets?: Record<string, string> };
    const entries = Object.entries(json.assets ?? {});
    await Promise.all(entries.map(([key, path]) => new Promise<void>(resolve => {
      const img = new Image();
      img.onload = () => { images.set(key, img); resolve(); };
      img.onerror = () => resolve();
      img.src = '/assets/arena/' + path.replace(/^\/+/, '');
    })));
  } catch { /* no manifest: procedural art only */ }
}

export const art = (key: string): HTMLImageElement | undefined => images.get(key);
export const hasArt = (key: string) => images.has(key);
