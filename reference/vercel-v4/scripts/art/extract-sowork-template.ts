// Reconstruct the public SoWork body atlases as an animation reference.
// No third-party target code is executed. Reference outputs stay outside public/.
// Usage: npx tsx scripts/art/extract-sowork-template.ts
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const root = path.resolve('art-work/sowork-reference');
const out = path.join(root, 'extracted');
const origin = 'https://app.sowork.com/';
const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
// Observed orientation in the extracted artwork. SoWork's labels are not screen compass headings.
const sourceForScreen = { S: 'SE', SE: 'E', E: 'NE', NE: 'N', N: 'NW', NW: 'W', W: 'SW', SW: 'S' } as const;
const screenDirs = Object.keys(sourceForScreen) as (keyof typeof sourceForScreen)[];
type Frame = { filename: string; rotated: boolean; sourceSize: { w: number; h: number }; spriteSourceSize: { x: number; y: number; w: number; h: number }; frame: { x: number; y: number; w: number; h: number } };
type Atlas = { textures: { frames: Frame[] }[] };
const assetId = 'characterA_body_v1+typeA';
const database = JSON.parse(await fs.readFile(path.join(root, 'character_art_database.json'), 'utf8'));
const sources: { url: string; file: string; sha256: string }[] = [];
const coverage: Record<string, { framesPerDirection: number; missing: string[] }> = {};
const animationCells: Record<string, { w: number; h: number }> = {};

