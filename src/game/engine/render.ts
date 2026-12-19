import { BUILDINGS, PATHS, PLAZA, PARK, ROAD, WORLD_W, WORLD_H, type Building, type Prop, type Rect } from '../data/world';
import { art } from './assets';

const OUT = 'rgba(34,20,48,0.55)';
function hash(x: number, y: number) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
const inView = (r: Rect, v: Rect) => r.x < v.x + v.w && r.x + r.w > v.x && r.y < v.y + v.h && r.y + r.h > v.y;

export function drawGround(ctx: CanvasRenderingContext2D, view: Rect, t: number) {
  const T = 32;
  const x0 = Math.max(0, Math.floor(view.x / T) * T), y0 = Math.max(0, Math.floor(view.y / T) * T);
  const x1 = Math.min(WORLD_W, view.x + view.w + T), y1 = Math.min(WORLD_H, view.y + view.h + T);
  const grass = art('ground.grass');
  if (grass) { ctx.fillStyle = ctx.createPattern(grass, 'repeat')!; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
  else {
    for (let y = y0; y < y1; y += T) for (let x = x0; x < x1; x += T) {
      const h = hash(x, y);
      ctx.fillStyle = h > 0.5 ? '#9ad372' : '#94cf6c'; ctx.fillRect(x, y, T, T);
      if (h > 0.82) { ctx.fillStyle = '#7fbf5b'; ctx.fillRect(x + 8 + h * 10, y + 10, 2, 5); ctx.fillRect(x + 12 + h * 10, y + 8, 2, 6); }
      if (h < 0.05) { ctx.fillStyle = '#fff3a8'; ctx.beginPath(); ctx.arc(x + 16, y + 16, 2, 0, 7); ctx.fill(); }
    }
  }
  // park lawn and hedge
  if (inView(PARK, view)) {
    ctx.fillStyle = '#86c760'; ctx.beginPath(); ctx.roundRect(PARK.x, PARK.y, PARK.w, PARK.h, 26); ctx.fill();
    ctx.strokeStyle = '#4f9a3b'; ctx.lineWidth = 8; ctx.setLineDash([PARK.w * 0.4, 90, PARK.w]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#e6d3a5';
    ctx.beginPath(); ctx.roundRect(PARK.x + 420, PARK.y + 10, 70, PARK.h - 40, 30); ctx.fill();
    ctx.beginPath(); ctx.roundRect(PARK.x + 60, PARK.y + 140, PARK.w - 120, 50, 25); ctx.fill();
  }
  // paths
  for (const p of PATHS) if (inView(p, view)) { ctx.fillStyle = '#eadcbd'; ctx.fillRect(p.x, p.y, p.w, p.h); ctx.fillStyle = 'rgba(0,0,0,0.04)'; ctx.fillRect(p.x, p.y + p.h - 3, p.w, 3); }
  // plaza paving
  if (inView(PLAZA, view)) {
    const paving = art('ground.plaza');
    ctx.save(); ctx.beginPath(); ctx.roundRect(PLAZA.x, PLAZA.y, PLAZA.w, PLAZA.h, 30); ctx.clip();
    if (paving) { ctx.fillStyle = ctx.createPattern(paving, 'repeat')!; ctx.fillRect(PLAZA.x, PLAZA.y, PLAZA.w, PLAZA.h); }
    else {
      ctx.fillStyle = '#f1e4c6'; ctx.fillRect(PLAZA.x, PLAZA.y, PLAZA.w, PLAZA.h);
      ctx.strokeStyle = '#e2d0aa'; ctx.lineWidth = 1;
      for (let x = PLAZA.x; x < PLAZA.x + PLAZA.w; x += 32) { ctx.beginPath(); ctx.moveTo(x, PLAZA.y); ctx.lineTo(x, PLAZA.y + PLAZA.h); ctx.stroke(); }
      for (let y = PLAZA.y; y < PLAZA.y + PLAZA.h; y += 32) { ctx.beginPath(); ctx.moveTo(PLAZA.x, y); ctx.lineTo(PLAZA.x + PLAZA.w, y); ctx.stroke(); }
      // purple compass rose inlay around the fountain
      ctx.strokeStyle = 'rgba(98,37,230,0.28)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(1025, 760, 120, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(98,37,230,0.12)';
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(1025 + Math.cos(a) * 190, 760 + Math.sin(a) * 150); ctx.lineTo(1025 + Math.cos(a + 0.25) * 60, 760 + Math.sin(a + 0.25) * 50); ctx.lineTo(1025 + Math.cos(a - 0.25) * 60, 760 + Math.sin(a - 0.25) * 50); ctx.fill(); }
    }
    ctx.restore();
    ctx.strokeStyle = '#d4bf92'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(PLAZA.x, PLAZA.y, PLAZA.w, PLAZA.h, 30); ctx.stroke();
  }
  // road
  if (inView(ROAD, view)) {
    ctx.fillStyle = '#d9d2c3'; ctx.fillRect(ROAD.x - 10, view.y, 10, view.h);
    ctx.fillStyle = '#4b4f58'; ctx.fillRect(ROAD.x, Math.max(0, view.y), ROAD.w, Math.min(WORLD_H, view.h + 40));
    ctx.fillStyle = '#f3d36b'; const off = 0;
    for (let y = Math.floor(view.y / 60) * 60 + off; y < view.y + view.h + 60; y += 60) ctx.fillRect(ROAD.x + ROAD.w / 2 - 2, y, 4, 30);
    ctx.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) ctx.fillRect(ROAD.x + 6 + i * 14, 640, 8, 60);
  }
  void t;
}

