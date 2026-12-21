import { THREE, scene, renderer, cam, frameCamera } from './scene.js';

const palette = { grass: '#a3bf78', tile: '#eee6d8', wood: '#bd976e', concrete: '#d5cdc0', carpet: '#d8c7e6', paving: '#ddd0ba', path: '#ddd1bc' };
const pixelsPerTile = 64 * Math.SQRT2;
const heightInWorld = pixels => pixels / (32 * Math.SQRT2 * Math.cos(Math.PI / 6));

function box(root, x, y, z, width, height, depth, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, roughness: .88 }));
  mesh.material.color.multiplyScalar(.58);
  mesh.position.set(x, y, z);
  root.add(mesh);
  return mesh;
}

function sign(root, text, color, x, y, z, width, rotate) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 768, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 66px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 384, 65, 716);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, .41), new THREE.MeshBasicMaterial({ map: texture }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotate;
  root.add(mesh);
}

function exterior(root, { w, d, h, building: style }) {
  const height = heightInWorld(h);
  box(root, w / 2, height / 2, d / 2, w, height, d, style.wall);
  box(root, w / 2, height, d / 2, w + .1, .17, d + .1, style.roof);
  box(root, w / 2, .12, d / 2, w + .04, .24, d + .04, style.trim);
  const floors = style.floors ?? 2;
  const right = style.door === 'right';
  const offset = (right ? d : w) * style.doorAt;
  const floorHeight = height / floors;
  for (const isRight of [false, true]) {
    const length = isRight ? d : w;
    for (let floor = 0; floor < floors; floor++) {
      for (let pos = .8; pos < length - .45; pos += 1.15) {
        if (isRight === right && floor === 0 && Math.abs(pos - offset) < 1.15) continue;
        const y = (floor + .57) * floorHeight;
        const x = isRight ? w : pos, z = isRight ? pos : d;
        box(root, x, y, z, isRight ? .1 : .84, floorHeight * .53, isRight ? .84 : .1, style.trim);
        box(root, x + (isRight ? .06 : 0), y, z + (isRight ? 0 : .06), isRight ? .03 : .68, floorHeight * .43, isRight ? .68 : .03, '#7797a4');
      }
    }
  }
  const doorHeight = floorHeight * .86;
  const x = right ? w : offset, z = right ? offset : d;
  box(root, x, doorHeight / 2, z, right ? .17 : 1.45, doorHeight, right ? 1.45 : .17, style.trim);
  box(root, x + (right ? .1 : 0), doorHeight / 2, z + (right ? 0 : .1), right ? .035 : 1.19, doorHeight * .88, right ? 1.19 : .035, '#536d79');
  sign(root, style.sign, style.trim, x + (right ? .11 : 0), doorHeight + .25, z + (right ? 0 : .11), Math.min(3.7, (right ? d : w) - .4), right ? Math.PI / 2 : 0);
  box(root, w * .73, height + .27, d * .23, .64, .39, .52, '#424750');
}

function interior(root, room) {
  const { w, h: d, interior: style } = room;
  const wallHeight = heightInWorld(style.height);
  box(root, w / 2, -.05, d / 2, w, .1, d, palette[room.base] ?? '#ddd0ba');
  for (const [index, zone] of room.floors.entries()) {
    box(root, zone.x + zone.w / 2, .008 + index * .002, zone.y + zone.d / 2,
      zone.w, .01, zone.d, zone.color ?? palette[zone.pattern] ?? '#ddd0ba');
  }
  const seams = [];
  for (let x = 1; x < w; x++) seams.push(x, .05, 0, x, .05, d);
  for (let z = 1; z < d; z++) seams.push(0, .05, z, w, .05, z);
  const grid = new THREE.BufferGeometry();
  grid.setAttribute('position', new THREE.Float32BufferAttribute(seams, 3));
  root.add(new THREE.LineSegments(grid, new THREE.LineBasicMaterial({
    color: '#55493c', transparent: true, opacity: .15, depthWrite: false,
  })));
  for (const right of [false, true]) {
    const length = right ? d : w;
    box(root, right ? 0 : length / 2, wallHeight / 2, right ? length / 2 : 0,
      right ? .13 : length, wallHeight, right ? length : .13, style.wall);
    box(root, right ? 0 : length / 2, wallHeight, right ? length / 2 : 0,
      right ? .16 : length, .09, right ? length : .16, style.wallTop);
    for (let position = 2; position < length - 1; position += 3.5) {
      box(root, right ? .075 : position, wallHeight * .64, right ? position : .075,
        right ? .045 : 1.5, wallHeight * .36, right ? 1.5 : .045, '#829ca7');
    }
  }
}

export function renderEnvironment(spec, kind) {
  const root = new THREE.Group();
  const room = kind === 'interior';
  const w = spec.w, d = room ? spec.h : spec.d;
  if (room) interior(root, spec);
  else exterior(root, spec);
  scene.add(root);
  try {
    // Frame the actual projected model bounds and preserve the game's world origin.
    const viewBounds = new THREE.Box2();
    root.updateMatrixWorld(true);
    const point = new THREE.Vector3();
    root.traverse(obj => {
      const vertices = obj.geometry?.getAttribute('position');
      if (!vertices) return;
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i).applyMatrix4(obj.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
        viewBounds.expandByPoint(new THREE.Vector2(point.x, point.y));
      }
    });
    const left = Math.floor(viewBounds.min.x * pixelsPerTile) - 4;
    const top = Math.ceil(viewBounds.max.y * pixelsPerTile) + 4;
    const width = Math.ceil(viewBounds.max.x * pixelsPerTile) + 4 - left;
    const height = top - Math.floor(viewBounds.min.y * pixelsPerTile) + 4;
    renderer.setSize(width, height);
    frameCamera({ w: width, h: height, footX: -left, footY: top }, pixelsPerTile);
    renderer.render(scene, cam);
    const anchor = new THREE.Vector3(room ? 0 : w, 0, room ? 0 : d).applyMatrix4(cam.matrixWorldInverse);
    return { image: renderer.domElement.toDataURL('image/webp', .92), ax: anchor.x * pixelsPerTile - left, ay: top - anchor.y * pixelsPerTile };
  } finally {
    scene.remove(root);
    root.traverse(obj => {
      obj.geometry?.dispose();
      obj.material?.map?.dispose();
      obj.material?.dispose();
    });
  }
}
