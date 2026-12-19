# Career Arena: 2D asset brief (for the GPT image agent)

This brief tells an image-generation agent exactly what to draw so the art drops straight into the game.
The game already runs with built-in placeholder art drawn in code, so assets can arrive in any order. Each file you deliver replaces one placeholder as soon as its key is added to `public/assets/arena/manifest.json`.

## 1. The look in one paragraph

A warm, friendly **2D open world set in a Lagos-like Nigerian city**, seen from a **three-quarter top-down view** (camera tilted about 35°, so we see building fronts and the tops of roofs at the same time, like a cosy life-sim). **Chibi characters** with big heads. Clean shapes, **flat colour with one soft shade**, a **soft dark-purple outline** (`#2a1838` at about 70% opacity, 2 px at delivery size), and gentle light from the top-left. No photo textures, no gradients beyond one soft shade, no 3D renders, no isometric diamond grid. It should feel optimistic and aspirational, not cartoonish-silly: young Nigerians should see their own streets, clothes and hairstyles, just tidier and brighter.

Reference words for prompts: *"cosy 2D top-down life-sim, three-quarter view, chibi, flat colours, soft outline, Nigerian city, bright daylight"*.
Avoid naming or copying any existing game, studio or brand. All company names are fictional (see below).

## 2. Palette

| Role | Hex |
|---|---|
| Brand purple (Compass University, UI accents) | `#6225e6` (dark `#3d1499`, light `#efe8ff`) |
| Cream (plaza paving, walls) | `#fff8ec`, `#f1e4c6` |
| Grass | `#94cf6c`, `#9ad372`, shade `#7fbf5b` |
| Leaves | `#4fb357`, `#3f9b45` |
| Path / sand | `#eadcbd` |
| Gold (coins, highlights) | `#f2c94c` |
| Orange (shopping plaza, alerts) | `#f29200` |
| Green (success, energy) | `#1f9d63` |
| Road | `#4b4f58`, lane yellow `#f3d36b` |
| Outline | `#2a1838` at 70% |

## 3. Delivery rules (important)

- **PNG with transparent background**, sRGB, no drop shadows baked in (the game draws ground shadows), except where noted.
- Draw at **2× the in-game size** (the game halves images for crisp display on phones). Sizes below are the delivery sizes.
- **Anchor = bottom centre** of the image for everything that stands on the ground (characters, props, buildings): the bottom edge of the drawing is where it touches the ground.
- Keep each file under 400 KB. Put files in `public/assets/arena/<folder>/`, then add the key to `manifest.json`, for example:

```json
{ "version": 1, "assets": {
  "building.cafe": "buildings/cafe.png",
  "prop.palm": "props/palm.png",
  "char.tobi": "characters/tobi.png"
} }
```

## 4. Characters (decided art direction)

**Proportions:** chibi, about 2.2 heads tall. Head is about 45% of total height. Big, friendly eyes (simple dark ovals with one white highlight), small smile, light blush on cheeks. Hands are simple mitten shapes. Feet are small rounded shoes.
**Bodies:** two neutral silhouettes: **A (straight)** and **B (curved: slightly wider hips, narrower waist)**. Don't sexualise; everyone is about 16–24 years old except named older NPCs.
**Skin tones** (must match exactly, these are used in the character creator): `#f1c9a5`, `#d9a47a`, `#b97a4f`, `#965c38`, `#6f4126`, `#4a2a18`. Most of the cast should be in the middle-to-deep range.
**Hairstyles:** low cut, afro, box braids, cornrows, locs, puff bun, gele/head wrap, hijab.
**Clothes:** tee and jeans, hoodie, simple kaftan, ankara shirt, work blazer, agbada, security uniform (navy with gold badge and cap), teacher's smart wear, "designer drip" (black with gold, deliberately flashy).

### 4a. Sprite sheet format (NPCs and any full character)