function drawWindows(ctx: CanvasRenderingContext2D, b: Building, fy: number) {
  const cols = Math.floor(b.w / 70);
  const rows = b.height > 130 ? 2 : 1;
  const gap = b.w / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const wx = b.x + c * gap + gap / 2 - 18, wy = fy + 14 + r * 46;
    if (Math.abs(wx + 18 - b.door.x) < 40 && r === rows - 1) continue;
    ctx.fillStyle = shade(b.trim, 10); ctx.fillRect(wx - 2, wy - 2, 40, 32);
    const g = ctx.createLinearGradient(wx, wy, wx + 36, wy + 28); g.addColorStop(0, '#cfe9ff'); g.addColorStop(1, '#8cc3f0');
    ctx.fillStyle = g; ctx.fillRect(wx, wy, 36, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(wx + 4, wy + 3, 6, 22);
    ctx.fillStyle = shade(b.trim, 10); ctx.fillRect(wx + 17, wy, 2, 28);
  }
}

export function drawBuilding(ctx: CanvasRenderingContext2D, b: Building, highlight: boolean) {
  const img = art(b.asset);
  const base = b.y + b.h;
  // ground shadow
  ctx.fillStyle = 'rgba(20,10,30,0.16)'; ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, base + 4, b.w / 2 + 10, 12, 0, 0, 7); ctx.fill();
  if (img) {
    const scale = b.w / img.width; const h = img.height * scale;
    ctx.drawImage(img, b.x, base - h, b.w, h);
  } else {
    const fy = base - b.height;
    // roof
    ctx.fillStyle = b.roof; ctx.beginPath(); ctx.roundRect(b.x - 8, b.y - 10, b.w + 16, fy - b.y + 22, 10); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = shade(b.roof, 22); for (let x = b.x; x < b.x + b.w; x += 26) ctx.fillRect(x, b.y - 4, 10, fy - b.y + 4);
    ctx.fillStyle = shade(b.roof, -30); ctx.fillRect(b.x - 8, fy + 4, b.w + 16, 8);
    // facade
    ctx.fillStyle = b.wall; ctx.fillRect(b.x, fy + 10, b.w, b.height - 10);
    ctx.fillStyle = shade(b.wall, -18); ctx.fillRect(b.x, base - 10, b.w, 10);
    ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.strokeRect(b.x, fy + 10, b.w, b.height - 10);
    drawWindows(ctx, b, fy + 10);
    // awnings for social/shop
    if (b.kind === 'social' || b.kind === 'shop') {
      const aw = b.kind === 'shop' ? b.w - 40 : b.w - 30; const ax = b.x + (b.w - aw) / 2; const ay = base - 66;
      for (let i = 0; i < aw; i += 20) { ctx.fillStyle = (i / 20) % 2 ? '#ffffff' : b.roof; ctx.fillRect(ax + i, ay, 20, 14); }
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.strokeRect(ax, ay, aw, 14);
    }
    // door
    const dw = b.kind === 'learning' ? 64 : 44, dh = 52;
    ctx.fillStyle = shade(b.trim, -10); ctx.fillRect(b.door.x - dw / 2 - 4, base - dh - 4, dw + 8, dh + 4);
    const dg = ctx.createLinearGradient(0, base - dh, 0, base); dg.addColorStop(0, '#a7d4f5'); dg.addColorStop(1, '#5f95c4');
    ctx.fillStyle = dg; ctx.fillRect(b.door.x - dw / 2, base - dh, dw, dh);
    ctx.fillStyle = shade(b.trim, -10); ctx.fillRect(b.door.x - 1, base - dh, 2, dh);
    ctx.fillStyle = '#d8ccb4'; ctx.fillRect(b.door.x - dw / 2 - 10, base, dw + 20, 6);
    // sign
    ctx.font = '700 13px "Trebuchet MS", system-ui, sans-serif';
    const tw = ctx.measureText(b.sign).width + 24;
    const sy = fy - 6;
    ctx.fillStyle = b.trim; ctx.beginPath(); ctx.roundRect(b.x + b.w / 2 - tw / 2, sy, tw, 22, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.sign, b.x + b.w / 2, sy + 11.5);
    if (b.id === 'university') { // pillars + crest
      for (const px of [b.x + 40, b.x + b.w - 52]) { ctx.fillStyle = '#ffffff'; ctx.fillRect(px, fy + 12, 12, b.height - 22); ctx.strokeStyle = OUT; ctx.strokeRect(px, fy + 12, 12, b.height - 22); }
      ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.moveTo(b.door.x, fy - 40); ctx.lineTo(b.door.x + 16, fy - 24); ctx.lineTo(b.door.x, fy - 8); ctx.lineTo(b.door.x - 16, fy - 24); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.stroke();
    }
  }
  if (highlight) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.ellipse(b.door.x, base + 12, 34, 12, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
}

