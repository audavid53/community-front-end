/** Axis-aligned blockers and a small grid path finder (x right, z towards the camera). */
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface Pt { x: number; z: number }
export const rect = (x: number, z: number, w: number, d: number): Rect => ({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2 });

export class Nav {
  private w: number; private h: number; private blocked: Uint8Array;
  constructor(public bounds: Rect, public solids: Rect[], private cell = 0.5, private pad = 0.32) {
    this.w = Math.ceil((bounds.x1 - bounds.x0) / cell); this.h = Math.ceil((bounds.z1 - bounds.z0) / cell);
    this.blocked = new Uint8Array(this.w * this.h); this.rebuild();
  }
  rebuild() {
    this.blocked.fill(0);
    for (const s of this.solids) {
      const a = this.cellOf(s.x0 - this.pad, s.z0 - this.pad), b = this.cellOf(s.x1 + this.pad, s.z1 + this.pad);
      for (let j = Math.max(0, a[1]); j <= Math.min(this.h - 1, b[1]); j++) for (let i = Math.max(0, a[0]); i <= Math.min(this.w - 1, b[0]); i++) {
        const c = this.center(i, j); if (c.x > s.x0 - this.pad && c.x < s.x1 + this.pad && c.z > s.z0 - this.pad && c.z < s.z1 + this.pad) this.blocked[j * this.w + i] = 1;
      }
    }
  }
  private cellOf(x: number, z: number): [number, number] { return [Math.floor((x - this.bounds.x0) / this.cell), Math.floor((z - this.bounds.z0) / this.cell)]; }
  private center(i: number, j: number): Pt { return { x: this.bounds.x0 + (i + 0.5) * this.cell, z: this.bounds.z0 + (j + 0.5) * this.cell }; }
  private free(i: number, j: number) { return i >= 0 && j >= 0 && i < this.w && j < this.h && !this.blocked[j * this.w + i]; }
  private nearestFree(i: number, j: number): [number, number] | null {
    if (this.free(i, j)) return [i, j];
    for (let r = 1; r < 14; r++) { let best: [number, number] | null = null, bd = 1e9; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !this.free(i + di, j + dj)) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; best = [i + di, j + dj]; } } if (best) return best; }
    return null;
  }
  private clear(a: Pt, b: Pt) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / (this.cell * 0.4));
    for (let k = 1; k < n; k++) { const [i, j] = this.cellOf(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n); if (!this.free(i, j)) return false; }
    return true;
  }
  path(from: Pt, to: Pt): Pt[] {
    const S = this.nearestFree(...this.cellOf(from.x, from.z)), T = this.nearestFree(...this.cellOf(to.x, to.z)); if (!S || !T) return [];
    const [ti, tj] = this.cellOf(to.x, to.z); const end = T[0] === ti && T[1] === tj ? { ...to } : this.center(...T);
    if (this.clear(from, end)) return [end];
    const N = this.w * this.h, g = new Float64Array(N).fill(1e9), done = new Uint8Array(N), prev = new Int32Array(N).fill(-1); const s = S[1] * this.w + S[0], t = T[1] * this.w + T[0];
    // binary heap of [cost, cell]
    const heap: [number, number][] = [[0, s]]; g[s] = 0;
    const push = (e: [number, number]) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    while (heap.length) {
      const [, u] = pop(); if (u === t) break; if (done[u]) continue; done[u] = 1; const ui = u % this.w, uj = (u / this.w) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ui + di, j = uj + dj; if (!this.free(i, j)) continue; if (di && dj && (!this.free(ui + di, uj) || !this.free(ui, uj + dj))) continue;
        const v = j * this.w + i, c = g[u] + (di && dj ? 1.414 : 1); if (c < g[v]) { g[v] = c; prev[v] = u; push([c + Math.hypot(i - T[0], j - T[1]), v]); }
      }
    }
    if (prev[t] < 0 && t !== s) return [];
    const cells: Pt[] = []; for (let c = t; c !== -1; c = prev[c]) cells.push(this.center(c % this.w, (c / this.w) | 0)); cells.reverse(); cells[cells.length - 1] = end;
    const out: Pt[] = []; let cur: Pt = from, i = 0;
    while (i < cells.length) { let k = cells.length - 1; while (k > i && !this.clear(cur, cells[k])) k--; out.push(cells[k]); cur = cells[k]; i = k + 1; }
    return out;
  }
  /** Moves a circle and slides it along anything solid. */
  slide(p: Pt, dx: number, dz: number, r = 0.3): Pt {
    let x = p.x + dx, z = p.z + dz;
    for (let k = 0; k < 2; k++) for (const s of this.solids) {
      const nx = Math.max(s.x0, Math.min(x, s.x1)), nz = Math.max(s.z0, Math.min(z, s.z1)); let ox = x - nx, oz = z - nz; const d = Math.hypot(ox, oz);
      if (d >= r) continue;
      if (d > 1e-5) { x = nx + (ox / d) * r; z = nz + (oz / d) * r; }
      else { const l = x - s.x0, rr = s.x1 - x, t = z - s.z0, b = s.z1 - z, m = Math.min(l, rr, t, b); ox = m === l ? -l - r : m === rr ? rr + r : 0; oz = ox ? 0 : m === t ? -t - r : b + r; x += ox; z += oz; }
    }
    const b = this.bounds; return { x: Math.max(b.x0 + r, Math.min(b.x1 - r, x)), z: Math.max(b.z0 + r, Math.min(b.z1 - r, z)) };
  }
}
