// Renders the shared base body + layers into sprite atlases for the game.
// Usage: node tools/blockout/render.mjs [comboId ...]   (default: all combos)
// Use --environment to render aligned building and room sprites instead.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { SCENES } from '../../src/game/scenes/index.ts';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = path.join(ROOT, 'public/assets/arena/people');
// body a = straight build, body b = curved build; hair 'native' keeps the model's own hair
export const COMBOS = {
  a_native: { body: 'a', hair: 'native' },
  a_lowcut: { body: 'a', hair: 'lowcut' },
  a_afro: { body: 'a', hair: 'afro' },
  a_cap: { body: 'a', hair: 'lowcut', hat: 'cap' },
  b_long: { body: 'b', hair: 'long' },
  b_braids: { body: 'b', hair: 'braids' },
  b_puff: { body: 'b', hair: 'puff' },
  b_afro: { body: 'b', hair: 'afro' },
  b_gele: { body: 'b', hair: 'gele' },
  b_hijab: { body: 'b', hair: 'hijab' },
};
const args = process.argv.slice(2);
const environment = args[0] === '--environment';
const want = args.length ? args : Object.keys(COMBOS);
if (!environment && want.some(id => !Object.hasOwn(COMBOS, id))) throw new Error('Unknown character combination');
fs.mkdirSync(OUT, { recursive: true });
const manifestPath = path.join(OUT, 'people.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { version: 1, combos: {} };
const port = environment ? 5200 : 5199;
const srv = await serve(port);
const browser = await chromium.launch({ executablePath: process.env.ARENA_CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page error', e.message));
try {
await page.goto(`http://127.0.0.1:${port}/tools/blockout/index.html`);
await page.waitForFunction('window.ready');
if (environment) {
  const arena = path.dirname(OUT);
  const entries = {};
  for (const building of SCENES.city.props.filter(prop => prop.building)) {
    const id = building.building.scene;
    for (const [kind, spec, folder] of [['building', building, 'buildings'], ['interior', SCENES[id], 'interiors']]) {
      const result = await page.evaluate(({ spec, kind }) => window.B.renderEnvironment(spec, kind), { spec, kind });
      const file = `fit/${folder}/${id}.webp`;
      fs.mkdirSync(path.join(arena, 'fit', folder), { recursive: true });
      fs.writeFileSync(path.join(arena, file), Buffer.from(result.image.split(',')[1], 'base64'));
      entries[`${kind}.${id}`] = { file, ax: result.ax, ay: result.ay, anchor: kind === 'building' ? 'front' : 'back' };
    }
    console.log('Rendered', id);
  }
  fs.writeFileSync(path.join(arena, 'fit.json'), JSON.stringify(entries, null, 2) + '\n');
}
for (const id of environment ? [] : want) {
  const t0 = Date.now();
  const res = await page.evaluate((spec) => window.B.renderSheet(spec), COMBOS[id]);
  const dir = path.join(OUT, id); fs.mkdirSync(dir, { recursive: true });
  for (const [layer, url] of Object.entries(res.images)) fs.writeFileSync(path.join(dir, layer + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
  manifest.cell = res.cell; manifest.fps = res.fps;
  manifest.combos[id] = { spec: COMBOS[id], layers: Object.keys(res.images), frames: res.frames };
  console.log(id, ((Date.now() - t0) / 1000).toFixed(1) + 's', Object.keys(res.images).join(','));
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
}
} finally {
  await browser.close();
  srv.close();
}
