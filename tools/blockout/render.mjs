// Renders the shared base body + layers into sprite atlases for the game.
// Usage: node tools/blockout/render.mjs [comboId ...]   (default: all combos)
// Output: public/assets/arena/people/<combo>/<layer>.png and public/assets/arena/people/people.json
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'public/assets/arena/people');
// body a = straight build, body b = curved build; hair 'native' keeps the model's own hair
export const COMBOS = {
  a_native: { body: 'a', hair: 'native' },
  a_lowcut: { body: 'a', hair: 'lowcut' },
  a_afro: { body: 'a', hair: 'afro' },
  a_cap: { body: 'a', hair: 'lowcut', hat: 'cap' },
  b_native: { body: 'b', hair: 'native' },
  b_braids: { body: 'b', hair: 'braids' },
  b_puff: { body: 'b', hair: 'puff' },
  b_afro: { body: 'b', hair: 'afro' },
  b_gele: { body: 'b', hair: 'gele' },
  b_hijab: { body: 'b', hair: 'hijab' },
};
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(COMBOS);
fs.mkdirSync(OUT, { recursive: true });
const manifestPath = path.join(OUT, 'people.json');
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { version: 1, combos: {} };
const srv = await serve();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page error', e.message));
await page.goto('http://localhost:5199/tools/blockout/index.html');
await page.waitForFunction('window.ready');
for (const id of want) {
  const t0 = Date.now();
  const res = await page.evaluate((spec) => window.B.renderSheet(spec), COMBOS[id]);
  const dir = path.join(OUT, id); fs.mkdirSync(dir, { recursive: true });
  for (const [layer, url] of Object.entries(res.images)) fs.writeFileSync(path.join(dir, layer + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
  manifest.cell = res.cell; manifest.fps = res.fps;
  manifest.combos[id] = { spec: COMBOS[id], layers: Object.keys(res.images), frames: res.frames };
  console.log(id, ((Date.now() - t0) / 1000).toFixed(1) + 's', Object.keys(res.images).join(','));
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
}
await browser.close(); srv.close();
