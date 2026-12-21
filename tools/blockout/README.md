# 3D blockout -> 2D sprite layers

One shared base body (Quaternius modular character, CC0) with Whiteout-like stylised proportions
(bigger head and hands, sturdier limbs). Every person in the game is this body plus tinted layers.

- `scene.js` builds the body, hair shapes, hats and held props, the 12 shared animations, and renders
  each layer separately with the other layers as invisible depth occluders. Layers stack in any order.
- `render.mjs` renders every body + hair combination to `public/assets/arena/people/<combo>/<layer>.webp`
  plus `people.json` (trimmed frame rects, offsets, fps). Run `npx tsx tools/blockout/render.mjs [combo ...]`.
- Run `npx tsx tools/blockout/render.mjs --environment` to render the six building exteriors and six room shells directly from the Arena scene dimensions, colours, floor zones and entrance definitions. It writes transparent WebPs and the placement anchors in `public/assets/arena/fit.json`. The earlier painted assets are still available through the regular manifest.
- The renderer uses Playwright. Install it locally with `npm install --no-save --package-lock=false playwright` and run `npx playwright install chromium`, or set `ARENA_CHROMIUM` to an installed Chromium browser executable.
- `src/game/iso/sprites.ts` tints and stacks the layers in the game and caches the composited frames.

Camera: 2:1 isometric (azimuth 45 deg, pitch 30 deg), same as the game grid. Directions s, se, e, ne, n
are rendered; sw, w, nw are mirrors. Cell 144 x 208 px, feet at (72, 180), drawn at 0.4 scale.

Animations: idle, walk, work, talk, wave, carry, carryidle, sit, sitwork, tired, phone, cheer.
Poses missing from the clip library are added in the character's own frame (see `POSES`).

Models in `models/` are CC0: Quaternius characters, Kenney Furniture Kit, City Kit (Commercial),
City Builder starter kit, Food Kit and Car Kit (via @netforge/asset-library-files and KenneyNL on GitHub).
Next step for style: AI restyle one key frame per layer item, then apply to all frames (see the plan doc).
