import sharp from 'sharp';
import fs from 'node:fs/promises';
const source = process.argv[2] ?? 'art-work/community-v3/tools-source.png';
await fs.mkdir('public/assets/generated/tools', { recursive: true });
const boxes = { laptop: [170, 25, 615, 515], camera: [815, 80, 710, 435], notebook: [195, 545, 565, 435], phone: [855, 525, 515, 440] };
for (const [name, [left, top, width, height]] of Object.entries(boxes)) {
  await sharp(source).extract({ left, top, width, height }).resize(256, 256, { fit: 'contain', background: '#00000000' }).webp({ quality: 90 }).toFile(`public/assets/generated/tools/${name}.webp`);
}
console.log('Built four transparent inventory assets. Original alpha preserved.');
