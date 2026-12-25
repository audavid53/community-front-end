// Records the story films from the game's own 3D scenes. Needs the dev server (npm run dev) and ffmpeg.
// Usage: node tools/film/record.mjs <film 1|2> <look 0-3> <tall|wide>   -> public/assets/g3/film/<film>_<look>_<shape>.mp4 (and a .jpg first picture)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
const [, , n, look, shape] = process.argv, FPS = 24, [w, h] = shape === 'tall' ? [480, 1040] : [960, 540], base = process.env.BASE ?? 'http://127.0.0.1:5173', out = `public/assets/g3/film/${n}_${look}_${shape}`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => console.error(e.message));
await p.goto(`${base}/tools/film/stage.html?n=${n}&look=${look}`); await p.waitForFunction('window.ready');
const secs = await p.evaluate(async (k) => (await import('/src/g3/film/text.ts')).lengthOf(k), +n); const wav = `/tmp/film_${n}_${look}_${shape}.wav`; execFileSync('python3', ['tools/film/music.py', n, String(secs), wav]);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-profile:v', 'main', '-g', '48', '-c:a', 'aac', '-b:a', '56k', '-shortest', '-movflags', '+faststart', out + '.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
let first = null; for (;;) { const pics = await p.evaluate((d) => { const a = []; for (let i = 0; i < 12; i++) { const u = window.next(d, true); if (u === null) { a.push(null); break; } a.push(u.slice(23)); } return a; }, 1 / FPS); for (const u of pics) if (u) { const f = Buffer.from(u, 'base64'); first ??= f; if (!ff.stdin.write(f)) await new Promise((r) => ff.stdin.once('drain', r)); } if (pics.at(-1) === null) break; }
ff.stdin.end(); await new Promise((r) => ff.on('close', r)); fs.writeFileSync(`/tmp/film_${n}_${look}_${shape}.jpg`, first); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `/tmp/film_${n}_${look}_${shape}.jpg`, '-q:v', '6', out + '.jpg']); await b.close(); console.log(out, (fs.statSync(out + '.mp4').size / 1024) | 0, 'KB', secs, 's');
