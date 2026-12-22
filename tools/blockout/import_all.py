#!/usr/bin/env python3
"""Import every painted character in art/characters/ into the game.

Usage:  python3 tools/blockout/import_all.py [character_id ...]

Each folder art/characters/<id>/ (except templates/) that holds <anim>_char.png sheets is imported
as character <id> (see art/characters/README.md). Sheets that arrive scaled (for example a chat
app shrank them) are scaled back to the template size first: 416 px per row, 288 px per frame.
"""
import os, subprocess, sys, tempfile, shutil
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ART = os.path.join(ROOT, 'art', 'characters')
CELL_W, CELL_H, ROWS = 288, 416, 5


def fit(src, dst):
    im = Image.open(src)
    w, h = im.size
    if h != CELL_H * ROWS:
        k = (CELL_H * ROWS) / h
        frames = max(1, round(w * k / CELL_W))
        im = im.convert('RGBA').resize((frames * CELL_W, CELL_H * ROWS), Image.LANCZOS)
        print(f'  {os.path.basename(src)}: {w}x{h} scaled to {im.size[0]}x{im.size[1]} ({frames} frames)')
    im.save(dst)


def main():
    only = set(sys.argv[1:])
    ids = sorted(d for d in os.listdir(ART) if os.path.isdir(os.path.join(ART, d)) and d != 'templates' and not d.startswith('_'))
    for cid in ids:
        if only and cid not in only:
            continue
        folder = os.path.join(ART, cid)
        sheets = [f for f in os.listdir(folder) if f.endswith('_char.png')]
        if not sheets:
            print(f'{cid}: no sheets yet, skipped')
            continue
        print(f'{cid}: {", ".join(sorted(sheets))}')
        with tempfile.TemporaryDirectory() as tmp:
            for f in sheets:
                fit(os.path.join(folder, f), os.path.join(tmp, f))
            subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'import_layers.py'), cid, tmp], check=True)


if __name__ == '__main__':
    main()
