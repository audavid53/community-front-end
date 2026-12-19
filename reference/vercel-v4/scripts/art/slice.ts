// Packs baked map art for the sprite engine: ground tiles (full + half size for Lite)
// and prop sprites, plus a manifest per map.
// Usage: npx tsx scripts/art/slice.ts arena training   [--source restyled]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import type { MapArtMeta } from '../../shared/iso';
import { WORK_DIR } from './gemini';

const TILE = 1024;
const OUT = path.resolve('public/assets/generated/maps');

async function sliceMap(map: string, source: string) {
  const bake = path.join(WORK_DIR, 'bake');
  const meta = JSON.parse(fs.readFileSync(path.join(bake, `${map}-meta.json`), 'utf8'));
  // restyled art (if present) replaces the raw bake file by file
  const pick = (name: string) => {
    const restyled = path.join(WORK_DIR, source, name);
    return source !== 'bake' && fs.existsSync(restyled) ? restyled : path.join(bake, name);
  };
  const dir = path.join(OUT, map);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(OUT, 'sprites'), { recursive: true });

  const ground = sharp(pick(`${map}-ground.png`));
  const { width = 0, height = 0 } = await ground.metadata();
  const tiles: MapArtMeta['tiles'] = [];
  for (let row = 0; row * TILE < height; row++)
    for (let col = 0; col * TILE < width; col++) {
      const w = Math.min(TILE, width - col * TILE);
      const h = Math.min(TILE, height - row * TILE);
      const file = `${map}/g_${row}_${col}.webp`;
      const tile = sharp(pick(`${map}-ground.png`)).extract({ left: col * TILE, top: row * TILE, width: w, height: h });
      const buf = await tile.png().toBuffer();
      // skip fully transparent tiles (outside the island)
      const { channels } = await sharp(buf).stats();
      if (channels[3] && channels[3].max === 0) continue;
      await sharp(buf).webp({ quality: 88, alphaQuality: 90 }).toFile(path.join(OUT, file));
      await sharp(buf).resize(Math.ceil(w / 2), Math.ceil(h / 2)).webp({ quality: 80, alphaQuality: 80 }).toFile(path.join(OUT, file.replace('.webp', '.lite.webp')));
      tiles.push({ file, col, row, w, h });
    }

  const sprites: MapArtMeta['sprites'] = {};
  for (const [key, s] of Object.entries(meta.sprites as Record<string, { w: number; h: number; ax: number; ay: number }>)) {
    const file = `sprites/${key}.webp`;
    await sharp(pick(`sprite-${key}.png`)).resize(s.w, s.h, { fit: 'fill' }).webp({ quality: 90, alphaQuality: 100 }).toFile(path.join(OUT, file));
    sprites[key] = { file, ...s };
  }

  const out: MapArtMeta = { map, px: meta.px, width: meta.width, height: meta.height, origin: meta.origin, tile: TILE, tiles, sprites };
  fs.writeFileSync(path.join(OUT, `${map}.json`), JSON.stringify(out));
  console.log(`${map}: ${tiles.length} ground tiles, ${Object.keys(sprites).length} sprites`);
}

const args = process.argv.slice(2);
const source = args.includes('--source') ? args[args.indexOf('--source') + 1] : 'bake';
const maps = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--source');
for (const m of maps.length ? maps : ['arena', 'training']) await sliceMap(m, source);
