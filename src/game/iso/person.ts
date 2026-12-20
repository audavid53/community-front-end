import type { Look } from '../types';
import { SKIN_TONES, HAIR_COLORS, HAIR_STYLES, outfitById } from '../data/looks';
import { dir4, type IsoDir } from './iso';
import { drawSpritePerson, fpsOf, type Anim } from './sprites';
import { shade } from './draw';
import { art } from '../engine/assets';

/**
 * People are drawn with natural proportions (head about 1/6 of height), seen from the same
 * three-quarter isometric camera as the world. About 50 px tall at zoom 1.
 * Sprite sheets ("char.<id>", see ASSET-BRIEF.md) replace this when present.
 */
export type CarryKind = 'paper' | 'box' | 'book' | 'plate' | 'cash';
const CARRY: Record<CarryKind, [string, string]> = { paper: ['#ffffff', '#d9d9e3'], box: ['#c99a5b', '#9c7038'], book: ['#3b6fd8', '#2a50a0'], plate: ['#ffffff', '#f2a541'], cash: ['#3cbf6e', '#23864a'] };

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
}

export interface PersonOpts { artKey?: string; carry?: { kind: CarryKind; n: number }; scale?: number; sitting?: boolean; anim?: Anim; t?: number }
export function drawPerson(ctx: CanvasRenderingContext2D, look: Look, px: number, py: number, dir8: IsoDir, phase: number, moving: boolean, opts: PersonOpts = {}) {
  // layered sprites from the 3D blockout
  const carrying = !!opts.carry?.n;
  const anim: Anim = opts.anim ?? (moving ? (carrying ? 'carry' : 'walk') : opts.sitting ? 'sit' : carrying ? 'carryidle' : 'idle');
  const walking = anim === 'walk' || anim === 'carry';
  const t = opts.t ?? performance.now() / 1000;
  const frame = walking ? (phase / (Math.PI * 2)) * 8 : t * fpsOf(anim) + (px * 0.013);
  if (drawSpritePerson(ctx, look, px, py, dir8, anim, frame, opts.scale ?? 1)) return;
  const dir = dir4(dir8);
  const sheet = opts.artKey ? art('char.' + opts.artKey) : undefined;
  if (sheet?.naturalWidth === 1200 && sheet.naturalHeight === 1500 && !opts.sitting && !opts.carry?.n) {
    const row = dir === 'se' || dir === 'sw' ? 1 : 3;
    const frame = moving ? 2 + Math.floor(phase / (Math.PI / 2)) % 4 : Math.floor(performance.now() / 650) % 2;
    const scale = 0.2 * (opts.scale ?? 1);
    ctx.save();
    ctx.translate(px, py);
    if (dir === 'sw' || dir === 'nw') ctx.scale(-1, 1);
    ctx.drawImage(sheet, frame * 200, row * 300, 200, 300, -100 * scale, -292 * scale, 200 * scale, 300 * scale);
    ctx.restore();
    return;
  }
  const s = opts.scale ?? 1;
  ctx.save(); ctx.translate(px, py); ctx.scale(s, s);
  const back = dir === 'ne' || dir === 'nw';
  if (dir === 'sw' || dir === 'nw') ctx.scale(-1, 1);
  const skin = SKIN_TONES[look.skin] ?? SKIN_TONES[3];
  const hairC = HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0];
  const hair = HAIR_STYLES[look.hair]?.id ?? 'lowcut';
  const o = outfitById(look.outfit);
  const robe = o.style === 'kaftan' || o.style === 'agbada';
  const curved = look.body === 'b';
  const sw = moving ? Math.sin(phase) : 0;
  const bob = moving ? -Math.abs(Math.cos(phase)) * 1.2 : 0;
  const sit = opts.sitting ? 7 : 0;

  // shadow
  ctx.fillStyle = 'rgba(30,20,50,0.25)'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.5, 0, 0, 7); ctx.fill();
  ctx.translate(0, bob + sit);

  const shoe = '#2b2433';
  const legC = robe ? shade(o.bottom, -20) : o.bottom;
  // legs: back leg then front leg, offset in the walking direction
  const legH = 17 - sit;
  for (const side of [-1, 1]) {
    const off = side * sw * 3.2;
    rr(ctx, (side < 0 ? -5.5 : 0.8) + off * 0.5, -legH - 1, 4.6, legH, 2, side < 0 ? shade(legC, -18) : legC);
    rr(ctx, (side < 0 ? -6.2 : 0.4) + off * 0.5 + 1.2, -3, 5.6, 3, 1.5, shoe);
  }
  // torso
  const tw = curved ? 12 : 13, ty = -legH - 15;
  const torsoH = robe ? 15 + legH * 0.75 : 16;
  ctx.beginPath();
  if (curved) { ctx.moveTo(-tw / 2, ty + 2); ctx.quadraticCurveTo(-tw / 2 - 1, ty + 9, -tw / 2 + 1, ty + 11); ctx.lineTo(-tw / 2 - (robe ? 2 : 0.5), ty + torsoH); ctx.lineTo(tw / 2 + (robe ? 2 : 0.5), ty + torsoH); ctx.lineTo(tw / 2 - 1, ty + 11); ctx.quadraticCurveTo(tw / 2 + 1, ty + 9, tw / 2, ty + 2); }
  else { ctx.moveTo(-tw / 2, ty + 2); ctx.lineTo(-tw / 2 - (robe ? 2.5 : 0), ty + torsoH); ctx.lineTo(tw / 2 + (robe ? 2.5 : 0), ty + torsoH); ctx.lineTo(tw / 2, ty + 2); }
  ctx.quadraticCurveTo(0, ty - 2, -tw / 2, ty + 2); ctx.closePath();
  ctx.fillStyle = o.top; ctx.fill();
  // shading on the far side
  ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect(back ? -tw : 1.5, ty - 2, tw, torsoH + 4); ctx.restore();
  // outfit details (front only)
  if (!back) {
    if (o.style === 'blazer' || o.style === 'uniform') { ctx.fillStyle = o.style === 'uniform' ? o.accent : '#fff'; ctx.beginPath(); ctx.moveTo(-2, ty + 1); ctx.lineTo(0, ty + 7); ctx.lineTo(2, ty + 1); ctx.fill(); if (o.style === 'uniform') { ctx.fillStyle = o.accent; ctx.fillRect(2.5, ty + 5, 3, 3); } }
    if (o.style === 'ankara') { ctx.fillStyle = o.accent; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-3.5 + (i % 2) * 6, ty + 5 + Math.floor(i / 2) * 6, 1.6, 0, 7); ctx.fill(); } }
    if (o.style === 'hoodie') { ctx.strokeStyle = o.accent; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-1.5, ty + 2); ctx.lineTo(-1.5, ty + 7); ctx.moveTo(1.5, ty + 2); ctx.lineTo(1.5, ty + 7); ctx.stroke(); }
    if (robe) { ctx.fillStyle = o.accent; ctx.fillRect(-1, ty + 2, 2, Math.min(torsoH - 4, 12)); }
    if (o.style === 'designer') { ctx.fillStyle = o.accent; ctx.fillRect(-tw / 2, ty + 8, tw, 2); }
    if (o.style === 'tee') { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(0, ty + 7, 1.8, 0, 7); ctx.fill(); }
  }
  // arms
  const armC = o.style === 'tee' || o.style === 'ankara' ? skin : o.top;
  for (const side of [-1, 1]) {
    const swing = -side * sw * 3;
    ctx.save(); ctx.translate(side * (tw / 2 + 0.5), ty + 3); ctx.rotate((swing * Math.PI) / 40 + (opts.carry ? -side * 0.15 : 0));
    rr(ctx, -2, 0, 4, 13, 2, side < 0 ? shade(armC, -14) : armC);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, 13, 2.2, 0, 7); ctx.fill();
    ctx.restore();
  }
  // head
  const hy = ty - 7;
  ctx.fillStyle = skin; ctx.fillRect(-1.6, ty - 3, 3.2, 4);
  if (hair === 'afro') { ctx.fillStyle = hairC; ctx.beginPath(); ctx.arc(0, hy - 3, 8.8, 0, 7); ctx.fill(); }
  if (hair === 'hijab') { ctx.fillStyle = '#1f8a70'; ctx.beginPath(); ctx.ellipse(0, hy - 0.5, 7.8, 8.6, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(-7.6, hy + 2); ctx.lineTo(-8.5, hy + 13); ctx.lineTo(8.5, hy + 13); ctx.lineTo(7.6, hy + 2); ctx.fill(); }
  ctx.beginPath(); ctx.ellipse(0, hy, 6, 6.8, 0, 0, 7); ctx.fillStyle = skin; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, hy, 6, 6.8, 0, 0, 7); ctx.clip(); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(back ? -7 : 2.5, hy - 8, 6, 16); ctx.restore();
  drawHair(ctx, hair, hairC, hy, back);
  if (!back && hair !== 'hijab') {
    ctx.fillStyle = '#1c1420'; ctx.beginPath(); ctx.arc(1, hy, 0.9, 0, 7); ctx.arc(4, hy, 0.9, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(60,20,20,0.7)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(2.6, hy + 2.6, 1.2, 0.2, Math.PI - 0.2); ctx.stroke();
  } else if (!back) {
    ctx.fillStyle = '#1c1420'; ctx.beginPath(); ctx.arc(1, hy + 0.5, 0.9, 0, 7); ctx.arc(4, hy + 0.5, 0.9, 0, 7); ctx.fill();
  }
  if (o.style === 'uniform') { ctx.fillStyle = o.top; ctx.beginPath(); ctx.ellipse(0, hy - 5, 6.5, 2.6, 0, 0, 7); ctx.fill(); ctx.fillRect(-6, hy - 7, 12, 2.5); ctx.fillStyle = o.accent; ctx.fillRect(-1, hy - 6.5, 2, 1.6); }

  // carried stack
  if (opts.carry && opts.carry.n > 0) {
    const [c1, c2] = CARRY[opts.carry.kind];
    const n = Math.min(opts.carry.n, 10);
    const bx = back ? -4 : 6, by = ty + 8;
    const item = art('item.' + opts.carry.kind);
    for (let i = 0; i < n; i++) {
      const yy = by - i * 4.2;
      if (item) {
        const h = 14 * item.naturalHeight / item.naturalWidth;
        ctx.drawImage(item, bx - 7, yy - h, 14, h);
        continue;
      }
      ctx.fillStyle = c2; ctx.fillRect(bx - 6, yy - 3, 12, 4);
      ctx.fillStyle = c1; ctx.fillRect(bx - 6, yy - 4.5, 12, 2.2);
      ctx.strokeStyle = 'rgba(40,28,60,0.35)'; ctx.lineWidth = 0.6; ctx.strokeRect(bx - 6, yy - 4.5, 12, 5.5);
    }
  }
  ctx.restore();
}

