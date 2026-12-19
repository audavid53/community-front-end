import { sx, sy } from './iso';

export const OUT = 'rgba(40,28,60,0.35)';
export function shade(hex: string, amt: number) {
  if (hex.startsWith('rgb')) return hex;
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
export function poly(ctx: CanvasRenderingContext2D, pts: number[], fill: string, stroke?: string, lw = 1) {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
/** Diamond (floor quad) for the tile rect x..x+w, y..y+d at height z (px). */
export function floorQuad(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, fill: string, stroke?: string, z = 0) {
  poly(ctx, [sx(x, y), sy(x, y) - z, sx(x + w, y), sy(x + w, y) - z, sx(x + w, y + d), sy(x + w, y + d) - z, sx(x, y + d), sy(x, y + d) - z], fill, stroke);
}
export function quadPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, z = 0) {
  ctx.beginPath(); ctx.moveTo(sx(x, y), sy(x, y) - z); ctx.lineTo(sx(x + w, y), sy(x + w, y) - z); ctx.lineTo(sx(x + w, y + d), sy(x + w, y + d) - z); ctx.lineTo(sx(x, y + d), sy(x, y + d) - z); ctx.closePath();
}
/** Solid prism. Light from the top-left: top is lightest, +y (left) face mid, +x (right) face darkest. */
export function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, h: number, color: string, opts: { top?: string; left?: string; right?: string; z?: number; stroke?: boolean } = {}) {
  const z = opts.z ?? 0;
  const top = opts.top ?? shade(color, 22), left = opts.left ?? color, right = opts.right ?? shade(color, -28);
  const s = opts.stroke === false ? undefined : OUT;
  // left (+y) face
  poly(ctx, [sx(x, y + d), sy(x, y + d) - z, sx(x + w, y + d), sy(x + w, y + d) - z, sx(x + w, y + d), sy(x + w, y + d) - z - h, sx(x, y + d), sy(x, y + d) - z - h], left, s);
  // right (+x) face
  poly(ctx, [sx(x + w, y), sy(x + w, y) - z, sx(x + w, y + d), sy(x + w, y + d) - z, sx(x + w, y + d), sy(x + w, y + d) - z - h, sx(x + w, y), sy(x + w, y) - z - h], right, s);
  floorQuad(ctx, x, y, w, d, top, s, z + h);
}
/** A parallelogram on the +y (left) face of a box: from t0..t1 along x, at heights z0..z1. */
export function leftFaceRect(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, z0: number, z1: number, fill: string, stroke?: string) {
  poly(ctx, [sx(x0, y), sy(x0, y) - z0, sx(x1, y), sy(x1, y) - z0, sx(x1, y), sy(x1, y) - z1, sx(x0, y), sy(x0, y) - z1], fill, stroke);
}
/** A parallelogram on the +x (right) face: y0..y1 along y. */
export function rightFaceRect(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number, z0: number, z1: number, fill: string, stroke?: string) {
  poly(ctx, [sx(x, y0), sy(x, y0) - z0, sx(x, y1), sy(x, y1) - z0, sx(x, y1), sy(x, y1) - z1, sx(x, y0), sy(x, y0) - z1], fill, stroke);
}
export function ellipseShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, alpha = 0.22) {
  ctx.fillStyle = `rgba(30,20,50,${alpha})`; ctx.beginPath(); ctx.ellipse(sx(x, y), sy(x, y), rx, rx / 2, 0, 0, 7); ctx.fill();
}
export function cone(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, h: number, color: string) {
  ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx, cy - h); ctx.lineTo(cx + r, cy); ctx.ellipse(cx, cy, r, r / 2, 0, 0, Math.PI); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx, cy - h); ctx.lineTo(cx + r, cy); ctx.ellipse(cx, cy, r, r / 2, 0, 0, Math.PI / 2); ctx.closePath();
  ctx.fillStyle = shade(color, -24); ctx.fill();
}
export function text(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'center', outline?: string) {
  ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeText(t, x, y); }
  ctx.fillStyle = color; ctx.fillText(t, x, y);
}
