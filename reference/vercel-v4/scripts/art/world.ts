// Re-textures baked map tiles and prop sprites with Gemini, keeping their layout.
// Usage: npx tsx scripts/art/world.ts [tile-cafe,prop-f_desk,...]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { callCount, generate, WORK_DIR } from './gemini';
import { chromaKey, toRgba } from './postprocess';

const WORLD_STYLE = [
  'Restyle this isometric game render into premium hand-painted 3D game art for a cosy office life-sim (warm, inviting, high detail).',
  'Add rich materials: real wood grain on floors and tables, woven fabric on chairs and sofas, ceramic, brushed metal, glass reflections, lush leafy plants, soft ambient occlusion and gentle sunlight.',
  'Keep EXACTLY the same camera angle, composition, object positions, sizes, outlines and number of objects — do not move, add or remove anything. Keep any text the same.',
  'No characters or people. Not flat vector, not cel-shaded, not pixel art.',
].join(' ');

async function onMagenta(png: Buffer): Promise<Buffer> {
  const meta = await sharp(png).metadata();
  return sharp({ create: { width: meta.width!, height: meta.height!, channels: 4, background: '#FF00FF' } })
    .composite([{ input: png }])
    .png()
    .toBuffer();
}

async function main() {
  const bakeDir = path.join(WORK_DIR, 'bake');
  const wanted = process.argv[2]?.split(',');
  const names = fs
    .readdirSync(bakeDir)
    .filter((f) => f.endsWith('.png'))
    .map((f) => f.replace(/\.png$/, ''))
    .filter((n) => !wanted || wanted.includes(n));
  const outDir = path.resolve('public/assets/generated/world');
  fs.mkdirSync(outDir, { recursive: true });
  const before = callCount();

  for (const name of names) {
    const src = fs.readFileSync(path.join(bakeDir, name + '.png'));
    const isProp = name.startsWith('prop-');
    const input = isProp ? await onMagenta(src) : src;
    const meta = await sharp(src).metadata();
    const out = await generate({
      name: `world-${name}`,
      aspectRatio: '1:1',
      images: [input],
      prompt: isProp
        ? `${WORLD_STYLE} This is a single piece of furniture on a flat pure magenta (#FF00FF) background: keep that background solid magenta and never use magenta on the object.`
        : `${WORLD_STYLE} Keep black areas black (empty sky).`,
    });
    // back to the bake's exact pixel size so it lines up with the grid
    let result = await sharp(out).resize(meta.width, meta.height, { fit: 'fill' }).png().toBuffer();
    if (isProp) {
      const keyed = chromaKey(await toRgba(result));
      result = await sharp(keyed.data, { raw: { width: keyed.w, height: keyed.h, channels: 4 } }).png().toBuffer();
    }
    await sharp(result).webp({ quality: 90, alphaQuality: 100 }).toFile(path.join(outDir, name + '.webp'));
    fs.copyFileSync(path.join(bakeDir, name + '.png'), path.join(outDir, name + '.before.png'));
    console.log(`  ${name}: done`);
  }
  console.log(`done — Gemini calls this run: ${callCount() - before}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
