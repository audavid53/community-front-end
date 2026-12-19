import type { Dir, Look } from '../types';
import { SKIN_TONES, HAIR_COLORS, HAIR_STYLES, outfitById } from '../data/looks';
import { art } from './assets';

/**
 * Character art direction (see ASSET-BRIEF.md):
 * chibi 2D, three-quarter top-down, big head (about 45% of height), soft dark outline, flat colours with one shade.
 * A character is 64 x 96 px in sprite sheets; in the world it stands about 46 px tall at zoom 1.
 * Sheets are 4 columns (walk frames) x 4 rows (down, left, right, up), anchored at bottom centre (the feet).
 */
export const FRAME_W = 64, FRAME_H = 96;
const ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };
const OUTLINE = 'rgba(34,20,48,0.7)';

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, stroke = true) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke(); }
}
function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke = true) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke(); }
}

/** Sprite-sheet path: draw a frame from a full-character sheet if one exists (NPCs: "char.<id>"). */
function drawSheet(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, dir: Dir, frame: number, scale: number) {
  const sx = (frame % 4) * FRAME_W, sy = ROW[dir] * FRAME_H;
  const w = FRAME_W * scale * 0.5, h = FRAME_H * scale * 0.5;
  ctx.drawImage(img, sx, sy, FRAME_W, FRAME_H, x - w / 2, y - h, w, h);
}

/**
 * Draw a character with feet at (x, y). `phase` drives the walk cycle (radians), `moving` toggles it.
 * Procedural fallback for the art brief; replaced per character when "char.<artKey>" exists in the manifest.
 */
