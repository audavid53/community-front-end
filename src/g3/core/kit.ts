import * as THREE from 'three';

type V3 = [number, number, number];
interface Opt { ry?: number; rx?: number; rz?: number }

/** Collects simple coloured shapes into one mesh, so a whole room or building is a single draw. */
export class Kit {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = [];
  private c = new THREE.Color(); private m = new THREE.Matrix4(); private n = new THREE.Matrix3(); private v = new THREE.Vector3(); private e = new THREE.Euler(); private q = new THREE.Quaternion();
  private o: V3 = [0, 0, 0];

  /** Everything added after this is shifted by (x, y, z). */
  at(x: number, y: number, z: number) { this.o = [x, y, z]; return this; }

  add(g: THREE.BufferGeometry, p: V3, color: string, opt: Opt = {}, s: V3 = [1, 1, 1]) {
    const src = g.index ? g.toNonIndexed() : g;
    this.c.set(color);
    this.q.setFromEuler(this.e.set(opt.rx ?? 0, opt.ry ?? 0, opt.rz ?? 0));
    this.m.compose(this.v.set(p[0] + this.o[0], p[1] + this.o[1], p[2] + this.o[2]).clone(), this.q, new THREE.Vector3(...s));
    this.n.getNormalMatrix(this.m);
    const P = src.attributes.position, N = src.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      this.v.fromBufferAttribute(P, i).applyMatrix4(this.m); this.pos.push(this.v.x, this.v.y, this.v.z);
      this.v.fromBufferAttribute(N, i).applyMatrix3(this.n).normalize(); this.nor.push(this.v.x, this.v.y, this.v.z);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
    return this;
  }
  /** Box: x, z centre; y is the bottom. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, opt?: Opt) { return this.add(new THREE.BoxGeometry(w, h, d), [x, y + h / 2, z], color, opt); }
  cyl(x: number, y: number, z: number, top: number, bottom: number, h: number, color: string, seg = 14, opt?: Opt) { return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), [x, y + h / 2, z], color, opt); }
  ball(x: number, y: number, z: number, r: number, color: string, s: V3 = [1, 1, 1], seg = 10) { return this.add(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), [x, y, z], color, {}, s); }

  // ---------- furniture and fittings ----------
  slats(x: number, y: number, z: number, len: number, h: number, axis: 'x' | 'z', color = '#b9793f') {
    const n = Math.round(len / 0.28);
    this.box(x, y, z, axis === 'x' ? len : 0.06, h, axis === 'x' ? 0.06 : len, '#7c4c25');
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (i + 0.5) * (len / n);
      this.box(axis === 'x' ? x + t : x + 0.06, y, axis === 'x' ? z + 0.06 : z + t, axis === 'x' ? 0.17 : 0.08, h, axis === 'x' ? 0.08 : 0.17, i % 3 === 1 ? '#c98a4e' : color);
    }
    return this;
  }
  plant(x: number, z: number, s = 1, y = 0) {
    this.cyl(x, y, z, 0.26 * s, 0.19 * s, 0.45 * s, '#e9e1d3', 12);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = (0.16 + (i % 3) * 0.08) * s;
      this.add(new THREE.SphereGeometry(0.2 * s, 6, 5), [x + Math.cos(a) * r, y + (0.75 + (i % 4) * 0.16) * s, z + Math.sin(a) * r], i % 2 ? '#3f8f4e' : '#57a85c', { ry: -a, rz: 0.6 }, [0.45, 1.5, 0.28]);
    }
    return this;
  }
  trailing(x: number, y: number, z: number, len: number, axis: 'x' | 'z') {
    const n = Math.round(len / 0.35);
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (i + 0.5) * (len / n), px = axis === 'x' ? x + t : x, pz = axis === 'x' ? z : z + t;
      this.ball(px, y + 0.1, pz, 0.17, i % 2 ? '#4a9b55' : '#66b065', [1, 0.8, 1], 7);
      const drops = 1 + ((i * 7) % 4);
      for (let k = 0; k < drops; k++) this.ball(px + ((k * 13) % 5 - 2) * 0.02, y - 0.12 - k * 0.17, pz, 0.08, k % 2 ? '#4a9b55' : '#5fae60', [1, 1.2, 1], 6);
    }
    return this;
  }
  desk(x: number, z: number, w = 1.5, d = 0.75, color = '#d3a066', ry = 0) {
    const g = (dx: number, y: number, dz: number, ww: number, h: number, dd: number, c: string) => { const cs = Math.cos(ry), sn = Math.sin(ry); this.box(x + dx * cs + dz * sn, y, z - dx * sn + dz * cs, ww, h, dd, c, { ry }); };
    g(0, 0.7, 0, w, 0.06, d, color);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.06, 0.7, 0.06, '#2f2b33');
    return this;
  }
  chair(x: number, z: number, ry = 0, color = '#8fa98b') {
    const g = (dx: number, y: number, dz: number, w: number, h: number, d: number, c: string) => { const cs = Math.cos(ry), sn = Math.sin(ry); this.box(x + dx * cs + dz * sn, y, z - dx * sn + dz * cs, w, h, d, c, { ry }); };
    g(0, 0.42, 0, 0.5, 0.08, 0.48, color); g(0, 0.5, -0.24, 0.48, 0.5, 0.07, color);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g(sx * 0.2, 0, sz * 0.19, 0.05, 0.42, 0.05, '#3a353f');
    return this;
  }
  sofa(x: number, z: number, w = 1.9, ry = 0, color = '#efe6d8') {
    const g = (dx: number, y: number, dz: number, ww: number, h: number, d: number, c: string) => { const cs = Math.cos(ry), sn = Math.sin(ry); this.box(x + dx * cs + dz * sn, y, z - dx * sn + dz * cs, ww, h, d, c, { ry }); };
    g(0, 0.12, 0, w, 0.3, 0.85, color); g(0, 0.42, -0.34, w, 0.45, 0.2, color);
    g(-w / 2 + 0.1, 0.42, 0.05, 0.2, 0.22, 0.75, color); g(w / 2 - 0.1, 0.42, 0.05, 0.2, 0.22, 0.75, color);
    g(-w / 4, 0.42, -0.18, 0.4, 0.34, 0.12, '#9bb58f');
    return this;
  }
  screen(x: number, y: number, z: number, ry = 0, w = 0.6) {
    this.box(x, y, z, 0.2, 0.03, 0.14, '#2a2730', { ry }); this.box(x, y, z, 0.04, 0.2, 0.04, '#2a2730', { ry });
    this.box(x, y + 0.14, z, w, 0.36, 0.04, '#23202a', { ry });
    this.box(x + Math.sin(ry) * 0.025, y + 0.17, z + Math.cos(ry) * 0.025, w - 0.06, 0.3, 0.01, '#6fc3e8', { ry });
    return this;
  }
  /** Bookshelf with coloured spines, open side facing +z (ry = 0). */
  shelf(x: number, z: number, w = 1.8, h = 2, ry = 0) {
    const cols = ['#d9543f', '#2f7dd1', '#f2b431', '#4f9d5b', '#7b4fc9', '#ef8a3c', '#e9e1d3'];
    const g = (dx: number, y: number, dz: number, ww: number, hh: number, d: number, c: string) => { const cs = Math.cos(ry), sn = Math.sin(ry); this.box(x + dx * cs + dz * sn, y, z - dx * sn + dz * cs, ww, hh, d, c, { ry }); };
    g(0, 0, -0.16, w, h, 0.05, '#a86f38'); g(-w / 2, 0, 0, 0.06, h, 0.38, '#c98a4e'); g(w / 2, 0, 0, 0.06, h, 0.38, '#c98a4e');
    const rows = Math.round(h / 0.5);
    for (let r = 0; r <= rows; r++) g(0, (r * (h - 0.05)) / rows, 0, w, 0.05, 0.38, '#c98a4e');
    for (let r = 0; r < rows; r++) { let px = -w / 2 + 0.12, i = r * 3; while (px < w / 2 - 0.15) { const bw = 0.06 + ((i * 5) % 4) * 0.015; g(px, (r * (h - 0.05)) / rows + 0.05, 0.02, bw, 0.28 + ((i * 3) % 3) * 0.04, 0.24, cols[i % cols.length]); px += bw + 0.012; i++; if (i % 9 === 0) px += 0.16; } }
    return this;
  }