async function source(stem: string, extension: string) {
  const file = encodeURIComponent(stem) + extension;
  const target = path.join(root, file);
  let bytes: Buffer;
  try { bytes = await fs.readFile(target); }
  catch {
    const response = await fetch(`${origin}characters/v5/${file}`);
    if (!response.ok) throw new Error(`${response.status}: ${response.url}`);
    bytes = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(target, bytes);
  }
  sources.push({ url: `${origin}characters/v5/${file}`, file, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
  return bytes;
}

async function load(animation: string, allowPartial = false) {
  const layers = [];
  for (const layer of ['body', 'bodyFront']) {
    const spec = database.assets[assetId].layers[layer][animation];
    const stem = `${assetId}_${layer}_${animation}_${spec.type}_${spec.ver}`;
    const atlas = JSON.parse((await source(stem, '.json')).toString()) as Atlas;
    const image = await source(stem, '.png');
    const frames = new Map<string, Frame>();
    for (const texture of atlas.textures) for (const frame of texture.frames) {
      const match = frame.filename.match(/_(N|NE|E|SE|S|SW|W|NW)_(\d+)\.png$/);
      if (!match) throw new Error(`Unrecognized frame ${frame.filename}`);
      const key = `${match[1]}:${Number(match[2])}`;
      if (frames.has(key)) throw new Error(`Duplicate ${key}`);
      if (frame.rotated) throw new Error(`Rotated frame needs explicit unpacking: ${key}`);
      if (!allowPartial && (frame.sourceSize.w !== 200 || frame.sourceSize.h !== 200)) throw new Error(`Unexpected source canvas ${key}`);
      frames.set(key, frame);
    }
    layers.push({ image, frames });
  }
  const count = database.bodyTypes.characterA.animations[animation].numFrames as number;
  const sourceFrames = layers.flatMap(layer => [...layer.frames.values()]);
  const canvas = { w: Math.max(...sourceFrames.map(frame => frame.sourceSize.w)), h: Math.max(...sourceFrames.map(frame => frame.sourceSize.h)) };
  animationCells[animation] = canvas;
  const missing: string[] = [];
  coverage[animation] = { framesPerDirection: count, missing };
  const frames: Buffer[][] = [];
  for (const dir of dirs) {
    const row: Buffer[] = [];
    for (let index = 0; index < count; index++) {
      const composite = [];
      for (const layer of layers) {
        const frame = layer.frames.get(`${dir}:${index}`);
        if (!frame) {
          if (!allowPartial) throw new Error(`Missing ${animation} ${dir}:${index}`);
          missing.push(`${dir}:${index}`);
          continue;
        }
        const { frame: rect, spriteSourceSize: offset } = frame;
        const input = await sharp(layer.image).extract({ left: rect.x, top: rect.y, width: rect.w, height: rect.h }).png().toBuffer();
        // Match the source renderer's centred sourceSize registration for variable canvases.
        composite.push({ input, left: Math.round(offset.x + (canvas.w - frame.sourceSize.w) / 2), top: Math.round(offset.y + (canvas.h - frame.sourceSize.h) / 2) });
      }
      // Restore the authored source canvas. Never crop, recenter or rescale individual poses.
      const png = await sharp({ create: { width: canvas.w, height: canvas.h, channels: 4, background: '#00000000' } }).composite(composite).png().toBuffer();
      row.push(png);
      await fs.writeFile(path.join(out, `${animation}-${dir}-${index}.png`), png);
    }
    frames.push(row);
  }
  return frames;
}

async function pack(rows: Buffer[][], file: string) {
  const cell = await sharp(rows[0][0]).metadata();
  await sharp({ create: { width: rows[0].length * cell.width!, height: rows.length * cell.height!, channels: 4, background: '#00000000' } }).composite(rows.flatMap((row, y) => row.map((input, x) => ({ input, left: x * cell.width!, top: y * cell.height! })))).png().toFile(path.join(out, file));
}

await fs.mkdir(out, { recursive: true });
const walk = await load('walk');
const idle = await load('idle');
await pack(walk, 'walk-8x8.png');
await pack(screenDirs.map(dir => walk[dirs.indexOf(sourceForScreen[dir])]), 'walk-screen-directions-8x8.png');
await pack(idle, 'idle-1x8.png');
await pack(dirs.map((_, row) => [...idle[row], ...walk[row]]), 'idle-walk-9x8.png');
const metadata = {
  source: origin, assetId, purpose: 'Extracted animation reference; not enabled as production artwork',
  cell: { w: 200, h: 200 }, dirs, framesPerDirection: 9,
  sourceDirectionForScreenFacing: sourceForScreen,
  anims: { idle: [0], walk: [1, 2, 3, 4, 5, 6, 7, 8] },
  fps: { idle: 60, walk: 15 }, cycleDurationMs: 8 / 15 * 1000,
  registration: { method: 'Authored 200x200 source canvas restored from spriteSourceSize; no per-frame normalization', canvasCentre: { x: 100, y: 100 }, feetAnchor: 'Not declared by source; do not infer from opaque bounds' },
  layers: ['body', 'bodyFront'], sources,
};
await fs.writeFile(path.join(out, 'animation-template.json'), JSON.stringify(metadata, null, 2));
// Annotated design template with the actual extracted frames and visible registration guides.
const labels = screenDirs.map((dir, r) => `<text x="6" y="${r * 200 + 112}" fill="#334155" font-size="16" font-family="Arial">${dir}</text>`).join('');
const guides = dirs.flatMap((_, r) => Array.from({ length: 8 }, (_, c) => `<rect x="${60 + c * 200}" y="${40 + r * 200}" width="200" height="200" fill="none" stroke="#d8dce8"/><path d="M${160 + c * 200} ${40 + r * 200}v200 M${60 + c * 200} ${140 + r * 200}h200" stroke="#9eabd0" stroke-dasharray="3 5"/>`)).join('');
const headings = Array.from({ length: 8 }, (_, c) => `<text x="${160 + c * 200}" y="25" text-anchor="middle" fill="#334155" font-size="15" font-family="Arial">Frame ${c} · ${Math.round(c / 15 * 1000)} ms</text>`).join('');
const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1660" height="1640">${labels}${guides}${headings}</svg>`);
await sharp({ create: { width: 1660, height: 1640, channels: 4, background: '#eef0f6' } }).composite([{ input: await fs.readFile(path.join(out, 'walk-screen-directions-8x8.png')), left: 60, top: 40 }, { input: svg, left: 0, top: 0 }]).png().toFile(path.join(out, 'walk-template-guide.png'));
await sharp(svg).png().toFile(path.join(out, 'blank-registration-guide.png'));
console.log('Extracted 64 walk frames + 8 idle frames. Rebuilt body/bodyFront layers on their original 200x200 canvases.');
if (process.argv.includes('--all')) {
  const extras = ['sit', 'sitGround', 'jump1', 'dance1', 'idleClock', 'idleFeet', 'sleep', 'laugh1', 'celebrate1', 'angry1', 'inLove1'];
  const catalog = [];
  for (const animation of extras) {
    const rows = await load(animation, true);
    await pack(rows, `${animation}-source-directions.png`);
    await pack(screenDirs.map(dir => rows[dirs.indexOf(sourceForScreen[dir])]), `${animation}-screen-directions.png`);
    catalog.push({ animation, ...database.bodyTypes.characterA.animations[animation], cell: animationCells[animation], dirs: screenDirs, missingLayerFrames: coverage[animation].missing, file: `${animation}-screen-directions.png`, status: coverage[animation].missing.length ? 'partial-source-coverage' : 'complete-selected-body-layers' });
    console.log(`${animation}: ${coverage[animation].missing.length ? 'partial source coverage' : 'all 8 directions'} · ${rows[0].length} frames/direction`);
  }
  await fs.writeFile(path.join(out, 'extended-animation-catalog.json'), JSON.stringify({ assetId, cell: { w: 200, h: 200 }, screenDirs, catalog, declaredAnimations: database.bodyTypes.characterA.animations, note: 'Catalog lists source availability. Career Compass currently implements idle and walk only. Sitting references are poses, not implemented seat interactions.', sources }, null, 2));
}