- One PNG per character: **256 × 384 px** = 4 columns × 4 rows of **64 × 96 px** frames.
- Rows, top to bottom: **walking down (towards camera), walking left, walking right, walking up (away)**.
- Columns: 4-frame walk cycle (contact, pass, contact, pass). Frame 1 of each row doubles as the standing pose.
- Feet touch the bottom edge of each frame, centred horizontally. Leave about 6 px headroom at the top.
- Key: `char.<id>`, file `characters/<id>.png`.

| Key | Who | Look |
|---|---|---|
| `char.tobi` | Tobi, final-year student, your guide | Medium-brown skin, low cut, green tee, jeans, backpack, confident grin |
| `char.daniel` | Daniel, tired job seeker | Brown skin, cornrows, grey hoodie, slightly slumped |
| `char.zainab` | Zainab, student, cafe regular | Light-brown skin, hijab, yellow kaftan, holds a cup |
| `char.ada` | Ada, teacher at Lagoonview College | Medium skin, puff bun (dark brown), cream blouse, brown skirt, purple lanyard, folder |
| `char.kolade` | Kolade, head of security | Deep skin, low cut, navy security uniform, cap, gold badge, radio |
| `char.chioma` | Chioma, shopper | Light skin, box braids, red ankara top, shopping bag |
| `char.femi` | Femi, bank staff | Brown skin, locs tied back, navy blazer, white shirt, ID card |
| `char.bello` | Mrs Bello, admissions officer | Light-brown skin, purple gele, lilac agbada-style dress, clipboard |
| `char.babafemi` | Baba Femi, retired engineer | Deep skin, grey short afro, grey beard, yellow kaftan, walking stick |
| `char.tunde` | Tunde, Bytehive developer | Medium skin, afro, grey hoodie, laptop under arm |

### 4b. Player character (paper-doll layers, phase 2)

The player builds their look in the creator, so the player is assembled from layers instead of one sheet. Every layer uses the **same 256 × 384 grid** as above so they stack perfectly. Deliver:

- `doll.body.a.png`, `doll.body.b.png`: body and head in **pure mid-grey `#9a9a9a`** (the game tints it to the chosen skin tone), with eyes and mouth in a separate `doll.face.png` layer.
- `doll.hair.<style>.png` for each of `lowcut, afro, braids, cornrows, locs, bun, gele, hijab`, drawn in **light grey `#d0d0d0` with darker grey shading** so the game can tint it to the chosen hair colour. Gele and hijab should be drawn in full colour instead (purple/teal patterns), since they aren't tinted.
- `doll.outfit.<id>.png` for each of `tee_purple, tee_green, hoodie, kaftan, ankara, blazer, agbada, designer, security, teacher`, in full colour, for both bodies if the fit differs (`doll.outfit.<id>.b.png`).

Until the developer wires layered drawing in, the game keeps drawing the player in code. Phase 1 needs only the NPC sheets.

### 4c. Portraits

For dialogue boxes: `portrait.<id>.png`, **256 × 256**, head and shoulders, three-quarter facing right, same style, transparent background. One per NPC above.

## 5. Buildings

Draw each building as a **front-facing three-quarter view**: the front wall (with door, windows and sign) fills the lower part, and the roof is visible above it. The image is scaled to the building's width in the world and sits on its bottom edge, so keep the **exact aspect ratio** below. Sign text must be spelled exactly as given. The door must be at the horizontal position given (as a % of width from the left) so players walk into it.

