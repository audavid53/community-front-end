import * as THREE from 'three';
import { engine } from './engine';
import type { Pt } from './nav';

/** The purple marker that shows where to go next, with an edge arrow when it is off screen. */
let obj: THREE.Group | null = null; let at: (() => Pt) | null = null; let arrow: HTMLElement | null = null;
export function guideTo(p: Pt | (() => Pt) | null) { at = !p ? null : typeof p === 'function' ? p : () => p; }
export const guideAt = () => at?.() ?? null;
export function mountGuide(host: HTMLElement) {
  arrow = document.createElement('div'); arrow.className = 'g3-arrow'; arrow.innerHTML = '<svg viewBox="0 0 40 40" width="44" height="44"><circle cx="20" cy="20" r="18" fill="#6225e6"/><path d="M20 8 30 27 20 22 10 27z" fill="#fff"/></svg>'; host.appendChild(arrow);
  if (obj) return;
  obj = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#7a3cf5' }); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), m); gem.scale.y = 1.4; gem.name = 'gem';
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7a3cf5', transparent: true, opacity: 0.75, depthWrite: false })); ring.position.y = 0.09; ring.name = 'ring';
  obj.add(gem, ring); engine.scene.add(obj);
  engine.onFrame.push(() => {
    const p = at?.(); obj!.visible = !!p && !engine.frozen; if (!arrow) return; if (!p || engine.frozen) { arrow.style.opacity = '0'; return; }
    obj!.position.set(p.x, 0, p.z); const t = engine.time; gem.position.y = 3 + Math.sin(t * 3) * 0.18; gem.rotation.y = t * 2; const s = 1 + Math.sin(t * 3) * 0.07; ring.scale.set(s, 1, s);
    const v = new THREE.Vector3(p.x, 1.5, p.z).project(engine.camera); const w = host.clientWidth, h = host.clientHeight;
    if (Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.85) { arrow.style.opacity = '0'; return; }
    const a = Math.atan2(-v.y * h, v.x * w); const rx = w / 2 - 46, ry = h / 2 - 120; const k = Math.min(rx / Math.max(1e-3, Math.abs(Math.cos(a))), ry / Math.max(1e-3, Math.abs(Math.sin(a))));
    let ax = w / 2 + Math.cos(a) * k, ay = h / 2 + Math.sin(a) * k; const narrow = w <= 720; if (ax < (narrow ? 270 : 340) && ay < (narrow ? 230 : 260)) { if (narrow) ay = 230; else ax = 340; } // clear of the status and goal panels
    arrow.style.opacity = '1'; arrow.style.transform = `translate(${ax - 22}px, ${ay - 22}px) rotate(${a + Math.PI / 2}rad)`;
  });
}
