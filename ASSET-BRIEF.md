# Career Arena: asset plan for the GPT image agent (v3)

This is the working brief for generating the Arena's art with ChatGPT Images (GPT Image). It builds on the art already in the repo on the `handoff/vercel-v4-source` branch (`reference/vercel-v4/`) so that new and old assets match.

The game runs today with art drawn in code. Every asset you deliver replaces one placeholder once its key is in `public/assets/arena/manifest.json`, so assets can arrive in any order.

---

## 0. What already exists, and what we keep

| Existing asset (handoff branch) | What it is | Keep? |
|---|---|---|
| `public/assets/generated/characters/{tobi,amara,amara-v2,chioma,emeka}.webp + .json` | 6 × 5 atlases, 200 × 300 cells, feet at (100, 292), 5 directions (S, SE, E, NE, N) with W-side mirrored, idle 2 frames + walk 4 frames | **Yes. This is the character format going forward.** Tobi, Amara, Chioma and Emeka are reused as NPCs. |
| `public/assets/generated/maps/sprites/*.webp` (96 props) | Soft 3D-rendered isometric furniture and nature (desks, chairs, sofas, shelves, kitchen, plants, palms, boards, booths, fountain) with anchors in `maps/arena.json` | **Yes**, for interiors and the plaza. They set the material look. |
| `handoff/community-v3/assets/hub-concept.webp` | Cut-away office render (oak, glass, cream terrazzo, plants) | **Yes, as the interior style reference.** |
| `handoff/community-v3/assets/*.webp` action strips (Amara: idle, walk, sit, work, wave, phone, carry…) | SE-only keyframe drafts, 4 frames, 200 × 300 | Reference only. Walk repeats poses; redo with the method below. |
| `maps/arena/*`, `maps/training/*` baked floors | Old campus layout (wood rooms around a plaza) | No. The new world layout is different; floors are drawn in code. |
| `scripts/art/postprocess.ts`, `slice.ts`, `characters.ts` | Chroma-key, split strips, align feet, pack the atlas, write JSON | **Yes.** We port these as `npm run art:pack` so raw ChatGPT images become game atlases. |

**Style decision:** the new art matches the existing assets: *soft 3D-rendered isometric look, natural proportions (head about 1/7 of height), warm daylight, rich but clean materials*. It is not chibi, not flat vector, not pixel art. The open world adds the brighter, tidier "diorama" feel of the reference video: clear walkable floors, readable activity areas, chunky silhouettes that read at small size.

---

## 1. Fixed rules for every image

1. **Camera:** isometric, orthographic, looking down about 30 to 35°, rotated 45°. One floor tile is a 2:1 diamond (in game 64 × 32 px). Light from the top-left, soft shadows, no harsh rim light.
2. **Background:** one flat **pure magenta `#FF00FF`** everywhere, no gradient, no floor, no ground shadow. Never use magenta or pink on the subject. (Transparent output from the image model is not reliable enough for sprites; the pack script keys out magenta.)
3. **No text** unless the brief gives exact sign text. No real brands or logos. Company names are fictional.
4. **One subject per image** except the character strips described below.
5. **Same reference image attached every time** for a given character or building (see the workflow). Never regenerate a character from text alone after its reference is approved.
6. Save raw outputs as PNG at the largest size the tool gives. Do not crop or resize by hand; the script does it.

