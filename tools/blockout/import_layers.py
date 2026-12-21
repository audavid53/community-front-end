#!/usr/bin/env python3
"""Import generated character layers into the game.

Usage:
  python3 tools/blockout/import_layers.py <character_id> <folder> [--keep-colour]

<folder> holds PNG sheets that follow the base template exactly (same grid, same feet anchor):
  walk_<layer>.png            the full grid: 5 rows (S, SE, E, NE, N) x 8 frames, 2304 x 2080 px
  walk_<layer>_<dir>.png      or one row per direction: 8 frames, 2304 x 416 px (dir = s, se, e, ne, n)
<layer> is one of: back, char, skin, legs, shoes, top, face, hair, hat, prop.
Use 'char' for a whole character in one piece.

Background: transparent, or solid magenta (#FF00FF), which is keyed out.
Layers keep their own colours (no tinting) unless --keep-colour is left off AND the layer is grey.

Writes public/assets/arena/people/<character_id>/<layer>.webp and adds the character to people.json.
In the game, give a person  look.sprite = '<character_id>'.
"""
import json, os, sys
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets', 'arena', 'people')
DIRS = ['s', 'se', 'e', 'ne', 'n']
LAYERS = ['back', 'char', 'skin', 'legs', 'shoes', 'top', 'face', 'hair', 'hat', 'prop']
ANIMS = ['walk', 'idle', 'work', 'talk', 'wave', 'carry', 'carryidle', 'sit', 'sitwork', 'tired', 'phone', 'cheer']


def key_magenta(im):
    im = im.convert('RGBA')
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            # magenta and its anti-aliased edge: strong red+blue, weak green
            if r > 150 and b > 150 and g < 110:
                px[x, y] = (0, 0, 0, 0)
            elif r > 120 and b > 120 and g < 140 and abs(r - b) < 60:
                # edge pixel: fade it and pull the magenta out
                k = max(0.0, min(1.0, (min(r, b) - g) / 140.0))
                px[x, y] = (int(g + (r - g) * (1 - k)), g, int(g + (b - g) * (1 - k)), int(a * (1 - k)))
    return im


def main():
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(1)
    cid, folder = sys.argv[1], sys.argv[2]
    manifest_path = os.path.join(OUT, 'people.json')
    man = json.load(open(manifest_path))
    cell = man['cell']
    found = {}
    for anim in ANIMS:
        for layer in LAYERS:
            full = os.path.join(folder, f'{anim}_{layer}.png')
            rows = {d: os.path.join(folder, f'{anim}_{layer}_{d}.png') for d in DIRS}
            if os.path.exists(full):
                found.setdefault(anim, {})[layer] = ('grid', full)
            elif any(os.path.exists(p) for p in rows.values()):
                found.setdefault(anim, {})[layer] = ('rows', rows)
    if not found:
        print('No sheets found. Expected names like walk_top.png or walk_top_se.png'); sys.exit(1)

    os.makedirs(os.path.join(OUT, cid), exist_ok=True)
    AW = 1024
    atl = {}      # layer -> [image, x, y, rowH, maxY]
    frames = {}
    def place(layer, w, h):
        A = atl.setdefault(layer, [Image.new('RGBA', (AW, 8192), (0, 0, 0, 0)), 0, 0, 0, 0])
        if A[1] + w > AW: A[1] = 0; A[2] += A[3] + 1; A[3] = 0
        pos = (A[1], A[2]); A[1] += w + 1; A[3] = max(A[3], h); A[4] = max(A[4], A[2] + h)
        return pos

    for anim, layers in found.items():
        nframes = None
        sheets = {}
        for layer, (kind, src) in layers.items():
            per_dir = {}
            if kind == 'grid':
                im = key_magenta(Image.open(src))
                ch = im.height // len(DIRS)
                for r, d in enumerate(DIRS):
                    per_dir[d] = im.crop((0, r * ch, im.width, (r + 1) * ch))
            else:
                for d, p in src.items():
                    if os.path.exists(p): per_dir[d] = key_magenta(Image.open(p))
            sheets[layer] = per_dir
        frames[anim] = {}
        for d in DIRS:
            frames[anim][d] = []
            strips = {l: s[d] for l, s in sheets.items() if d in s}
            if not strips: continue
            any_strip = next(iter(strips.values()))
            # each source cell is 2x the game cell (288 x 416)
            sw = cell['w'] * 2
            n = max(1, round(any_strip.width / sw))
            nframes = nframes or n
            for f in range(n):
                entry = {}
                for layer, strip in strips.items():
                    tile = strip.crop((f * sw, 0, (f + 1) * sw, strip.height)).resize((cell['w'], cell['h']), Image.LANCZOS)
                    bb = tile.getbbox()
                    if not bb: continue
                    part = tile.crop(bb)
                    ax, ay = place(layer, part.width, part.height)
                    atl[layer][0].paste(part, (ax, ay))
                    entry[layer] = [ax, ay, part.width, part.height, bb[0], bb[1]]
                frames[anim][d].append(entry)
        print(f'{anim}: {nframes} frames x {len(DIRS)} directions, layers {sorted(layers)}')

    for layer, A in atl.items():
        A[0].crop((0, 0, AW, A[4] + 1)).save(os.path.join(OUT, cid, layer + '.webp'), 'WEBP', quality=92, alpha_quality=95, method=4)
    man['combos'][cid] = {'spec': {'imported': True}, 'layers': sorted(atl), 'frames': frames, 'untinted': True}
    json.dump(man, open(manifest_path, 'w'))
    print(f'Wrote {OUT}/{cid}/ and updated people.json. Use look.sprite = "{cid}".')


if __name__ == '__main__':
    main()