export function drawProp(ctx: CanvasRenderingContext2D, p: Prop, t: number) {
  const img = art('prop.' + p.kind);
  if (img) { const w = img.width / 2, h = img.height / 2; ctx.drawImage(img, p.x - w / 2, p.y - h, w, h); return; }
  const { x, y } = p;
  const shadow = (rx: number, ry = 5) => { ctx.fillStyle = 'rgba(20,10,30,0.2)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); };
  ctx.lineWidth = 1.5; ctx.strokeStyle = OUT;
  switch (p.kind) {
    case 'palm': {
      shadow(16);
      const sway = Math.sin(t / 900 + x) * 2;
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (p.flip ? -10 : 10), y - 40, x + sway + (p.flip ? -6 : 6), y - 78); ctx.stroke();
      ctx.lineCap = 'butt';
      const tx = x + sway + (p.flip ? -6 : 6), ty = y - 80;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        ctx.fillStyle = i % 2 ? '#3f9b45' : '#4fb357';
        ctx.beginPath(); ctx.ellipse(tx + Math.cos(a) * 18, ty + Math.sin(a) * 8 + 4, 22, 7, a, 0, 7); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.fillStyle = '#7a4a1f'; ctx.beginPath(); ctx.arc(tx, ty + 4, 4, 0, 7); ctx.fill();
      break;
    }
    case 'tree': {
      shadow(22, 7);
      ctx.fillStyle = '#7b4f2a'; ctx.fillRect(x - 5, y - 26, 10, 26); ctx.strokeRect(x - 5, y - 26, 10, 26);
      for (const [dx, dy, r, c] of [[-12, -40, 18, '#4e9e43'], [12, -42, 18, '#58ad4b'], [0, -58, 22, '#63b955']] as const) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(x - 6, y - 64, 8, 0, 7); ctx.fill();
      break;
    }
    case 'bush': shadow(16, 4); for (const [dx, r] of [[-8, 9], [6, 10], [0, 11]] as const) { ctx.fillStyle = '#4f9f44'; ctx.beginPath(); ctx.arc(x + dx, y - 9, r, 0, 7); ctx.fill(); ctx.stroke(); } ctx.fillStyle = '#e2457a'; ctx.beginPath(); ctx.arc(x - 4, y - 14, 2, 0, 7); ctx.arc(x + 6, y - 10, 2, 0, 7); ctx.fill(); break;
    case 'flowers': for (let i = 0; i < 7; i++) { const fx = x - 18 + i * 6, fy = y - 4 - (i % 2) * 5; ctx.fillStyle = '#3f8f3a'; ctx.fillRect(fx, fy, 2, 6); ctx.fillStyle = ['#f29200', '#e2457a', '#a64ce0', '#ffd34d'][i % 4]; ctx.beginPath(); ctx.arc(fx + 1, fy, 3, 0, 7); ctx.fill(); } break;
    case 'lamp': shadow(6, 2); ctx.fillStyle = '#3b3446'; ctx.fillRect(x - 2, y - 56, 4, 56); ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(x, y - 58, 6, 0, 7); ctx.fill(); ctx.stroke(); break;
    case 'bench': shadow(20, 4); ctx.fillStyle = '#9b6a3c'; ctx.fillRect(x - 20, y - 16, 40, 6); ctx.strokeRect(x - 20, y - 16, 40, 6); ctx.fillStyle = '#b57d47'; ctx.fillRect(x - 20, y - 9, 40, 5); ctx.strokeRect(x - 20, y - 9, 40, 5); ctx.fillStyle = '#3b3446'; ctx.fillRect(x - 17, y - 4, 3, 4); ctx.fillRect(x + 14, y - 4, 3, 4); break;
    case 'fountain': {
      shadow(56, 14);
      ctx.fillStyle = '#d9cbb0'; ctx.beginPath(); ctx.ellipse(x, y - 8, 54, 26, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6fc3ec'; ctx.beginPath(); ctx.ellipse(x, y - 12, 44, 19, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 3; i++) { const r = ((t / 30 + i * 15) % 44); ctx.beginPath(); ctx.ellipse(x, y - 12, r, r * 0.43, 0, 0, 7); ctx.strokeStyle = `rgba(255,255,255,${0.6 - r / 80})`; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
      ctx.fillStyle = '#c9b993'; ctx.fillRect(x - 6, y - 44, 12, 32); ctx.strokeRect(x - 6, y - 44, 12, 32);
      ctx.fillStyle = '#6225e6'; ctx.beginPath(); ctx.moveTo(x, y - 66); ctx.lineTo(x + 10, y - 50); ctx.lineTo(x, y - 44); ctx.lineTo(x - 10, y - 50); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(160,220,255,0.8)'; for (let i = 0; i < 5; i++) { const a = t / 300 + i; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 14, y - 40 + ((t / 8 + i * 9) % 26), 1.8, 0, 7); ctx.fill(); }
      break;
    }
    case 'board': case 'jobboard': {
      shadow(28, 5);
      const w = p.kind === 'jobboard' ? 60 : 48;
      ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - w / 2 + 3, y - 14, 4, 14); ctx.fillRect(x + w / 2 - 7, y - 14, 4, 14);
      ctx.fillStyle = p.kind === 'jobboard' ? '#1f8a70' : '#6225e6'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 50, w, 38, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff8e6'; for (let i = 0; i < (p.kind === 'jobboard' ? 4 : 3); i++) ctx.fillRect(x - w / 2 + 5 + i * 13, y - 45, 10, 13 + (i % 2) * 6);
      ctx.fillStyle = '#fff'; ctx.font = '700 7px system-ui'; ctx.textAlign = 'center'; ctx.fillText(p.kind === 'jobboard' ? 'JOBS' : 'NEWS', x, y - 18);
      break;
    }
    case 'kiosk': shadow(18, 4); ctx.fillStyle = '#2f2a3a'; ctx.beginPath(); ctx.roundRect(x - 14, y - 46, 28, 46, 5); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#7fd3ff'; ctx.fillRect(x - 10, y - 42, 20, 22); ctx.fillStyle = '#6225e6'; ctx.fillRect(x - 10, y - 16, 20, 4); break;
    case 'chess': shadow(18, 4); ctx.fillStyle = '#8a6a48'; ctx.fillRect(x - 3, y - 14, 6, 14); ctx.fillStyle = '#f3e7cf'; ctx.beginPath(); ctx.roundRect(x - 16, y - 22, 32, 10, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#3b3446'; for (let i = 0; i < 4; i++) ctx.fillRect(x - 14 + i * 8, y - 21 + (i % 2) * 4, 4, 4); break;
    case 'pond': ctx.fillStyle = '#5ab4dc'; ctx.beginPath(); ctx.ellipse(x, y, 92, 38, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#3d8fb5'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(x - 30, y - 10, 20, 5, 0.1, 0, 7); ctx.fill(); ctx.fillStyle = '#3f9b45'; ctx.beginPath(); ctx.ellipse(x + 40, y + 8, 9, 4, 0, 0, 7); ctx.fill(); break;
    case 'busstop': shadow(26, 5); ctx.fillStyle = '#3b3446'; ctx.fillRect(x - 22, y - 44, 3, 44); ctx.fillRect(x + 19, y - 44, 3, 44); ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.roundRect(x - 26, y - 50, 52, 9, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(160,210,240,0.5)'; ctx.fillRect(x - 19, y - 41, 38, 26); ctx.fillStyle = '#9b6a3c'; ctx.fillRect(x - 18, y - 12, 36, 4); break;
    case 'umbrella': shadow(20, 6); ctx.fillStyle = '#ccc'; ctx.fillRect(x - 1.5, y - 40, 3, 40); ctx.fillStyle = '#8a6a48'; ctx.beginPath(); ctx.ellipse(x, y - 8, 14, 5, 0, 0, 7); ctx.fill(); for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#e0542f'; ctx.beginPath(); ctx.moveTo(x, y - 52); ctx.arc(x, y - 40, 24, Math.PI + (i / 6) * Math.PI, Math.PI + ((i + 1) / 6) * Math.PI); ctx.closePath(); ctx.fill(); } ctx.strokeStyle = OUT; ctx.beginPath(); ctx.arc(x, y - 40, 24, Math.PI, 0); ctx.stroke(); break;
    case 'bin': shadow(8, 3); ctx.fillStyle = '#1f8a70'; ctx.beginPath(); ctx.roundRect(x - 7, y - 18, 14, 18, 3); ctx.fill(); ctx.stroke(); break;
  }
}

/** Ambient traffic on the road: a yellow danfo and a keke, purely visual. */
export function drawTraffic(ctx: CanvasRenderingContext2D, t: number) {
  const len = WORLD_H + 300;
  const by = ((t / 14) % len) - 150;
  const ky = len - ((t / 10 + 600) % len) - 150;
  // danfo going down (left lane)
  const dx = ROAD.x + 10;
  ctx.fillStyle = 'rgba(20,10,30,0.25)'; ctx.fillRect(dx + 3, by + 6, 30, 66);
  ctx.fillStyle = '#f5c518'; ctx.beginPath(); ctx.roundRect(dx, by, 30, 64, 6); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#1b1b1b'; ctx.fillRect(dx, by + 20, 30, 3); ctx.fillRect(dx, by + 40, 30, 3);
  ctx.fillStyle = '#9fd3f5'; ctx.fillRect(dx + 4, by + 52, 22, 9);
  // keke going up (right lane)
  const kx = ROAD.x + 54;
  ctx.fillStyle = 'rgba(20,10,30,0.25)'; ctx.fillRect(kx + 3, ky + 5, 22, 34);
  ctx.fillStyle = '#1f9d63'; ctx.beginPath(); ctx.roundRect(kx, ky, 22, 34, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f5c518'; ctx.fillRect(kx, ky + 12, 22, 10);
  ctx.fillStyle = '#9fd3f5'; ctx.fillRect(kx + 4, ky + 3, 14, 6);
}

export const buildingBase = (b: Building) => b.y + b.h;
export { BUILDINGS };