**Style line to start every prompt:**
> High-quality 3D-rendered asset for a cosy isometric life-sim game set in Lagos, Nigeria. Stylised but grounded, natural proportions, NOT chibi, NOT flat vector, NOT pixel art, NOT a photo. Orthographic isometric camera looking down about 30 degrees, light from the top-left, soft global illumination, clean readable shapes. Background: solid flat pure magenta (#FF00FF), no floor, no shadow, no text, no frame.

---

## 2. Characters

### 2a. Format (same as the existing atlases)

- Atlas: **6 columns × 5 rows of 200 × 300 px cells** (1200 × 1500). Feet centred at **(100, 292)**. Figure about 250 px tall.
- Rows: **S, SE, E, NE, N**. The game mirrors SE→SW, E→W, NE→NW. Asymmetric details (bag strap, phone hand, side parting) must be noted in the JSON so a reviewer checks the mirror.
- Columns: **idle 0–1, walk 2–5** (walk = contact, passing, contact, passing with opposite legs).
- Extra actions (phase 2) are separate strips in the same cell size, SE and NE only: `carry` (walking with a stack held at chest), `work` (standing interact at a counter), `sit` (seated idle), `celebrate`, `phone`.
- Output: `public/assets/arena/characters/<id>.webp` + `<id>.json` (the script writes the JSON).

### 2b. Workflow per character (the part that keeps them consistent)

1. **Write the spec** (one paragraph: age, skin, hair, build, outfit, one accessory). Use the cast table below.
2. **Reference sheet:** one wide image (21:9 or 3:2), the same person five times in a row, standing relaxed, same size, left to right S, SE, E, NE, N. *Uzezi approves this before anything else.*
3. **Direction strips:** for each of S, SE, E, NE, N make one image with the approved reference **attached**: "the same character from the attached sheet, six poses in one row, evenly spaced with gaps, all facing [direction]: 1–2 relaxed idle (slight breathing change), 3 right foot forward contact, 4 passing pose (legs together, body slightly higher), 5 left foot forward contact, 6 passing pose."
4. Put the raw images in `art-src/characters/<id>/` as `ref.png`, `S.png`, `SE.png`, `E.png`, `NE.png`, `N.png`, then run `npm run art:pack -- <id>`. The script keys the magenta, finds the six figures, scales them to the same height, puts the feet on (100, 292) and packs the atlas.
5. **Check at game size** (the preview page shows it about 50 px tall): same face and outfit in every frame, feet planted, legs alternate, nothing pink left on edges. Redo only the failing direction.

### 2c. Cast (NPCs in the current build)

| id | Who | Look |
|---|---|---|
| `tobi` | Your guide, final-year student | **Reuse existing atlas** |
| `chioma` | Shopper / mall regular | **Reuse existing atlas** |
| `amara` | Student in the cafe | **Reuse `amara-v2`** |
| `emeka` | Job seeker at the plaza (replaces Daniel) | **Reuse existing atlas** |
| `zainab` | Student | Light-brown skin, teal hijab, yellow kaftan, tote bag |
| `ada` | Teacher at Lagoonview College | Medium skin, puff bun, cream blouse, brown skirt, purple lanyard |
| `kolade` | Head of security | Deep skin, low cut, navy security uniform with cap and gold badge |
| `femi` | Oakline Bank staff | Brown skin, short locs, navy blazer, white shirt |
| `bello` | Mrs Bello, admissions officer | Light-brown skin, purple gele, lilac iro and buba |
| `babafemi` | Retired engineer in the park | Deep skin, grey hair and beard, yellow kaftan, walking stick |
| `tunde` | Developer at ByteHive | Medium skin, afro, grey hoodie, laptop sleeve |
| `receptionist` | Mrs Okafor, school reception | Medium skin, gele, smart office wear |
| `shopkeeper` | Uche, phone shop | Brown skin, low cut, green polo with name tag |
| `nkechi` | Mama Nkechi, supermarket | Deep skin, head wrap, ankara wrapper and blouse |
| `cook` | Iya Basira, food court | Deep skin, head wrap, kaftan, apron |
| `barista` | Musa, cafe | Light-brown skin, cap (hula), white kaftan, apron |
| `crowd_1`…`crowd_8` | Walkers, students, queue customers | Varied ages 16–40, everyday Lagos clothes; idle + walk only |

### 2d. The player

Image models cannot keep a layered paper-doll consistent, so the player is chosen from **pre-made avatars** instead of mixed body parts:

- **Phase 1:** 12 starter avatars (6 skin tones `#f1c9a5 #d9a47a #b97a4f #965c38 #6f4126 #4a2a18` × 2 builds, each with a different hairstyle: low cut, afro, braids, cornrows, locs, puff, gele, hijab), all in the starter outfit (plain tee, jeans, sneakers). Ids `player_01`…`player_12`.
- **Job uniforms:** for each starter avatar, a `security`, `teacher` and `sales` version (made by attaching the avatar's reference and asking for the same person in the uniform). Ids `player_01.security` etc.
- **Shop outfits (phase 2):** ankara, blazer, agbada, designer, same method. Until a version exists, the game shows the code-drawn player in that outfit.

The character creator then becomes "pick your avatar" plus a name. Real-world growth (Uzezi's brief) later shows as outfit and accessory versions.

---

## 3. City buildings (exteriors)

One image per building, the whole building on magenta, seen from the same isometric angle, **door on the side given below** (players walk into it). Include the roof details people recognise: black water tank, AC units, a satellite dish. Light, warm materials that match the props.

| Key | Sign text (exact) | Footprint (tiles W × D) | Door | Look |
|---|---|---|---|---|
| `building.university` | COMPASS UNIVERSITY | 12 × 8 | left face, middle | 3 storeys, cream walls, purple roof trim, columns, gold diamond crest, banners |
| `building.bank` | OAKLINE BANK | 7 × 7 | left face, middle | 3 storeys, pale blue-white cladding, dark green band, ATM by the door |
| `building.school` | LAGOONVIEW COLLEGE | 8 × 9 | right face, middle | 2 storeys, cream walls, terracotta roof, louvre windows, flagpole, gate |
| `building.cafe` | BREW & BUKA | 8 × 7 | right face, middle | 1 storey, warm brown roof, red-and-white awning, two outdoor tables |
| `building.tech` | BYTEHIVE LABS | 7 × 7 | right face, middle | 3 storeys, white and slate, tall glass windows, hexagon logo |
| `building.mall` | EKO SHOPPING PLAZA | 9 × 8 | left face, middle | 2 storeys, orange accents, shop windows, awnings |

"Left face" is the side facing down-left on screen; "right face" faces down-right. Attach a screenshot of the building from the live game as the layout reference so proportions and door position match.

## 4. Interiors (the mini worlds)

Style reference: `hub-concept.webp` (cut-away room: back two walls shown, front walls removed, furniture inside). For each interior make **one empty room shell** (floor, two back walls, windows, wall decoration, no loose furniture, no people), then reuse prop sprites inside. The game places furniture and the walk-on pads itself.

| Key | Size (tiles) | Floor and walls |
|---|---|---|
| `interior.school` | 18 × 14 | Cream terrazzo reception, blue-grey classroom tiles, painted block walls, notice boards |
| `interior.mall` | 18 × 14 | Polished light tiles, orange accent strips, shop-front back walls |
| `interior.cafe` | 14 × 12 | Warm wood floor, green tiles behind the counter, plants and framed prints |
| `interior.university` | 20 × 14 | Four coloured wing floors (purple, green, blue, orange) around a pale main hall |
| `interior.bank` | 16 × 12 | Grey stone floor, green carpet zones, glass partitions |
| `interior.tech` | 16 × 12 | Light oak and concrete, slatted wood wall, glass meeting room |

Ask for the full room at its true diamond shape (width = (W + D) × 32 px × 2 at delivery). The game draws the activity pads on top.

## 5. Props

**Reuse from `maps/sprites/` first** (desks, chairs, sofas, coffee tables, bookcases, kitchen, plants, palms, trees, bushes, fountain, boards). New props needed, same style and magenta background:

| Key | Footprint | Notes |
|---|---|---|
| `prop.school_gate` | 3 × 1 | Painted steel gate with a guard post |
| `prop.blackboard` | 2 × 0.3 | Green chalkboard on a frame |
| `prop.student_desk` | 1 × 1 | Wooden school desk with bench |
| `prop.filing_cabinet` | 1 × 0.6 | Grey steel |
| `prop.shop_shelf` | 2 × 0.6 | Supermarket shelf with goods |
| `prop.till` | 1.5 × 0.8 | Checkout counter with till |
| `prop.phone_display` | 1.5 × 0.8 | Glass case with phones |
| `prop.clothes_rack` | 1.5 × 0.5 | Rack of ankara and shirts |
| `prop.food_stall` | 2 × 1 | Buka stall with pots and a menu board |
| `prop.cafe_counter` | 3 × 1 | Espresso machine, cups, pastry case |
| `prop.reception_desk` | 3 × 1 | Wood front, computer |
| `prop.busstop` | 2 × 1 | Yellow-roofed shelter, "BUS STOP" |
| `prop.danfo` | 2 × 1 | Yellow minibus with black stripes |
| `prop.keke` | 1 × 0.7 | Yellow-green tricycle |
| `prop.jobboard` | 1.5 × 0.4 | Green board, "JOBS" |
| `prop.newsboard` | 1 × 0.4 | Purple board, "NEWS" |
| `prop.street_lamp`, `prop.bench`, `prop.bin` | 1 × 1 | Street furniture |

Delivery: the prop alone, front-bottom corner of its footprint lowest, generous margin. The pack script trims it and writes its anchor.

## 6. Carried items and pickups

Small isometric items for the work loop, each on magenta, about 64 px in game: `item.paper` (sheet stack), `item.box` (cardboard box), `item.book` (blue folder), `item.plate` (jollof plate), `item.cash` (green naira bundle), `item.coin` (gold coin). Make all six in **one image, in a row**, with the same light; the script splits them.

## 7. What stays drawn in code

Walk-on pads, progress rings, the floor grid and paths, roads, water, UI, the map and icons. These need to stay sharp and change colour with state, so they are not images.

---

## 8. Order of work

1. **Wire existing art** (developer, no new images): load Tobi, Amara, Chioma and Emeka atlases and the reusable props. Port `art:pack`.
2. **Player avatars `player_01`…`player_04`** first, to test the whole workflow end to end, then the other 8.
3. **School:** `building.school`, `interior.school`, school props, Ada, Kolade, receptionist, security and teacher uniforms. This is the tutorial path.
4. **Mall + cafe** with their NPCs and props.
5. **University, bank, tech** buildings and interiors.
6. Crowd walkers, vehicles, extra actions (carry, work, sit).

## 9. Approval checklist (per asset)

- [ ] Same camera angle and light as the existing props (put it next to `f_desk` and `n_tree_palmTall` to compare)
- [ ] Magenta background only, no pink on the subject, no shadow
- [ ] Natural proportions, not chibi; skin matches the cast description
- [ ] Characters: same face and outfit in all 30 frames; legs alternate; feet planted on the guide
- [ ] Buildings: door on the stated face; sign text spelled exactly
- [ ] Looks right at real game size, not only zoomed in
- [ ] Raw files committed under `art-src/`, packed files under `public/assets/arena/`, key added to `manifest.json`
