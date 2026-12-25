// Renders every person, vehicle, building and object in the game as a transparent PNG from the game camera's angle. Needs the dev server.
// Usage: node tools/film/sprites.mjs <output folder> [part 0..n-1] [n]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
const [, , out, part = '0', n = '1'] = process.argv; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
await p.goto(`${process.env.BASE ?? 'http://127.0.0.1:5173'}/tools/film/sprites.html`); await p.waitForFunction('window.ready', { timeout: 60000 }); const jobs = await p.evaluate('window.jobs'); const list = {};
for (let i = +part; i < jobs.length; i += +n) { const j = jobs[i]; if (process.env.ONLY && !j.folder.match(process.env.ONLY)) continue; const r = await p.evaluate((k) => window.shootJob(k), i); if (!r) { console.error('empty', j.name); continue; } const f = path.join(j.folder, j.name + '.png'); fs.mkdirSync(path.join(out, j.folder), { recursive: true }); fs.writeFileSync(path.join(out, f), Buffer.from(r.url.split(',')[1], 'base64')); delete r.url; list[f] = r; }
fs.writeFileSync(path.join(out, `part${part}.json`), JSON.stringify(list)); await b.close(); console.log('done', Object.keys(list).length);
