// Dev-only preview of generated art: animated character, props overlay, world before/after.
const CHAR = new URLSearchParams(location.search).get('char') ?? 'amara';
const BASE = '/assets/generated';
const DIRS8 = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'] as const;

interface CharMeta {
  cell: { w: number; h: number };
  feet: { x: number; y: number };
  dirs: string[];
  mirrored: Record<string, string>;
  anims: Record<string, number[]>;
  head: Record<string, { x: number; y: number }[]>;
}
interface PropMeta {
  id: string;
  name: string;
  slot: string;
  views: Record<string, { file: string; w: number; h: number }>;
}

// extra fine-tuning per slot on top of each view's generated offset (pixels / scale)
const offsets: Record<string, { dx: number; dy: number; scale: number }> = {
  head: { dx: 0, dy: 0, scale: 1 },
  face: { dx: 0, dy: 0, scale: 1 },
  back: { dx: 0, dy: 0, scale: 1 },
};

const load = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

async function main() {
  const meta: CharMeta = await (await fetch(`${BASE}/characters/${CHAR}.json`)).json();
  const atlas = await load(`${BASE}/characters/${CHAR}.webp`);
  (document.getElementById('atlas') as HTMLImageElement).src = atlas.src;
  let props: Record<string, PropMeta> = {};
  try {
    props = await (await fetch(`${BASE}/props/index.json`)).json();
  } catch {
    /* no props yet */
  }
  const propImgs: Record<string, HTMLImageElement> = {};
  for (const p of Object.values(props)) for (const [d, v] of Object.entries(p.views)) propImgs[`${p.id}-${d}`] = await load(`${BASE}/props/${v.file}`);
  const on = new Set(Object.keys(props));

  const toggles = document.getElementById('props-toggles')!;
  for (const p of Object.values(props)) {
    const l = document.createElement('label');
    l.innerHTML = `<input type="checkbox" checked /> ${p.name}`;
    l.querySelector('input')!.addEventListener('change', (e) => ((e.target as HTMLInputElement).checked ? on.add(p.id) : on.delete(p.id)));
    toggles.append(l);
  }
  const tuning = document.getElementById('tuning')!;
  const out = document.getElementById('offsets')!;
  const showOffsets = () => (out.textContent = JSON.stringify(offsets, null, 2));
  for (const slot of Object.keys(offsets)) {
    for (const k of ['dx', 'dy', 'scale'] as const) {
      const l = document.createElement('label');
      const range = k === 'scale' ? [0.5, 1.6, 0.02] : [-60, 60, 1];
      l.innerHTML = `${slot}.${k} <input type="range" min="${range[0]}" max="${range[1]}" step="${range[2]}" value="${offsets[slot][k]}" />`;
      l.querySelector('input')!.addEventListener('input', (e) => {
        offsets[slot][k] = Number((e.target as HTMLInputElement).value);
        showOffsets();
      });
      tuning.append(l);
    }
  }
  showOffsets();

  const holder = document.getElementById('dirs')!;
  const canvases = DIRS8.map((d) => {
    const f = document.createElement('figure');
    const c = document.createElement('canvas');
    c.width = meta.cell.w;
    c.height = meta.cell.h;
    c.style.width = meta.cell.w * 0.6 + 'px';
    f.append(c, Object.assign(document.createElement('figcaption'), { textContent: d }));
    holder.append(f);
    return c;
  });

  let frame = 0;
  const draw = () => {
    const anim = (document.querySelector('input[name=anim]:checked') as HTMLInputElement).value;
    const seq = meta.anims[anim];
    const fi = seq[frame % seq.length];
    DIRS8.forEach((d, i) => {
      const src = meta.mirrored[d] ?? d;
      const row = meta.dirs.indexOf(src);
      const flip = src !== d;
      const ctx = canvases[i].getContext('2d')!;
      ctx.clearRect(0, 0, meta.cell.w, meta.cell.h);
      ctx.save();
      if (flip) {
        ctx.translate(meta.cell.w, 0);
        ctx.scale(-1, 1);
      }
      // shadow
      ctx.fillStyle = 'rgba(22,19,46,0.18)';
      ctx.beginPath();
      ctx.ellipse(meta.feet.x, meta.feet.y, 34, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      const head = meta.head[src][fi];
      // each view stores only its visible part and its offset from the head anchor,
      // so props always draw on top of the body
      const drawProp = (slot: string) => {
        for (const p of Object.values(props)) {
          if (p.slot !== slot || !on.has(p.id)) continue;
          const img = propImgs[`${p.id}-${src}`];
          const v = (p.views as Record<string, { dx?: number; dy?: number }>)[src];
          if (!img || !v) continue;
          const o = offsets[slot];
          const w = img.width * o.scale;
          const h = img.height * o.scale;
          ctx.drawImage(img, head.x + (v.dx ?? 0) + o.dx, head.y + (v.dy ?? 0) + o.dy, w, h);
        }
      };
      ctx.drawImage(atlas, fi * meta.cell.w, row * meta.cell.h, meta.cell.w, meta.cell.h, 0, 0, meta.cell.w, meta.cell.h);
      drawProp('back');
      drawProp('face');
      drawProp('head');
      ctx.restore();
    });
    frame++;
  };
  setInterval(draw, 140);

  // world before/after
  const world = document.getElementById('world')!;
  for (const name of ['tile-cafe', 'prop-f_desk', 'prop-f_chairDesk', 'prop-f_pottedPlant', 'prop-f_loungeSofa', 'prop-f_tableRound']) {
    const div = document.createElement('div');
    div.className = 'pair';
    div.innerHTML = `<img src="${BASE}/world/${name}.before.png" alt="${name} before" onerror="this.parentElement.remove()" /><img src="${BASE}/world/${name}.webp" alt="${name} after" />`;
    world.append(div);
  }
}

main().catch((e) => (document.body.innerHTML = `<pre>${String(e)}</pre>`));
