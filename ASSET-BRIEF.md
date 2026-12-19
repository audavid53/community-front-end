# Career Arena: 2D asset brief (for the GPT image agent)

This brief tells an image-generation agent exactly what to draw so the art drops straight into the game.
The game already runs with built-in art drawn in code, so assets can arrive in any order. Each file you deliver replaces one placeholder as soon as its key is added to `public/assets/arena/manifest.json`.

## 1. The look in one paragraph

A bright, tidy **isometric diorama** of a Lagos-like Nigerian city, in the style of modern casual "idle tycoon" mobile games. Everything is seen from a fixed **isometric camera (2:1 tiles, about 30° down, rotated 45°)**, so we always see the top and two sides of every object. Shapes are **clean and chunky, low-detail, with soft flat shading**: a light top, a mid left face and a darker right face, with light from the top-left. There are **no chibi characters**: people have **natural proportions** (head about 1/6 of height), small in the world, like little figurines. The palette is cheerful and saturated but not neon. Each building interior is a **cut-away room** with two back walls visible and the front walls removed, like a dollhouse, with coloured activity areas on the floor.

Reference words for prompts: *"isometric diorama, casual mobile tycoon game, clean low-poly look rendered as 2D, soft flat shading, natural-proportion small characters, Nigerian city, bright daylight"*.
Don't name or copy any existing game, studio or brand. All company names are fictional (see below).

## 2. Palette

| Role | Hex |
|---|---|
| Brand purple (Compass University, doors, UI) | `#6225e6` (dark `#3d1499`, light `#efe8ff`) |
| Cream walls / plaza paving | `#fff8ec`, `#f1e4c6` |
| Grass | `#9ad372`, `#93cd6b` |
| Leaves | `#4fb357`, `#3f9b45` |
| Path | `#eadcbd` |
| Work pads (yellow) | `#facc15` with `#b45309` edge |
| Cash (green) | `#4ade80`, `#1f9d63` |
| Orange (mall, food) | `#f29200` |
| Road | `#4b4f58`, lane yellow `#f3d36b` |
| Outline (very soft, optional) | `#281c3c` at 35% |

## 3. Projection and delivery rules (important)

- **Isometric 2:1.** One floor tile is a diamond **64 px wide × 32 px tall** at in-game size. A footprint of W × D tiles has a diamond **(W + D) × 32 px wide**.
- Visible faces: the **left face** is the object's front along the X axis (faces down-left on screen); the **right face** is its side along the Y axis (faces down-right). Back faces are never seen.
- **Transparent PNG**, sRGB, no baked ground shadow (the game draws one).
- Deliver at **2× in-game size** (the game halves images for crisp phones). Sizes below are delivery sizes.
- **Anchor = the front-bottom corner** of the footprint (the lowest point of the diamond), horizontally centred on the footprint. Draw nothing below that point.
- Keep each file under 400 KB. Put files in `public/assets/arena/<folder>/` and add the key to `manifest.json`:

```json
{ "version": 1, "assets": {
  "building.cafe": "buildings/cafe.png",
  "prop.palm": "props/palm.png",
  "char.tobi": "characters/tobi.png"
} }
```

## 4. Characters (decided art direction)

**Proportions:** natural, about 6 heads tall, slim and friendly, like small figurines. Simple faces (two dot eyes, tiny mouth), no exaggerated features. Hands are simple. Shoes are dark.
**Bodies:** two neutral silhouettes: **A (straight)** and **B (curved)**. Ages 16–24 except named older NPCs.
**Skin tones** (must match, used by the character creator): `#f1c9a5`, `#d9a47a`, `#b97a4f`, `#965c38`, `#6f4126`, `#4a2a18`. Most of the cast should be middle to deep.
**Hairstyles:** low cut, afro, box braids, cornrows, locs, puff bun, gele/head wrap, hijab.
**Clothes:** tee and jeans, hoodie, kaftan, ankara shirt, work blazer, agbada, security uniform (navy, gold badge, cap), teacher's smart wear, "designer drip" (black and gold, deliberately flashy).