| Key | Name / sign text | Delivery size | Door at | Style notes |
|---|---|---|---|---|
| `building.university` | COMPASS UNIVERSITY | 1040 × 540 | 50% | Grand but friendly campus hall. Cream walls, purple roof, two white columns, gold compass-diamond crest over the entrance, wide glass doors, banners. |
| `building.school` | LAGOONVIEW COLLEGE | 800 × 460 | 50% | Nigerian secondary school: cream walls, terracotta roof, louvre windows, painted crest, flag pole, gate. |
| `building.bank` | OAKLINE BANK | 600 × 420 | 50% | Modern bank branch: pale blue-white cladding, dark green roof band, glass doors, ATM on the side. |
| `building.tech` | BYTEHIVE LABS | 640 × 400 | 50% | Small tech office: white and slate, big windows, hexagon logo, bike rack, plants. |
| `building.mall` | EKO SHOPPING PLAZA | 860 × 480 | 50% | Two-storey mall: orange roof, cream walls, striped awnings, shop fronts (phones, fashion, food court). |
| `building.cafe` | BREW & BUKA | 640 × 400 | 50% | Warm cafe-buka: brown roof, striped awning, outdoor tables, menu chalkboard, hanging plants. |

## 6. Props (bottom-centre anchor, transparent)

| Key | Delivery size | Notes |
|---|---|---|
| `prop.palm` | 120 × 200 | Coconut palm, slight lean |
| `prop.tree` | 120 × 160 | Round leafy shade tree (like a neem or almond tree) |
| `prop.bush` | 64 × 48 | Hedge bush with a few pink flowers |
| `prop.flowers` | 80 × 32 | Small flower bed |
| `prop.lamp` | 32 × 130 | Street lamp |
| `prop.bench` | 90 × 48 | Wooden park bench |
| `prop.fountain` | 240 × 160 | Round fountain with purple compass-diamond on top |
| `prop.board` | 110 × 120 | Purple notice board, "NEWS" |
| `prop.jobboard` | 130 × 120 | Green job board, "JOBS", pinned papers |
| `prop.kiosk` | 64 × 100 | Directory screen kiosk |
| `prop.chess` | 80 × 60 | Small outdoor game table with a chess/draughts board |
| `prop.pond` | 380 × 170 | Park pond with lily pads (drawn flat, no anchor shadow) |
| `prop.busstop` | 120 × 110 | Yellow-roofed bus shelter |
| `prop.umbrella` | 100 × 110 | Red-and-white cafe umbrella over a table |
| `prop.bin` | 30 × 44 | Green bin |

## 7. Ground tiles (seamless, opaque)

| Key | Size | Notes |
|---|---|---|
| `ground.grass` | 64 × 64 | Seamless grass with a few tufts. Must tile with no visible seams. |
| `ground.plaza` | 64 × 64 | Seamless cream paving stones. |

## 8. Vehicles (later)

`vehicle.danfo` (yellow minibus with black stripes, top-down three-quarter, 64 × 140) and `vehicle.keke` (green-and-yellow tricycle, 48 × 76), both facing down. Not wired yet; deliver whenever.

## 9. UI icons (optional)

128 × 128, same outline style: `icon.energy` (lightning), `icon.coin` (gold coin with a small "i" mark), `icon.phone`, `icon.flame` (streak), `icon.mission` (target), `icon.map`, `icon.lock`, `icon.trybe` (three heads). Not wired yet.

## 10. Prompt template

> 2D game asset, cosy top-down life-sim, three-quarter view, chibi style, flat colours with one soft shade, soft dark purple outline, bright daylight from the top-left, transparent background, bottom-centre anchored, Nigerian city setting. **[Subject from the tables above, with its notes.]** Exact size [W × H] px. No text except: "[sign text]". No drop shadow, no background, no watermark.

For sprite sheets add: *"sprite sheet, 4 columns by 4 rows, each frame 64 × 96 px, rows: walk down, walk left, walk right, walk up; 4-frame walk cycle; character centred with feet on the bottom edge of each frame; identical character in every frame."*

## 11. Checklist before handing art back

- [ ] Transparent PNG, exact size, bottom-centre anchor
- [ ] Sign text spelled exactly, no real brand names or logos
- [ ] Skin tones match the six hex values
- [ ] Outline colour and weight consistent across all files
- [ ] Key added to `public/assets/arena/manifest.json`
- [ ] Ran `npm run dev` and checked it in the world
