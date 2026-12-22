# Career Arena characters: brief for the image agent

This folder is everything you need to paint the characters for the MVP. You paint **over grey 3D
renders**: the pose, size and position of every frame are already fixed by the template. Your job
is only to turn the grey mannequin into a finished, painted character, frame by frame.

For the MVP every character is **fixed** (no mix-and-match clothes or layers). Each character is
one painted sheet per animation, named `<anim>_char.png`.

## Folder layout

```
art/characters/
  README.md                 this brief
  characters.json           the roster (same as the tables below, for scripts)
  templates/
    sheet.json              cell size, anchor, frames and fps for every animation
    turnaround_a.png        5 views of build a (straight), for designing a new character
    turnaround_b.png        5 views of build b (curved)
    <anim>/base_a.png       grey shaded mannequin, build a   <- paint over this
    <anim>/base_b.png       grey shaded mannequin, build b
    <anim>/parts_a.png      colour-coded body parts (where skin / top / legs / shoes are)
    <anim>/parts_b.png
    <anim>/guide_a.png      grid, frame labels and the red feet anchor, for checking
    <anim>/guide_b.png
  <character_id>/
    reference.png           the approved look (design this first for new characters)
    <anim>_char.png         finished sheets you deliver
```

## The sheet format (all animations)

- Rows, top to bottom: **S** (facing camera), **SE**, **E**, **NE**, **N** (back to camera). Never draw SW, W or NW: the game mirrors them.
- Columns: the frames of the animation, left to right. Every cell is **288 x 416 px**.
- Sheet size = frames x 288 by 5 x 416 (8 frames: **2304 x 2080**).
- **Feet anchor (144, 360)** in every cell (red cross on the guide). The point between the feet stays on it. Seated poses sit lower; keep them exactly where the template puts them.
- Background: **solid #FF00FF magenta**. No gradient, no ground shadow, no glow, no text. Don't use magenta or hot pink on the character.
- Deliver PNGs at the **full template size**. Don't crop, centre, resize or add margins.

## Style (match the four finished characters)

Look at `kene/`, `tobi/`, `amara/` and `zainab/` (`walk_char.png`, `idle_char.png`). Soft painted 3D
game art, warm daylight from the upper left, clean edges, no outline, stylised but not chibi (big-ish
head and hands, about 5 heads tall), Nigerian characters, modern everyday clothes.

## How to paint one animation

1. Open `templates/<anim>/base_<build>.png` (build from the roster) and `templates/<anim>/parts_<build>.png`.
2. Give the image model three images: the base sheet (or one row of it), the parts sheet, and the character's `reference.png` (or its finished `idle_char.png`).
3. Prompt:

   > Image 1 is a sheet of animation frames of a grey mannequin, 5 rows (directions) by N frames. Image 2 shows its body parts by colour (peach = skin, light blue = top, green = trousers or skirt, red = shoes, orange = held object). Image 3 is the approved character: [one-line description from the roster]. Paint the image 3 character over every frame of image 1. Keep each frame's pose, outline, size and position exactly; only change the surface. Same face, hair, clothes, colours and light in every frame. Solid #FF00FF background, no ground shadow, no text.

4. Work one row (direction) at a time if the model drifts; paste the rows back into one sheet.
5. Check against `templates/<anim>/guide_<build>.png` at 50% opacity: feet on the red crosses, no frame jumping in size, same face and clothes in every frame.
6. Save as `art/characters/<character_id>/<anim>_char.png` and commit.