function drawHair(ctx: CanvasRenderingContext2D, style: string, c: string, hy: number, back: boolean) {
  ctx.fillStyle = c;
  switch (style) {
    case 'lowcut': ctx.beginPath(); ctx.ellipse(0, hy - 2.2, 6.2, 5, 0, Math.PI, 0); ctx.fill(); if (back) { ctx.beginPath(); ctx.ellipse(0, hy, 6, 6.6, 0, 0, 7); ctx.fill(); } break;
    case 'afro': ctx.beginPath(); ctx.ellipse(0, hy - 3, 6.8, 5, 0, Math.PI, 0); ctx.fill(); if (back) { ctx.beginPath(); ctx.arc(0, hy - 2, 8, 0, 7); ctx.fill(); } break;
    case 'braids': case 'locs': {
      ctx.beginPath(); ctx.ellipse(0, hy - 2.5, 6.8, 5.6, 0, Math.PI, 0); ctx.fill();
      const len = style === 'locs' ? 12 : 15;
      for (let i = -3; i <= 3; i++) { if (!back && i > -1 && i < 3) continue; ctx.fillRect(i * 2 - 0.8, hy - 2, 1.8, len); }
      if (back) { ctx.beginPath(); ctx.ellipse(0, hy, 6.4, 7, 0, 0, 7); ctx.fill(); }
      break;
    }
    case 'cornrows': ctx.beginPath(); ctx.ellipse(0, hy - 2, 6.2, 5.4, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.7; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 2.2, hy - 6.5); ctx.lineTo(i * 2.2, hy - 2); ctx.stroke(); } if (back) { ctx.beginPath(); ctx.ellipse(0, hy, 6, 6.6, 0, 0, 7); ctx.fill(); } break;
    case 'bun': ctx.beginPath(); ctx.ellipse(0, hy - 2.2, 6.3, 5, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.arc(0, hy - 9, 4, 0, 7); ctx.fill(); if (back) { ctx.beginPath(); ctx.ellipse(0, hy, 6, 6.6, 0, 0, 7); ctx.fill(); } break;
    case 'gele': { ctx.fillStyle = '#7b3fe4'; ctx.beginPath(); ctx.ellipse(0, hy - 5, 9, 5.5, -0.15, 0, 7); ctx.fill(); ctx.fillStyle = '#a575ff'; ctx.beginPath(); ctx.ellipse(2, hy - 8, 6, 3, 0.3, 0, 7); ctx.fill(); break; }
    case 'hijab': { ctx.fillStyle = '#1f8a70'; ctx.beginPath(); ctx.ellipse(0, hy - 0.5, 7.8, 8.6, 0, 0, 7); if (!back) ctx.ellipse(1.5, hy + 0.5, 4.6, 5.4, 0, 0, 7, true); ctx.fill('evenodd'); break; }
  }
}

