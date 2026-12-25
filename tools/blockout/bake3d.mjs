// Usage: node tools/blockout/bake3d.mjs   -> public/assets/g3/person_a.json, person_b.json
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
const srv = await serve(5199);
const b = await chromium.launch({ executablePath: process.env.ARENA_CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage(); page.on('pageerror', (e) => console.error('page error', e.message));
await page.goto('http://127.0.0.1:5199/tools/blockout/bake3d.html'); await page.waitForFunction('window.ready');
fs.mkdirSync('public/assets/g3', { recursive: true });
for (const body of ['a', 'b']) {
  const out = await page.evaluate((x) => window.bakePerson(x), body);
  if (body === 'b') { delete out.nor; delete out.pos; delete out.slot; delete out.sk; delete out.wt; delete out.idx; delete out.inv; } // same mesh, other proportions
  fs.writeFileSync(`public/assets/g3/person_${body}.json`, JSON.stringify(out));
  console.log(body, (fs.statSync(`public/assets/g3/person_${body}.json`).size / 1024) | 0, 'KB', out.pos ? out.pos.length / 3 + ' verts' : '', Object.entries(out.clips).map(([k, v]) => k + ':' + v.d).join(' '));
}
await b.close(); srv.close();