For a **new** character, first restyle `templates/turnaround_<build>.png` into the character (keep the 5 figures' exact outlines and positions) and save it as `<character_id>/reference.png`. Then do `idle` and `walk`, then the rest.

## Animations

Frames and fps are in `templates/sheet.json`. Priority 1 is what the game needs to play properly; priority 2 makes it feel alive.

| Animation | Frames | What it shows | Where the game uses it | Priority |
| --- | --- | --- | --- | --- |
| `idle` | 8 | standing, breathing | anyone standing still | 1 |
| `walk` | 8 | walk cycle | anyone moving | 1 |
| `talk` | 8 | standing, talking with hand gestures | NPCs speaking, tutorial coach | 1 |
| `work` | 8 | reaching down to a counter or table and back up | player and staff during a job shift | 1 |
| `carry` | 8 | walking with a box held in both hands | stocking shelves (carry jobs) | 1 |
| `carryidle` | 8 | standing, holding the box | paused while carrying | 1 |
| `sit` | 8 | seated, relaxed (no chair drawn; the game draws the chair) | cafe tables, benches, lounges | 1 |
| `sitwork` | 8 | seated, talking or working with hands | lessons, desks, cafe chats | 1 |
| `phone` | 8 | standing, on a phone call | paying at shops, top-ups | 2 |
| `tired` | 8 | standing, slumped and tired | energy almost empty | 2 |
| `wave` | 6 | waving hello | greetings, tutorial | 2 |
| `cheer` | 8 | celebrating, arms up | rank up, rewards | 2 |

The held object (box, phone) is drawn in the template in orange: paint it as a plain cardboard box or a dark smartphone.

**Important:** the earlier 6-frame `work` sheets are replaced by the new 8-frame `work` template. Repaint `work` for the four players.

## Characters

### Players (also walk around as NPCs)

| id | build | look | done | still needed |
| --- | --- | --- | --- | --- |
| `kene` | a | young man, dark brown skin, short low-cut hair, muted teal short-sleeve shirt, navy trousers, tan sneakers | walk, idle | talk, work (8f), carry, carryidle, sit, sitwork, then phone, tired, wave, cheer |
| `tobi` | a | young man, brown skin, short twisted curls, mustard-orange overshirt over a dark tee, charcoal trousers, black-and-white sneakers | walk, idle | same as kene |
| `amara` | b | young woman, brown skin, braids in a bun, coral cropped jacket over a cream top, plum trousers, white sneakers | walk, idle | same as kene |
| `zainab` | b | young woman, warm brown skin, lilac hijab, plum long-sleeve top, grey-blue trousers, lilac sneakers | walk, idle | same as kene |

### Staff NPCs (new; until they exist the game uses one of the players in their place)

Each needs `reference.png`, then `idle`, `walk`, `talk`. Staff marked *work* also need `work`.

| id | build | who | look |
| --- | --- | --- | --- |
| `bello` | b | Mrs Bello, admissions officer, Compass University | woman in her 50s, dark brown skin, tall wine-red gele, matching wrapper-style long dress, small glasses |
| `okafor` | b | Mrs Okafor, reception at Lagoonview College | woman in her 40s, medium brown skin, short relaxed hair, cardigan over a blouse, knee-length skirt, lanyard |
| `kolade` | a | Kolade, head of security (*work*) | broad man, very dark skin, navy security uniform with shoulder badge, navy cap, black boots |
| `uche` | a | Uche, phone shop owner (*work*) | young man, brown skin, short fade, red branded polo shirt, jeans, sneakers |
| `nkechi` | b | Mama Nkechi, supermarket manager (*work*) | woman in her 40s, dark skin, ankara head wrap, ankara top, dark skirt, name badge |
| `basira` | b | Iya Basira, food court cook (*work*) | older woman, dark skin, head tie, white apron over a patterned dress, sleeves rolled |
| `musa` | a | Musa, barista (*work*) | young man, light brown skin, short hair, brown apron over a cream tee, dark trousers |
| `ngozi` | b | Ngozi, Oakline Bank reception | young woman, brown skin, neat bun, dark green blazer, white blouse, black trousers |
| `bisi` | b | Bisi, Bytehive Labs reception | young woman, brown skin, short natural afro, grey hoodie, black jeans, white sneakers |

Order of work that gets the most out of each delivery:
1. `work`, `talk`, `sit` for the four players.
2. `carry`, `carryidle`, `sitwork` for the four players.
3. Staff NPCs: `reference.png`, `idle`, `walk`, `talk` (+ `work`).
4. `phone`, `tired`, `wave`, `cheer` for the four players.

## Importing (for the developer)

```
python3 tools/blockout/import_all.py            # every character folder
python3 tools/blockout/import_all.py kene tobi  # just these
```

This keys out the magenta, fixes sheets that arrive scaled, packs them into
`public/assets/arena/people/<id>/` and updates `people.json`. A missing animation falls back to
`idle` (and `idle` to the standing walk frame), so partial deliveries are safe to import.

The grey templates are rendered by `node tools/blockout/base-sheets.mjs <outDir> <anim...>` from the
3D blockout (motion: Quaternius Universal Animation Library, CC0).
