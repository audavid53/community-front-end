import '../styles.css';
import { ARENA, type MapDef } from '../../shared/map';
import { SpriteScene } from '../world2d/SpriteScene';

const host = document.getElementById('world')!;
let scene: SpriteScene | undefined;
let token = 0;
async function show(before: boolean) {
  const current = ++token;
  const def = before ? await (await fetch('/art-work/environment-v2/arena-before.json')).json() as MapDef : ARENA;
  if (current !== token) return;
  scene?.dispose();
  const progress = document.getElementById('progress')!;
  const next = new SpriteScene(host, def, { environmentDesign: !before, onProgress(pending) { progress.textContent = pending ? `Loading ${pending} pieces…` : ''; if (!pending) next.fitAll(); } });
  scene = next;
  document.getElementById('before')!.setAttribute('aria-pressed', String(before));
  document.getElementById('after')!.setAttribute('aria-pressed', String(!before));
}
document.getElementById('before')!.onclick = () => { void show(true); };
document.getElementById('after')!.onclick = () => { void show(false); };
document.getElementById('overview')!.onclick = () => scene?.fitAll();
document.getElementById('plaza')!.onclick = () => { scene?.jumpTo(32, 22); scene?.setZoom(0.9); };
document.getElementById('office')!.onclick = () => { scene?.jumpTo(10, 7); scene?.setZoom(1.05); };
const resize = new ResizeObserver(() => { const rect = host.getBoundingClientRect(); scene?.resize(rect.width, rect.height); });
resize.observe(host);
let frame = 0;
function render() { scene?.render(); frame = requestAnimationFrame(render); }
render();
void show(false);
window.addEventListener('pagehide', () => { cancelAnimationFrame(frame); resize.disconnect(); scene?.dispose(); }, { once: true });