### 4a. Sprite sheet format

- One PNG per character: **256 × 448 px** = 4 columns × 4 rows of **64 × 112 px** frames. The character is about 100 px tall in the frame (50 px in game).
- Rows, top to bottom: facing **down-right, down-left, up-right, up-left** (the four isometric walking directions).
- Columns: 4-frame walk cycle. Column 1 doubles as the standing pose.
- Feet on the bottom edge, centred. Optional extra sheet `char.<id>.sit` (same layout, 1 row) for seated NPCs.

| Key | Who | Look |
|---|---|---|
| `char.tobi` | Tobi, final-year student, your guide | Medium-brown skin, low cut, green tee, jeans, backpack |
| `char.daniel` | Daniel, tired job seeker | Brown skin, cornrows, grey hoodie, slightly slumped |
| `char.zainab` | Zainab, student | Light-brown skin, teal hijab, yellow kaftan |
| `char.ada` | Ada, teacher | Medium skin, puff bun, cream blouse, brown skirt, purple lanyard |
| `char.kolade` | Kolade, head of security | Deep skin, navy uniform with cap and gold badge |
| `char.chioma` | Chioma, shopper | Light skin, box braids, red ankara top, shopping bag |
| `char.femi` | Femi, bank staff | Brown skin, locs, navy blazer |
| `char.bello` | Mrs Bello, admissions officer | Light-brown skin, purple gele, lilac dress |
| `char.babafemi` | Baba Femi, retired engineer | Deep skin, grey hair and beard, yellow kaftan, walking stick |
| `char.tunde` | Tunde, developer | Medium skin, afro, grey hoodie |
| `char.receptionist` | Mrs Okafor, school reception | Medium skin, purple gele, smart wear |
| `char.shopkeeper` | Uche, phone shop | Brown skin, low cut, green tee |
| `char.nkechi` | Mama Nkechi, supermarket manager | Deep skin, head wrap, ankara |
| `char.cook` | Iya Basira, food court | Deep skin, head wrap, kaftan, apron |
| `char.barista` | Musa, barista | Light-brown skin, low cut, hoodie, apron |
| `char.player` | Only if you want one fixed player look; normally the player is built from layers (4b) | |

### 4b. Player paper-doll layers (phase 2)

Same 256 × 448 grid so layers stack: `doll.body.a.png` and `doll.body.b.png` in **mid-grey `#9a9a9a`** (the game tints them to the chosen skin), `doll.face.png`, `doll.hair.<style>.png` in **light grey** for tinting (gele and hijab in full colour), and `doll.outfit.<id>.png` for each outfit id: `tee_purple, tee_green, hoodie, kaftan, ankara, blazer, agbada, designer, security, teacher`. Until a developer wires layered drawing in, the game draws the player in code.

### 4c. Carried items and cash

Small stackable items drawn as isometric blocks, **40 × 32 px** each: `item.paper` (stack of white sheets), `item.box` (cardboard box), `item.book` (blue folder), `item.plate` (plate of food), `item.cash` (green banknote bundle). Not wired yet; the game draws them in code.

## 5. Buildings (city exteriors)

The image is scaled to the footprint's diamond width and sits on its front-bottom corner. Keep the size ratio below. **Door position matters**: players walk into it.

| Key | Sign text | Footprint (W × D tiles) | Delivery size | Door | Style notes |
|---|---|---|---|---|---|
| `building.university` | COMPASS UNIVERSITY | 12 × 8 | 1280 × 1000 | middle of the left face | 3 storeys, cream walls, purple roof, gold diamond crest, columns, banners |
| `building.bank` | OAKLINE BANK | 7 × 7 | 896 × 820 | middle of the left face | 3 storeys, pale blue-white cladding, dark green roof band, ATM |
| `building.school` | LAGOONVIEW COLLEGE | 8 × 9 | 1088 × 760 | middle of the right face | 2 storeys, cream walls, terracotta roof, louvre windows, flag |
| `building.cafe` | BREW & BUKA | 8 × 7 | 960 × 620 | middle of the right face | 1 storey, brown roof, red-white striped awning, outdoor tables |
| `building.tech` | BYTEHIVE LABS | 7 × 7 | 896 × 780 | middle of the right face | 3 storeys, white and slate, big windows, hexagon logo |
| `building.mall` | EKO SHOPPING PLAZA | 9 × 8 | 1088 × 760 | middle of the left face | 2 storeys, orange roof, shop fronts, awnings |