/** Head-and-shoulders portrait for UI. */
export function drawPortraitIso(canvas: HTMLCanvasElement, look: Look, artKey?: string, anim: Anim = 'idle', t = 0): boolean {
  const ctx = canvas.getContext('2d')!; ctx.clearRect(0, 0, canvas.width, canvas.height);
  // head and shoulders from the layered sprites: cell rows ~14..86 fill the canvas
  const H = canvas.height, k = H / 74, sc = k / 0.4;
  if (drawSpritePerson(ctx, look, canvas.width / 2, (180 - 36) * k, 's', anim, t, sc)) return true;
  const p = art('portrait.' + (artKey ?? ''));
  if (p) { ctx.drawImage(p, 0, 0, canvas.width, canvas.height); return true; }
  // draw the figure big, then let the canvas crop to upper body
  const s = canvas.width / 30;
  drawPerson(ctx, look, canvas.width / 2, canvas.height + s * 22, 'se', 0, false, { scale: s });
  return false;
}
/** Full-body preview for the character creator. */
export function drawFullIso(canvas: HTMLCanvasElement, look: Look): boolean {
  const ctx = canvas.getContext('2d')!; ctx.clearRect(0, 0, canvas.width, canvas.height);
  const k = canvas.height / 176;
  if (drawSpritePerson(ctx, look, canvas.width / 2, canvas.height - 8 * k, 'se', 'idle', 0, k / 0.4)) return true;
  const s = canvas.height / 62;
  drawPerson(ctx, look, canvas.width / 2, canvas.height - 6 * s, 'se', 0, false, { scale: s });
  return false;
}