export function drawCharacter(ctx: CanvasRenderingContext2D, look: Look, x: number, y: number, dir: Dir, phase: number, moving: boolean, artKey?: string) {
  const sheet = artKey ? art('char.' + artKey) : undefined;
  if (sheet) { drawSheet(ctx, sheet, x, y, dir, moving ? Math.floor(phase / (Math.PI / 2)) % 4 : 0, 1); return; }

  const skin = SKIN_TONES[look.skin] ?? SKIN_TONES[3];
  const skinDark = shade(skin, -28);
  const hairC = HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0];
  const hair = HAIR_STYLES[look.hair]?.id ?? 'lowcut';
  const o = outfitById(look.outfit);
  const swing = moving ? Math.sin(phase) : 0;
  const bob = moving ? Math.abs(Math.sin(phase)) * 1.2 : 0;
  const side = dir === 'left' || dir === 'right';
  const flip = dir === 'left' ? -1 : 1;
  const robe = o.style === 'kaftan' || o.style === 'agbada';
  const curved = look.body === 'b';

  ctx.save();
  ctx.translate(x, y);
  // shadow
  ctx.beginPath(); ctx.ellipse(0, 0, 11, 4, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(20,10,30,0.22)'; ctx.fill();
  ctx.translate(0, -bob);
  if (side) ctx.scale(flip, 1);

  // legs
  const legC = robe ? shade(o.bottom, -20) : o.bottom;
  const shoe = '#2a2230';
  if (side) {
    rr(ctx, -4 + swing * 3, -12, 6, 11, 2.5, legC); rr(ctx, -2 - swing * 3, -12, 6, 11, 2.5, shade(legC, -15));
    rr(ctx, -4 + swing * 3, -3, 8, 3.5, 1.5, shoe); rr(ctx, -2 - swing * 3, -3, 8, 3.5, 1.5, shoe);
  } else {
    rr(ctx, -7, -12 - Math.max(0, swing) * 2, 6, 11, 2.5, legC); rr(ctx, 1, -12 - Math.max(0, -swing) * 2, 6, 11, 2.5, legC);
    rr(ctx, -7.5, -3 - Math.max(0, swing) * 2, 7, 3.5, 1.5, shoe); rr(ctx, 0.5, -3 - Math.max(0, -swing) * 2, 7, 3.5, 1.5, shoe);
  }

  // arms behind body when side view (far arm)
  const sleeve = o.style === 'tee' || o.style === 'ankara' || o.style === 'designer' ? skin : o.top;
  if (side) rr(ctx, -2 - swing * 2, -25, 5, 12, 2.5, shade(sleeve, -18));

  // torso
  const tw = curved ? 19 : 20, th = robe ? 22 : 16, ty = -27;
  const topY = robe ? ty : ty;
  if (robe) {
    ctx.beginPath();
    ctx.moveTo(-tw / 2, topY + 2); ctx.lineTo(tw / 2, topY + 2); ctx.lineTo(tw / 2 + (o.style === 'agbada' ? 6 : 3), -4); ctx.lineTo(-tw / 2 - (o.style === 'agbada' ? 6 : 3), -4); ctx.closePath();
    ctx.fillStyle = o.top; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
    if (o.style === 'agbada') { ctx.fillStyle = o.accent; ctx.fillRect(-3, topY + 4, 6, 12); }
    else { ctx.fillStyle = o.accent; ctx.fillRect(-tw / 2, -9, tw, 2); }
  } else {
    rr(ctx, -tw / 2, topY, tw, th, curved ? 7 : 5, o.top);
    if (o.style === 'ankara') {
      ctx.save(); ctx.beginPath(); ctx.roundRect(-tw / 2, topY, tw, th, 5); ctx.clip();
      ctx.fillStyle = o.accent; for (let i = -12; i < 12; i += 5) for (let j = 0; j < 18; j += 5) { ctx.beginPath(); ctx.arc(i + (j % 10 ? 2 : 0), topY + j + 2, 1.4, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#2f7d5b'; for (let i = -12; i < 12; i += 7) ctx.fillRect(i, topY, 2, th);
      ctx.restore(); rr(ctx, -tw / 2, topY, tw, th, 5, 'transparent');
    }
    if (o.style === 'blazer' && !side) {
      ctx.fillStyle = o.accent; ctx.beginPath(); ctx.moveTo(-4, topY); ctx.lineTo(4, topY); ctx.lineTo(0, topY + 8); ctx.closePath(); ctx.fill();
    }
    if (o.style === 'uniform' && !side) { ctx.fillStyle = o.accent; ctx.fillRect(3, topY + 4, 4, 4); ctx.fillRect(-tw / 2, topY + th - 4, tw, 2); }
    if (o.style === 'hoodie' && !side && dir !== 'up') { ctx.strokeStyle = o.accent; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-2, topY + 2); ctx.lineTo(-2, topY + 8); ctx.moveTo(2, topY + 2); ctx.lineTo(2, topY + 8); ctx.stroke(); }
    if (o.style === 'designer' && !side && dir !== 'up') { ctx.strokeStyle = o.accent; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, topY + 1, 6, 0.2, Math.PI - 0.2); ctx.stroke(); }
  }

  // near arms
  if (side) rr(ctx, -2 + swing * 2, -25, 5, 12, 2.5, sleeve);
  else {
    rr(ctx, -tw / 2 - 4, -25 + swing * 1.5, 5, 12, 2.5, sleeve);
    rr(ctx, tw / 2 - 1, -25 - swing * 1.5, 5, 12, 2.5, sleeve);
    circle(ctx, -tw / 2 - 1.5, -13 + swing * 1.5, 2.3, skin, false); circle(ctx, tw / 2 + 1.5, -13 - swing * 1.5, 2.3, skin, false);
  }

  // neck + head
  ctx.fillStyle = skinDark; ctx.fillRect(-3, -30, 6, 4);
  const hy = -40;
  // hair behind head
  if (hair === 'afro') circle(ctx, 0, hy - 2, 14.5, hairC);
  if (hair === 'braids' || hair === 'locs') {
    ctx.fillStyle = hairC;
    const n = hair === 'locs' ? 5 : 7;
    for (let i = 0; i < n; i++) { const a = -0.9 + (i / (n - 1)) * 1.8; rr(ctx, Math.sin(a) * 10 - 2, hy - 2, hair === 'locs' ? 4.5 : 3.5, dir === 'up' ? 20 : 15, 2, hairC); }
  }
  if (hair === 'hijab') { ctx.beginPath(); ctx.ellipse(0, hy + 4, 14, 15, 0, 0, Math.PI * 2); ctx.fillStyle = o.accent === '#ffffff' ? '#5b2a86' : shade(o.top, -10); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke(); }

  circle(ctx, 0, hy, 11.5, skin);

  // hair on top
  ctx.fillStyle = hairC;
  const cap = (h: number) => { ctx.beginPath(); ctx.arc(0, hy, 11.8, Math.PI * (1 + h), Math.PI * (2 - h)); ctx.closePath(); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke(); };
  if (dir === 'up' && hair !== 'hijab' && hair !== 'gele') circle(ctx, 0, hy, 11.6, hairC);
  else switch (hair) {
    case 'lowcut': cap(0.12); break;
    case 'afro': cap(0.05); break;
    case 'braids': case 'locs': cap(0.08); break;
    case 'cornrows': cap(0.1); ctx.strokeStyle = shade(hairC, 40); ctx.lineWidth = 0.8; for (let i = -6; i <= 6; i += 3) { ctx.beginPath(); ctx.moveTo(i, hy - 11); ctx.lineTo(i * 1.2, hy - 3); ctx.stroke(); } break;
    case 'bun': cap(0.1); circle(ctx, 0, hy - 14, 6, hairC); break;
    case 'gele': { ctx.beginPath(); ctx.ellipse(0, hy - 7, 15, 9, 0, Math.PI, 0); ctx.lineTo(13, hy - 3); ctx.lineTo(-13, hy - 3); ctx.closePath(); ctx.fillStyle = o.style === 'kaftan' ? '#6225e6' : o.accent === '#ffffff' ? '#e2457a' : o.accent; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke(); ctx.beginPath(); ctx.arc(9, hy - 13, 5, 0, 7); ctx.fill(); ctx.stroke(); break; }
    case 'hijab': { ctx.beginPath(); ctx.arc(0, hy, 12.5, Math.PI, 0); ctx.lineTo(12.5, hy + 2); ctx.lineTo(-12.5, hy + 2); ctx.fillStyle = o.accent === '#ffffff' ? '#5b2a86' : shade(o.top, -10); ctx.fill(); break; }
  }
  if (o.style === 'uniform' && dir !== 'up') { rr(ctx, -12, hy - 13, 24, 6, 2, o.top); ctx.fillStyle = o.top; ctx.fillRect(side ? 4 : -9, hy - 8, side ? 9 : 18, 2.5); }

  // face
  if (dir !== 'up') {
    ctx.fillStyle = '#20141c';
    if (side) { circle(ctx, 6, hy + 1, 1.6, '#20141c', false); ctx.fillStyle = shade(skin, -40); ctx.fillRect(7, hy + 6, 3, 1.2); }
    else {
      circle(ctx, -4.2, hy + 1, 1.7, '#20141c', false); circle(ctx, 4.2, hy + 1, 1.7, '#20141c', false);
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(-4.6, hy, 0.9, 0.9); ctx.fillRect(3.8, hy, 0.9, 0.9);
      ctx.strokeStyle = shade(skin, -60); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, hy + 4.5, 2.6, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.fillStyle = 'rgba(240,110,120,0.25)'; ctx.beginPath(); ctx.arc(-7, hy + 4, 2, 0, 7); ctx.arc(7, hy + 4, 2, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

/** Small portrait for UI: draws the character facing down into a canvas. */
export function drawPortrait(canvas: HTMLCanvasElement, look: Look, artKey?: string) {
  const ctx = canvas.getContext('2d')!;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 64, h = canvas.clientHeight || 64;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const s = h / 56;
  ctx.save(); ctx.translate(w / 2, h - 4); ctx.scale(s, s);
  drawCharacter(ctx, look, 0, 0, 'down', 0, false, artKey);
  ctx.restore();
}
