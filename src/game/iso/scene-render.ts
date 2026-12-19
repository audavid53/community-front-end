import type { Scene, Prop, Pad, FloorZone, BuildingStyle } from '../scenes/types';
import { sx, sy, type Foot } from './iso';
import { box, floorQuad, quadPath, poly, shade, cone, text, ellipseShadow, leftFaceRect, rightFaceRect, OUT } from './draw';
import { art, fitted } from '../engine/assets';

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

export function footOf(p: Prop): Foot {
  if (p.w !== undefined) return { x: p.x, y: p.y, w: p.w, d: p.d ?? p.w };
  return { x: p.x - 0.3, y: p.y - 0.3, w: 0.6, d: 0.6 };
}

const BASE: Record<string, [string, string]> = {
  grass: ['#9ad372', '#93cd6b'], tile: ['#f3efe7', '#ece6da'], wood: ['#d9b48a', '#d2ab80'], concrete: ['#d9d4c7', '#d1ccbf'], carpet: ['#e6e0f5', '#e0d9f2'],
  paving: ['#f1e4c6', '#ead9b5'], path: ['#eadcbd', '#e4d4b2'], road: ['#4b4f58', '#474b54'], water: ['#5ab4dc', '#55aed6'], sand: ['#f0dcae', '#ead4a2'],
};

/** Visible tile range for a view rectangle given in screen px (zoom 1 space). */
export function tileRange(scene: Scene, vx: number, vy: number, vw: number, vh: number) {
  // corners of the view in world space
  const pts = [[vx, vy], [vx + vw, vy], [vx, vy + vh], [vx + vw, vy + vh]].map(([px, py]) => ({ x: py / 32 + px / 64, y: py / 32 - px / 64 }));
  const minX = Math.max(0, Math.floor(Math.min(...pts.map(p => p.x))) - 1), maxX = Math.min(scene.w, Math.ceil(Math.max(...pts.map(p => p.x))) + 1);
  const minY = Math.max(0, Math.floor(Math.min(...pts.map(p => p.y))) - 1), maxY = Math.min(scene.h, Math.ceil(Math.max(...pts.map(p => p.y))) + 1);
  return { minX, maxX, minY, maxY };
}

export function drawSlab(ctx: CanvasRenderingContext2D, scene: Scene) {
  // diorama base: a thick slab under the floor, like a board-game tile
  const t = scene.interior ? 14 : 18;
  const c = scene.interior ? '#8d7f73' : '#6b8f4e';
  poly(ctx, [sx(0, scene.h), sy(0, scene.h), sx(scene.w, scene.h), sy(scene.w, scene.h), sx(scene.w, scene.h), sy(scene.w, scene.h) + t, sx(0, scene.h), sy(0, scene.h) + t], c);
  poly(ctx, [sx(scene.w, 0), sy(scene.w, 0), sx(scene.w, scene.h), sy(scene.w, scene.h), sx(scene.w, scene.h), sy(scene.w, scene.h) + t, sx(scene.w, 0), sy(scene.w, 0) + t], shade(c, -25));
}

export function drawFloor(ctx: CanvasRenderingContext2D, scene: Scene, r: ReturnType<typeof tileRange>, t: number) {
  const [a, b] = BASE[scene.base];
  const grass = scene.base === 'grass' ? art('ground.grass') : undefined;
  for (let y = r.minY; y < r.maxY; y++) for (let x = r.minX; x < r.maxX; x++) {
    const h = hash(x, y);
    floorQuad(ctx, x, y, 1, 1, (x + y) % 2 ? a : b);
    if (scene.base === 'grass' && !grass) {
      if (h > 0.8) { ctx.fillStyle = '#7fbf5b'; const px = sx(x + 0.5, y + 0.5), py = sy(x + 0.5, y + 0.5); ctx.fillRect(px - 4 + h * 8, py - 3, 2, 5); ctx.fillRect(px + h * 6, py - 4, 2, 6); }
      if (h < 0.04) { ctx.fillStyle = '#fff3a8'; ctx.beginPath(); ctx.arc(sx(x + 0.5, y + 0.5), sy(x + 0.5, y + 0.5), 2, 0, 7); ctx.fill(); }
    }
  }
  for (const z of scene.floors) drawZone(ctx, z, t);
}

