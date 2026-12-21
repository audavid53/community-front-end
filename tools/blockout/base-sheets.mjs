// Renders base-body template sheets for image generation.
// Usage: node tools/blockout/base-sheets.mjs <outDir> [anim ...]   (default anim: walk)
// For each build (a, b) and animation writes:
//   base_<build>_<anim>.png        neutral shaded mannequin on magenta
//   parts_<build>_<anim>.png       flat colour-coded parts map on magenta
//   guide_<build>_<anim>.png       the mannequin faded, with grid, frame labels and the feet anchor
//   sheet.json                     cell size, anchor, directions, frames, fps
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }

const out = path.resolve(process.argv[2] || 'base-sheets');
const anims = process.argv.slice(3).length ? process.argv.slice(3) : ['walk'];
fs.mkdirSync(out, { recursive: true });
const MAGENTA = '#ff00ff';
const srv = await serve();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page error', e.message));
await page.goto('http://localhost:5199/tools/blockout/index.html');
await page.waitForFunction('window.ready');
const meta = { background: MAGENTA, directions: null, sheets: {} };
const save = (name, url) => fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64'));
for (const build of ['a', 'b']) {
  for (const anim of anims) {
    const spec = { body: build, hair: 'none' };
    const shaded = await page.evaluate(([s, a, bg]) => window.B.renderGrid(s, a, 'shaded', 2, bg), [spec, anim, MAGENTA]);
    const parts = await page.evaluate(([s, a, bg]) => window.B.renderGrid(s, a, 'idmap', 2, bg), [spec, anim, MAGENTA]);
    const clear = await page.evaluate(([s, a]) => window.B.renderGrid(s, a, 'shaded', 2, null), [spec, anim]);
    save(`base_${build}_${anim}.png`, shaded.url);
    save(`parts_${build}_${anim}.png`, parts.url);
    // guide: faded mannequin + grid + labels + anchor, drawn in the page
    const guide = await page.evaluate(async ([url, cell, frames, dirs, anim]) => {
      const img = new Image(); img.src = url; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d');
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
      x.globalAlpha = 0.35; x.drawImage(img, 0, 0); x.globalAlpha = 1;
      x.strokeStyle = '#9aa3b5'; x.lineWidth = 2;
      for (let i = 0; i <= frames; i++) { x.beginPath(); x.moveTo(i * cell.w, 0); x.lineTo(i * cell.w, c.height); x.stroke(); }
      for (let j = 0; j <= dirs.length; j++) { x.beginPath(); x.moveTo(0, j * cell.h); x.lineTo(c.width, j * cell.h); x.stroke(); }
      x.font = 'bold 18px sans-serif'; x.fillStyle = '#3d1499';
      dirs.forEach((d, r) => { for (let f = 0; f < frames; f++) {
        x.fillText(`${anim} ${d.toUpperCase()} ${f + 1}`, f * cell.w + 8, r * cell.h + 24);
        const ax = f * cell.w + cell.footX, ay = r * cell.h + cell.footY;
        x.strokeStyle = '#e53935'; x.lineWidth = 2; x.beginPath(); x.moveTo(ax - 14, ay); x.lineTo(ax + 14, ay); x.moveTo(ax, ay - 14); x.lineTo(ax, ay + 14); x.stroke();
        x.strokeStyle = 'rgba(229,57,53,.35)'; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(f * cell.w, ay); x.lineTo((f + 1) * cell.w, ay); x.stroke(); x.setLineDash([]);
      } });
      return c.toDataURL('image/png');
    }, [clear.url, clear.cell, clear.frames, clear.dirs, anim]);
    save(`guide_${build}_${anim}.png`, guide);
    meta.directions = shaded.dirs;
    meta.sheets[`${build}_${anim}`] = { anim, build, cell: { w: shaded.cell.w, h: shaded.cell.h }, anchor: { x: shaded.cell.footX, y: shaded.cell.footY }, frames: shaded.frames, fps: shaded.fps, size: { w: shaded.cell.w * shaded.frames, h: shaded.cell.h * shaded.dirs.length } };
    console.log(build, anim, meta.sheets[`${build}_${anim}`].size);
  }
}
fs.writeFileSync(path.join(out, 'sheet.json'), JSON.stringify(meta, null, 2));
await browser.close(); srv.close();