  build(o: { shadow?: boolean; receive?: boolean; opacity?: number } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
    if (o.opacity !== undefined) { mat.transparent = true; mat.opacity = o.opacity; mat.depthWrite = false; mat.roughness = 0.15; }
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = o.shadow ?? true; mesh.receiveShadow = o.receive ?? true;
    return mesh;
  }
}

/** A flat sign or board drawn on a canvas. */
export function boardMesh(w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, px = 128) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * px); cv.height = Math.round(h * px);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const redraw = (d: typeof draw) => { const c = cv.getContext('2d')!; c.clearRect(0, 0, cv.width, cv.height); d(c, cv.width, cv.height); tex.needsUpdate = true; };
  redraw(draw);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  return Object.assign(mesh, { redraw });
}
export function signDraw(text: string, bg: string, fg = '#fff', sub?: string) {
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    c.fillStyle = bg; c.beginPath(); c.roundRect(0, 0, W, H, H * 0.16); c.fill();
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    let s = H * (sub ? 0.42 : 0.56); const font = (z: number, w = 800) => `${w} ${z}px Figtree, "Trebuchet MS", sans-serif`;
    c.font = font(s); while (c.measureText(text).width > W * 0.92 && s > 8) { s -= 2; c.font = font(s); }
    c.fillText(text, W / 2, sub ? H * 0.38 : H * 0.53);
    if (sub) { let z = H * 0.22; c.font = font(z, 600); while (c.measureText(sub).width > W * 0.9 && z > 8) { z -= 1; c.font = font(z, 600); } c.fillText(sub, W / 2, H * 0.76); }
  };
}