function drawZone(ctx: CanvasRenderingContext2D, z: FloorZone, t: number) {
  const base = z.color ?? BASE[z.pattern][0];
  ctx.save(); quadPath(ctx, z.x, z.y, z.w, z.d); ctx.fillStyle = base; ctx.fill(); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.07)'; ctx.lineWidth = 1;
  const grid = (step: number, alongX = true, alongY = true) => {
    if (alongX) for (let i = z.x; i <= z.x + z.w; i += step) { ctx.beginPath(); ctx.moveTo(sx(i, z.y), sy(i, z.y)); ctx.lineTo(sx(i, z.y + z.d), sy(i, z.y + z.d)); ctx.stroke(); }
    if (alongY) for (let j = z.y; j <= z.y + z.d; j += step) { ctx.beginPath(); ctx.moveTo(sx(z.x, j), sy(z.x, j)); ctx.lineTo(sx(z.x + z.w, j), sy(z.x + z.w, j)); ctx.stroke(); }
  };
  switch (z.pattern) {
    case 'paving': case 'tile': grid(1); break;
    case 'concrete': grid(2); break;
    case 'wood': ctx.strokeStyle = 'rgba(90,50,20,0.12)'; grid(0.5, false, true); break;
    case 'road': {
      ctx.strokeStyle = '#f3d36b'; ctx.lineWidth = 3; ctx.setLineDash([14, 16]);
      const mx = z.x + z.w / 2; ctx.beginPath(); ctx.moveTo(sx(mx, z.y), sy(mx, z.y)); ctx.lineTo(sx(mx, z.y + z.d), sy(mx, z.y + z.d)); ctx.stroke(); ctx.setLineDash([]);
      break;
    }
    case 'water': {
      for (let i = 0; i < 3; i++) { const k = ((t / 1400 + i / 3) % 1); ctx.strokeStyle = `rgba(255,255,255,${0.5 - k * 0.5})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(sx(z.x + z.w / 2, z.y + z.d / 2), sy(z.x + z.w / 2, z.y + z.d / 2), 10 + k * 50, (10 + k * 50) / 2, 0, 0, 7); ctx.stroke(); }
      break;
    }
    case 'carpet': ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; quadPath(ctx, z.x + 0.25, z.y + 0.25, z.w - 0.5, z.d - 0.5); ctx.stroke(); break;
  }
  ctx.restore();
  if (z.pattern === 'path' || z.pattern === 'paving') { ctx.strokeStyle = 'rgba(120,90,40,0.18)'; ctx.lineWidth = 1.5; quadPath(ctx, z.x, z.y, z.w, z.d); ctx.stroke(); }
}

export function drawZoneLabels(ctx: CanvasRenderingContext2D, scene: Scene, zoom: number) {
  for (const z of scene.floors) if (z.label) {
    const px = sx(z.x + 0.3, z.y + z.d - 0.25), py = sy(z.x + 0.3, z.y + z.d - 0.25);
    ctx.save(); ctx.translate(px, py); ctx.transform(1, -0.5, 1, 0.5, 0, 0);
    text(ctx, z.label.toUpperCase(), 0, -6, `800 ${Math.max(9, 11 / Math.max(zoom, 0.6))}px Figtree, system-ui`, 'rgba(60,40,80,0.35)', 'left');
    ctx.restore();
  }
}

export function drawWalls(ctx: CanvasRenderingContext2D, scene: Scene) {
  const I = scene.interior; if (!I) return;
  const H = I.height;
  // back wall along y=0 (we see its +y face) and along x=0 (we see its +x face)
  box(ctx, 0, -0.35, scene.w, 0.35, H, I.wall, { top: I.wallTop });
  box(ctx, -0.35, -0.35, 0.35, scene.h + 0.35, H, I.wall, { top: I.wallTop, right: shade(I.wall, -18) });
  // windows
  for (let x = 1.5; x < scene.w - 1; x += 3.5) leftFaceRect(ctx, x, x + 1.6, 0, H * 0.4, H * 0.85, '#bfe0f6', OUT);
  for (let y = 1.5; y < scene.h - 1; y += 3.5) rightFaceRect(ctx, 0, y, y + 1.6, H * 0.4, H * 0.85, '#bfe0f6', OUT);
  // skirting
  leftFaceRect(ctx, 0, scene.w, 0, 0, 5, shade(I.wall, -30));
  rightFaceRect(ctx, 0, 0, scene.h, 0, 5, shade(I.wall, -40));
}

export function drawInteriorArt(ctx: CanvasRenderingContext2D, scene: Scene): boolean {
  if (!scene.interior) return false;
  const f = fitted('interior.' + scene.id);
  if (f) { ctx.drawImage(f.img, sx(0, 0) - f.ax / 2, sy(0, 0) - f.ay / 2, f.img.naturalWidth / 2, f.img.naturalHeight / 2); return true; }
  const image = art('interior.' + scene.id);
  if (!image) return false;
  const width = (scene.w + scene.h) * 32;
  const height = (scene.w + scene.h) * 16 + scene.interior.height;
  ctx.drawImage(image, sx(0, scene.h), sy(scene.w, scene.h) - height, width, height);
  return true;
}

/* ------------------------------ props ------------------------------ */
export function drawProp(ctx: CanvasRenderingContext2D, p: Prop, t: number) {
  const img = art(p.artKey ?? 'prop.' + p.kind);
  const f = footOf(p);
  if (img && p.kind !== 'building') {
    const size = (f.w + f.d) * 32 * (p.kind === 'palm' ? 1.65 : 1);
    const ratio = img.naturalHeight / img.naturalWidth;
    const w = p.kind === 'counter' ? Math.min(size, 82 / ratio) : size;
    const h = ratio * w;
    const cx = sx(f.x + f.w / 2, f.y + f.d / 2);
    const cy = sy(f.x + f.w, f.y + f.d);
    ctx.drawImage(img, cx - w / 2, cy - h, w, h);
    return;
  }
  const cx = sx(f.x + f.w / 2, f.y + f.d / 2), cy = sy(f.x + f.w / 2, f.y + f.d / 2);
  switch (p.kind) {
    case 'building': drawBuilding(ctx, p, p.building!); break;
    case 'tree': {
      ellipseShadow(ctx, p.x, p.y, 20);
      ctx.fillStyle = '#7b4f2a'; ctx.fillRect(cx - 3, cy - 18, 6, 18);
      const g = hash(p.x, p.y) > 0.5 ? '#4f9e43' : '#5aac4a';
      cone(ctx, cx, cy - 14, 20, 30, shade(g, -10)); cone(ctx, cx, cy - 30, 16, 28, g); cone(ctx, cx, cy - 46, 11, 22, shade(g, 14));
      break;
    }
    case 'palm': {
      ellipseShadow(ctx, p.x, p.y, 16);
      const sway = Math.sin(t / 900 + p.x) * 2;
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + 6, cy - 34, cx + sway + 3, cy - 64); ctx.stroke(); ctx.lineCap = 'butt';
      const tx = cx + sway + 3, ty = cy - 66;
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ctx.fillStyle = i % 2 ? '#3f9b45' : '#4fb357'; ctx.beginPath(); ctx.ellipse(tx + Math.cos(a) * 15, ty + Math.sin(a) * 6 + 3, 18, 5.5, a, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#6b3f1d'; ctx.beginPath(); ctx.arc(tx - 2, ty + 4, 3, 0, 7); ctx.arc(tx + 3, ty + 5, 3, 0, 7); ctx.fill();
      break;
    }
    case 'bush': ellipseShadow(ctx, p.x, p.y, 14); for (const [dx, dy, r] of [[-6, -6, 8], [6, -6, 8], [0, -11, 9]] as const) { ctx.fillStyle = '#4f9f44'; ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, 7); ctx.fill(); } ctx.fillStyle = '#e2457a'; ctx.beginPath(); ctx.arc(cx - 3, cy - 13, 2, 0, 7); ctx.arc(cx + 5, cy - 8, 2, 0, 7); ctx.fill(); break;
    case 'flowers': for (let i = 0; i < 8; i++) { const px = sx(f.x + (i / 8) * f.w, f.y + f.d / 2 + (i % 2 ? 0.15 : -0.1)), py = sy(f.x + (i / 8) * f.w, f.y + f.d / 2 + (i % 2 ? 0.15 : -0.1)); ctx.fillStyle = '#3f8f3a'; ctx.fillRect(px, py - 6, 1.5, 6); ctx.fillStyle = ['#f29200', '#e2457a', '#a64ce0', '#ffd34d'][i % 4]; ctx.beginPath(); ctx.arc(px + 0.7, py - 7, 3, 0, 7); ctx.fill(); } break;
    case 'lamp': ellipseShadow(ctx, p.x, p.y, 5); ctx.fillStyle = '#3b3446'; ctx.fillRect(cx - 1.5, cy - 50, 3, 50); ctx.fillStyle = '#fff1b8'; ctx.beginPath(); ctx.arc(cx, cy - 52, 5, 0, 7); ctx.fill(); ctx.strokeStyle = OUT; ctx.stroke(); break;
    case 'bench': box(ctx, f.x, f.y, f.w, f.d, 7, '#a8733f'); box(ctx, p.dir === 'y' ? f.x : f.x, p.dir === 'y' ? f.y : f.y, p.dir === 'y' ? 0.12 : f.w, p.dir === 'y' ? f.d : 0.12, 16, '#8a5a2b'); break;
    case 'fountain': {
      ellipseShadow(ctx, f.x + 1, f.y + 1, 60, 0.15);
      box(ctx, f.x, f.y, f.w, f.d, 10, '#d9cbb0');
      floorQuad(ctx, f.x + 0.15, f.y + 0.15, f.w - 0.3, f.d - 0.3, '#6fc3ec', undefined, 10);
      for (let i = 0; i < 3; i++) { const k = (t / 1200 + i / 3) % 1; ctx.strokeStyle = `rgba(255,255,255,${0.6 - k * 0.6})`; ctx.beginPath(); ctx.ellipse(cx, cy - 10, 8 + k * 40, (8 + k * 40) / 2, 0, 0, 7); ctx.stroke(); }
      box(ctx, f.x + 0.85, f.y + 0.85, 0.3, 0.3, 34, '#c9b993', { z: 10 });
      ctx.fillStyle = '#6225e6'; ctx.beginPath(); ctx.moveTo(cx, cy - 66); ctx.lineTo(cx + 9, cy - 54); ctx.lineTo(cx, cy - 46); ctx.lineTo(cx - 9, cy - 54); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = 'rgba(160,220,255,0.9)'; for (let i = 0; i < 6; i++) { const a = t / 300 + i; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 12, cy - 44 + ((t / 8 + i * 9) % 30), 1.8, 0, 7); ctx.fill(); }
      break;
    }
    case 'board': case 'jobboard': {
      box(ctx, f.x + 0.05, f.y, 0.08, f.d, 22, '#6b4a2b'); box(ctx, f.x + f.w - 0.13, f.y, 0.08, f.d, 22, '#6b4a2b');
      box(ctx, f.x, f.y + f.d * 0.3, f.w, 0.12, 26, p.color ?? '#6225e6', { z: 18 });
      for (let i = 0; i < 3; i++) leftFaceRect(ctx, f.x + 0.12 + i * (f.w - 0.2) / 3, f.x + 0.06 + (i + 1) * (f.w - 0.2) / 3, f.y + f.d * 0.3 + 0.121, 24, 38 - (i % 2) * 4, '#fff8e6');
      text(ctx, p.label ?? '', sx(f.x + f.w / 2, f.y + f.d * 0.42), sy(f.x + f.w / 2, f.y + f.d * 0.42) - 50, '800 9px Figtree, system-ui', '#fff', 'center', 'rgba(0,0,0,0.4)');
      break;
    }
    case 'kiosk': box(ctx, f.x, f.y, f.w, f.d, 40, '#2f2a3a'); leftFaceRect(ctx, f.x + 0.08, f.x + f.w - 0.08, f.y + f.d, 18, 36, '#7fd3ff'); break;
    case 'chess': box(ctx, f.x + 0.35, f.y + 0.35, 0.2, 0.2, 14, '#8a6a48'); box(ctx, f.x, f.y, f.w, f.d, 4, '#f3e7cf', { z: 14 }); for (let i = 0; i < 4; i++) floorQuad(ctx, f.x + 0.1 + (i % 2) * 0.4, f.y + 0.1 + Math.floor(i / 2) * 0.4, 0.3, 0.3, '#3b3446', undefined, 18); break;
    case 'busstop': box(ctx, f.x, f.y, 0.1, f.d, 40, '#3b3446'); box(ctx, f.x - 0.1, f.y - 0.1, f.w + 0.2, f.d + 0.2, 5, '#f2c94c', { z: 40 }); box(ctx, f.x + 0.1, f.y + 0.2, 0.4, f.d - 0.4, 10, '#9b6a3c'); break;
    case 'umbrella': { ellipseShadow(ctx, p.x, p.y, 22, 0.15); box(ctx, p.x - 0.45, p.y - 0.45, 0.9, 0.9, 14, '#8a6a48'); ctx.fillStyle = '#ccc'; ctx.fillRect(cx - 1, cy - 46, 2, 32); for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#e0542f'; ctx.beginPath(); ctx.moveTo(cx, cy - 54); ctx.ellipse(cx, cy - 42, 30, 13, 0, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2); ctx.closePath(); ctx.fill(); } break; }
    case 'bin': box(ctx, f.x + 0.1, f.y + 0.1, 0.4, 0.4, 16, '#1f8a70'); break;
    case 'car': { const c = p.color ?? '#e04f5f'; ellipseShadow(ctx, f.x + f.w / 2, f.y + f.d / 2, 34, 0.2); box(ctx, f.x, f.y, f.w, f.d, 12, c, { z: 4 }); box(ctx, f.x + f.w * 0.2, f.y + f.d * 0.15, f.w * 0.6, f.d * 0.7, 10, '#bfe3ff', { z: 16, top: shade(c, 10) }); break; }
    case 'desk': box(ctx, f.x, f.y, f.w, f.d, 18, p.color ?? '#b57d47'); break;
    case 'counter': box(ctx, f.x, f.y, f.w, f.d, 24, p.color ?? '#7c3f1d', { top: '#f6efe6' }); break;
    case 'shelf': { box(ctx, f.x, f.y, f.w, f.d, 42, p.color ?? '#8a5a2b'); const cols = ['#e04f5f', '#f2c94c', '#3b82f6', '#1f9d63']; for (let k = 0; k < 3; k++) { if (f.w > f.d) for (let i = 0; i < 4; i++) leftFaceRect(ctx, f.x + 0.1 + i * f.w / 4, f.x + (i + 1) * f.w / 4 - 0.05, f.y + f.d, 6 + k * 12, 14 + k * 12, cols[(i + k) % 4]); else for (let i = 0; i < 4; i++) rightFaceRect(ctx, f.x + f.w, f.y + 0.1 + i * f.d / 4, f.y + (i + 1) * f.d / 4 - 0.05, 6 + k * 12, 14 + k * 12, cols[(i + k) % 4]); } break; }
    case 'rack': { box(ctx, f.x, f.y, f.w, 0.08, 34, '#888'); const cols = ['#e2457a', '#f29200', '#6225e6', '#1f9d63', '#24324f']; for (let i = 0; i < 5; i++) leftFaceRect(ctx, f.x + 0.1 + i * f.w / 5, f.x + (i + 1) * f.w / 5 - 0.02, f.y + 0.08, 8, 30, cols[i % 5]); break; }
    case 'table': box(ctx, f.x + f.w / 2 - 0.08, f.y + f.d / 2 - 0.08, 0.16, 0.16, 14, '#777'); box(ctx, f.x, f.y, f.w, f.d, 3, p.color ?? '#b57d47', { z: 14 }); break;
    case 'chair': box(ctx, f.x, f.y, f.w, f.d, 9, '#6b4a2b'); break;
    case 'blackboard': rightFaceRect(ctx, f.x + f.w, f.y, f.y + f.d, 14, 50, p.color ?? '#1f3b2d', '#6b4a2b'); ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sx(f.x + f.w, f.y + 0.4), sy(f.x + f.w, f.y + 0.4) - 40 + i * 9); ctx.lineTo(sx(f.x + f.w, f.y + 1.6 + i * 0.5), sy(f.x + f.w, f.y + 1.6 + i * 0.5) - 40 + i * 9); ctx.stroke(); } ctx.restore(); break;
    case 'plant': box(ctx, p.x - 0.2, p.y - 0.2, 0.4, 0.4, 12, '#c2703c'); ctx.fillStyle = '#3f9b45'; for (const [dx, dy, r] of [[-5, -20, 7], [5, -22, 7], [0, -28, 7]] as const) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, 7); ctx.fill(); } break;
    case 'sofa': box(ctx, f.x, f.y, f.w, f.d, 12, p.color ?? '#6225e6'); box(ctx, f.x, f.y, f.w, 0.25, 24, shade(p.color ?? '#6225e6', -10)); break;
    case 'cabinet': box(ctx, f.x, f.y, f.w, f.d, 36, p.color ?? '#6b7a8f'); for (let k = 0; k < 3; k++) leftFaceRect(ctx, f.x + 0.1, f.x + f.w - 0.1, f.y + f.d, 4 + k * 11, 12 + k * 11, shade(p.color ?? '#6b7a8f', 18)); break;
    case 'screen': box(ctx, f.x, f.y, f.w, f.d, 12, '#1f2937', { z: 18 }); leftFaceRect(ctx, f.x + 0.03, f.x + f.w - 0.03, f.y + f.d, 20, 28, '#7fd3ff'); break;
    case 'gate': box(ctx, f.x, f.y, f.w, f.d, 40, '#4b5563'); break;
    case 'pillar': box(ctx, f.x, f.y, f.w, f.d, 70, '#ffffff'); break;
    case 'banner': { const c = p.color ?? '#6225e6'; leftFaceRect(ctx, f.x, f.x + f.w, 0.01, 52, 68, c); const mx = f.x + f.w / 2; ctx.save(); ctx.translate(sx(mx, 0.01), sy(mx, 0.01) - 60); ctx.transform(1, 0.5, 0, 1, 0, 0); text(ctx, p.label ?? '', 0, 0, '800 9px Figtree, system-ui', '#fff'); ctx.restore(); break; }
    case 'fence': box(ctx, f.x, f.y, f.w, f.d, 14, '#c9a36a'); break;
    case 'arch': box(ctx, f.x, f.y, f.w, f.d, 60, p.color ?? '#6225e6'); break;
  }
  void cy;
}

function drawBuilding(ctx: CanvasRenderingContext2D, p: Prop, b: BuildingStyle) {
  const { x, y } = p, w = p.w!, d = p.d!, H = p.h!;
  const img = art('building.' + b.scene);
  ellipseShadow(ctx, x + w / 2 + 0.6, y + d / 2 + 0.6, (w + d) * 18, 0.12);
  const fit = fitted('building.' + b.scene);
  if (fit) { const fx = sx(x + w, y + d), fy = sy(x + w, y + d); ctx.drawImage(fit.img, fx - fit.ax / 2, fy - fit.ay / 2, fit.img.naturalWidth / 2, fit.img.naturalHeight / 2); return; }
  if (img) {
    const left = sx(x, y + d), right = sx(x + w, y);
    const height = sy(w, d) / 2 + H;
    ctx.drawImage(img, left, sy(x + w, y + d) - height, right - left, height);
    return;
  }
  box(ctx, x, y, w, d, H, b.wall, { top: b.roof, left: b.wall, right: shade(b.wall, -26) });
  // roof parapet and rooftop details
  floorQuad(ctx, x + 0.3, y + 0.3, w - 0.6, d - 0.6, shade(b.roof, 16), undefined, H);
  box(ctx, x + w * 0.65, y + 0.8, 0.9, 0.9, 16, '#2b2b33', { z: H }); // polytank
  box(ctx, x + 1, y + d * 0.5, 1.1, 0.7, 8, '#cfd4da', { z: H }); // AC unit
  // floors of windows on both faces
  const floors = b.floors ?? 2; const fh = (H - 10) / (floors + 0.3);
  for (let f = 0; f < floors; f++) {
    const z0 = 10 + f * fh + fh * 0.25, z1 = z0 + fh * 0.5;
    for (let i = 0.6; i < w - 0.6; i += 1.4) if (!(f === 0 && b.door === 'left' && Math.abs(i + 0.4 - w * b.doorAt) < 1.2)) leftFaceRect(ctx, x + i, x + i + 0.8, y + d, z0, z1, '#bfe0f6', OUT);
    for (let j = 0.6; j < d - 0.6; j += 1.4) if (!(f === 0 && b.door === 'right' && Math.abs(j + 0.4 - d * b.doorAt) < 1.2)) rightFaceRect(ctx, x + w, y + j, y + j + 0.8, z0, z1, '#a9cfe9', OUT);
  }
  // trim band
  leftFaceRect(ctx, x, x + w, y + d, 0, 8, shade(b.wall, -22)); rightFaceRect(ctx, x + w, y, y + d, 0, 8, shade(b.wall, -40));
  // door + sign
  const signW = Math.min(b.door === 'left' ? w : d, b.sign.length * 0.21 + 0.8);
  if (b.door === 'left') {
    const dx = x + w * b.doorAt;
    leftFaceRect(ctx, dx - 0.8, dx + 0.8, y + d, 0, 42, b.trim);
    leftFaceRect(ctx, dx - 0.6, dx + 0.6, y + d, 0, 36, '#8cc3f0', OUT);
    if (b.accent) leftFaceRect(ctx, dx - 1.4, dx + 1.4, y + d, 42, 48, b.accent);
    leftFaceRect(ctx, dx - signW / 2, dx + signW / 2, y + d, 50, 66, b.trim);
    ctx.save(); ctx.translate(sx(dx, y + d), sy(dx, y + d) - 58); ctx.transform(1, 0.5, 0, 1, 0, 0); text(ctx, b.sign, 0, 0, '800 10px Figtree, system-ui', '#fff'); ctx.restore();
  } else {
    const dy = y + d * b.doorAt;
    rightFaceRect(ctx, x + w, dy - 0.8, dy + 0.8, 0, 42, b.trim);
    rightFaceRect(ctx, x + w, dy - 0.6, dy + 0.6, 0, 36, '#8cc3f0', OUT);
    if (b.accent) rightFaceRect(ctx, x + w, dy - 1.4, dy + 1.4, 42, 48, b.accent);
    rightFaceRect(ctx, x + w, dy - signW / 2, dy + signW / 2, 50, 66, b.trim);
    ctx.save(); ctx.translate(sx(x + w, dy), sy(x + w, dy) - 58); ctx.transform(1, -0.5, 0, 1, 0, 0); text(ctx, b.sign, 0, 0, '800 10px Figtree, system-ui', '#fff'); ctx.restore();
  }
}

/* ------------------------------ pads ------------------------------ */
export interface PadLook { fill: string; edge: string; dashed?: boolean }
export const PAD_COLORS: Record<string, PadLook> = {
  station: { fill: 'rgba(250,204,21,0.9)', edge: '#b45309' }, apply: { fill: 'rgba(250,204,21,0.9)', edge: '#b45309' },
  drop: { fill: 'rgba(96,165,250,0.85)', edge: '#1d4ed8' }, cash: { fill: 'rgba(74,222,128,0.85)', edge: '#15803d' }, clockout: { fill: 'rgba(196,181,253,0.9)', edge: '#6d28d9' },
  buy: { fill: 'rgba(255,255,255,0.55)', edge: '#6225e6', dashed: true }, outfit: { fill: 'rgba(255,255,255,0.55)', edge: '#db2777', dashed: true }, lesson: { fill: 'rgba(255,255,255,0.6)', edge: '#6225e6', dashed: true }, course: { fill: 'rgba(255,255,255,0.6)', edge: '#c2410c', dashed: true },
  food: { fill: 'rgba(251,146,60,0.85)', edge: '#c2410c' }, rest: { fill: 'rgba(134,239,172,0.85)', edge: '#15803d' }, social: { fill: 'rgba(244,114,182,0.8)', edge: '#be185d' }, gift: { fill: 'rgba(244,114,182,0.8)', edge: '#be185d' },
  enter: { fill: 'rgba(98,37,230,0.85)', edge: '#3d1499' }, exit: { fill: 'rgba(98,37,230,0.85)', edge: '#3d1499' },
  taskboard: { fill: 'rgba(45,212,191,0.85)', edge: '#0f766e' },
  default: { fill: 'rgba(125,211,252,0.85)', edge: '#0369a1' },
};

export function drawPad(ctx: CanvasRenderingContext2D, pad: Pad, opts: { active: boolean; progress: number; t: number; dim?: boolean; badge?: string; owned?: boolean; locked?: boolean; zoom: number }) {
  const look = PAD_COLORS[pad.kind] ?? PAD_COLORS.default;
  const w = pad.w ?? 1.2, d = pad.d ?? 1.2;
  const pulse = opts.active ? 0 : (Math.sin(opts.t / 400 + pad.x) + 1) * 0.04;
  const ix = 0.08 - pulse, x = pad.x + ix, y = pad.y + ix, ww = w - ix * 2, dd = d - ix * 2;
  ctx.save();
  ctx.globalAlpha = opts.dim ? 0.45 : 1;
  // rounded diamond: draw quad with lineJoin round
  quadPath(ctx, x, y, ww, dd); ctx.lineJoin = 'round';
  ctx.fillStyle = opts.owned ? 'rgba(220,252,231,0.8)' : look.fill; ctx.fill();
  ctx.lineWidth = opts.active ? 4 : 2.5; ctx.strokeStyle = opts.active ? '#ffffff' : look.edge;
  if (look.dashed && !opts.owned) ctx.setLineDash([7, 5]);
  ctx.stroke(); ctx.setLineDash([]);
  // progress fill (fills the pad from the near corner like a charging square)
  if (opts.progress > 0) {
    ctx.save(); quadPath(ctx, x, y, ww, dd); ctx.clip();
    floorQuad(ctx, x, y + dd * (1 - opts.progress), ww, dd * opts.progress, 'rgba(255,255,255,0.55)');
    ctx.restore();
  }
  const cx = sx(pad.x + w / 2, pad.y + d / 2), cy = sy(pad.x + w / 2, pad.y + d / 2);
  ctx.font = '18px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (opts.locked) ctx.fillText('🔒', cx, cy - 2);
  else if (pad.kind === 'lesson') text(ctx, pad.icon, cx, cy - 1, '900 16px Figtree, system-ui', '#3d1499');
  else ctx.fillText(opts.owned ? '✅' : pad.icon, cx, cy - 2);
  if (opts.badge) {
    ctx.font = '800 10px Figtree, system-ui'; const tw = ctx.measureText(opts.badge).width + 12;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy + 7, tw, 15, 7); ctx.fill(); ctx.strokeStyle = look.edge; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, opts.badge, cx, cy + 14.5, '800 10px Figtree, system-ui', '#2a1838');
  }
  ctx.restore();
}