Rooftops should show the Nigerian details players recognise: a black water tank, an AC unit, maybe a satellite dish.

## 6. Interior floor art (optional, phase 2)

Interiors are built from props on a coloured floor. If you want a richer look, deliver one **floor + back walls** image per interior (`interior.school`, `interior.mall`, `interior.cafe`, `interior.university`, `interior.bank`, `interior.tech`) matching these sizes: school 18 × 14 tiles, mall 18 × 14, cafe 14 × 12, university 20 × 14, bank and tech 16 × 12. Floors only, no furniture and no people. Not wired yet.

## 7. Props (anchor: front-bottom corner of the footprint)

| Key | Footprint | Delivery size | Notes |
|---|---|---|---|
| `prop.palm` | 1 × 1 | 128 × 200 | Coconut palm |
| `prop.tree` | 1 × 1 | 128 × 160 | Round leafy tree, three stacked low-poly cones are fine |
| `prop.bush` | 1 × 1 | 96 × 64 | Hedge with pink flowers |
| `prop.lamp` | 1 × 1 | 32 × 130 | Street lamp |
| `prop.bench` | 1.4 × 0.5 | 128 × 72 | Wooden bench |
| `prop.fountain` | 2 × 2 | 256 × 200 | Round fountain with a purple diamond on top |
| `prop.board` | 1 × 0.4 | 110 × 130 | Purple notice board, "NEWS" |
| `prop.jobboard` | 1.4 × 0.4 | 140 × 130 | Green job board, "JOBS" |
| `prop.kiosk` | 0.6 × 0.6 | 64 × 110 | Directory screen |
| `prop.busstop` | 1 × 2 | 192 × 140 | Yellow-roofed bus shelter |
| `prop.car` | 1.8 × 0.9 | 180 × 110 | Small saloon car, any colour |
| `prop.desk`, `prop.counter`, `prop.shelf`, `prop.rack`, `prop.table`, `prop.chair`, `prop.sofa`, `prop.cabinet`, `prop.blackboard`, `prop.plant`, `prop.screen` | as placed | 2 px per in-game px | Interior furniture in the same style |

## 8. Ground tiles (seamless, opaque, isometric diamonds)

`ground.grass` and `ground.plaza`: **128 × 64** diamonds that tile seamlessly.

## 9. Vehicles (later)

`vehicle.danfo` (yellow minibus with black stripes) and `vehicle.keke` (green-yellow tricycle), isometric, facing down-right. Not wired yet.

## 10. Prompt template

> Isometric 2D game asset for a casual mobile tycoon game, 2:1 isometric projection, clean chunky shapes, soft flat shading (light top, mid left face, darker right face), light from the top-left, bright daylight, transparent background, anchored at the front-bottom corner, Nigerian city setting. **[Subject and notes from the tables above.]** Exact size [W × H] px. No text except: "[sign text]". No ground shadow, no background, no watermark.

For characters add: *"small natural-proportion person, about 6 heads tall, not chibi, sprite sheet 4 columns × 4 rows, each frame 64 × 112 px, rows facing down-right, down-left, up-right, up-left, 4-frame walk cycle, feet on the bottom edge, identical character in every frame."*

## 11. Checklist before handing art back

- [ ] Transparent PNG, exact size, front-bottom-corner anchor
- [ ] Isometric 2:1, same light direction as everything else
- [ ] Sign text spelled exactly, no real brands or logos
- [ ] People are natural proportions, not chibi; skin tones match the six hex values
- [ ] Key added to `public/assets/arena/manifest.json`
- [ ] Checked in the game with `npm run dev`
