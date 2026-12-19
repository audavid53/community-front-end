"""Perspective-fit the generated room shells and buildings to the game's 2:1 isometric grid.

The image model draws rooms and buildings at roughly isometric angles, but the floor
diamonds and wall lines never match the game exactly. This script warps each plane
separately (floor, left wall, right wall for rooms; left face, right face for buildings)
so that the image's corners land exactly on the game's tile corners. Vertical lines stay
vertical. Output goes to public/assets/arena/fit/ with anchors in public/assets/arena/fit.json.

Usage: python3 scripts/art/fit.py      (re-run after replacing an image; corners are below)
Corners are in source-image pixels, measured on the images in public/assets/arena/.
"""
import json, os
import numpy as np
import cv2  # pip install opencv-python-headless (only for lifting rooftop objects)
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'arena')
OUT = 2.0  # output pixels per game pixel (drawn at half size)
SQUASH = 0.7  # buildings: walls are drawn at 70% of their natural height, like a tycoon-game diorama

# Rooms: B = back corner where the two walls meet the floor, L/R = left/right floor corners, F = front floor corner.
ROOMS = {  # scene: (w, h, B, L, F, R)
    'cafe':       (14, 12, (630, 325), (2, 682), (628, 1062), (1260, 682)),
    'school':     (18, 14, (738, 340), (2, 647), (738, 990), (1468, 647)),
    'mall':       (18, 14, (745, 266), (2, 622), (728, 1040), (1488, 603)),
    'bank':       (16, 12, (695, 250), (3, 612), (700, 1006), (1381, 603)),
    'tech':       (16, 12, (700, 334), (3, 680), (700, 1058), (1402, 680)),
    'university': (20, 14, (728, 252), (15, 600), (728, 1000), (1442, 600)),
}
# Buildings: L/F/R = left, front and right corners where the walls meet the ground; Lt/Ft/Rt = the same corners at
# the roof edge; Bt = the far roof corner. w runs along the left face, d along the right face.
BUILDINGS = {  # scene: (w, d, L, F, R, Lt, Ft, Rt, Bt)
    'university': (12, 8, (20, 712), (700, 798), (1272, 690), (2, 168), (705, 262), (1285, 148), (320, 45)),
    'bank':       (7, 7, (5, 757), (455, 845), (895, 700), (5, 125), (458, 215), (896, 132), (479, 53)),
    'school':     (4, 11.5, (40, 700), (332, 812), (1500, 598), (2, 300), (330, 425), (1530, 195), (1205, 60)),
    'cafe':       (8, 7, (9, 600), (592, 814), (1397, 610), (9, 205), (592, 405), (1397, 250), (814, 45)),
    'tech':       (5, 8, (6, 763), (362, 828), (977, 725), (3, 110), (362, 181), (977, 149), (543, 32)),
    'mall':       (9, 8, (9, 694), (847, 829), (1360, 658), (9, 180), (847, 297), (1360, 171), (472, 50)),
}

# Things standing on roofs (water tanks, AC units). The roof warp would stretch them, so they are lifted out,
# the roof is filled in behind them, and they are put back upright at their original proportions.
# (x0, y0, x1, y1) box in source pixels; the object stands on the bottom-centre of its box.
ROOF_OBJECTS = {
    'university': [(830, 0, 1165, 200)],
    'bank':       [(486, 0, 627, 142), (146, 66, 264, 134)],
    'tech':       [(172, 0, 436, 146), (438, 50, 568, 106)],
    'mall':       [(872, 0, 1173, 210)],
    'cafe':       [(164, 0, 474, 232)],
    'school':     [(183, 78, 372, 217)],
}

def lift_objects(img, boxes, roof_quad):
    """Return (roof image with objects painted out, list of (rgba crop, base point))."""
    rgba = np.array(img); out = []
    mask_all = np.zeros(rgba.shape[:2], np.uint8)
    for x0, y0, x1, y1 in boxes:
        ring = np.concatenate([rgba[min(y1 + 4, rgba.shape[0] - 1), x0:x1, :3], rgba[y0:y1, max(x0 - 4, 0), :3], rgba[y0:y1, min(x1 + 4, rgba.shape[1] - 1), :3]])
        ref = np.median(ring, axis=0)
        box = rgba[y0:y1, x0:x1].astype(int)
        diff = np.abs(box[:, :, :3] - ref).sum(axis=2)
        m = ((diff > 60) & (box[:, :, 3] > 40)).astype(np.uint8) * 255
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
        m = cv2.dilate(m, np.ones((5, 5), np.uint8))
        mask_all[y0:y1, x0:x1] |= m
        crop = rgba[y0:y1, x0:x1].copy(); crop[:, :, 3] = np.minimum(crop[:, :, 3], m)
        out.append((Image.fromarray(crop), ((x0 + x1) / 2, y1 - 4)))
    # also treat see-through pixels near the objects as unknown, so their (keyed-out) colour can't bleed in
    near = cv2.dilate(mask_all, np.ones((61, 61), np.uint8))
    unknown = mask_all | ((rgba[:, :, 3] < 128) & (near > 0)).astype(np.uint8) * 255
    bgr = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2BGR)
    filled = cv2.inpaint(bgr, unknown, 9, cv2.INPAINT_TELEA)
    roof = np.dstack([cv2.cvtColor(filled, cv2.COLOR_BGR2RGB), rgba[:, :, 3]])
    inside = np.zeros(mask_all.shape, np.uint8); cv2.fillPoly(inside, [np.int32(roof_quad)], 255)
    roof[:, :, 3] = np.where(mask_all > 0, inside, roof[:, :, 3])   # behind an object: roof if inside the roof outline, else nothing
    return Image.fromarray(roof.astype(np.uint8)), out

def homography(src, dst):
    """Coefficients for PIL PERSPECTIVE: maps output (dst) points to input (src) points."""
    A, b = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    return list(np.linalg.solve(np.array(A, float), np.array(b, float)))

def piece(img, size, src4, dst4, poly):
    """Warp img so src4 lands on dst4 (output pixel coords), keep only the polygon."""
    warped = img.transform(size, Image.PERSPECTIVE, homography(src4, dst4), Image.BICUBIC)
    mask = Image.new('L', size, 0); ImageDraw.Draw(mask).polygon([tuple(p) for p in poly], fill=255)
    out = Image.new('RGBA', size, (0, 0, 0, 0)); out.paste(warped, (0, 0), mask)
    return out

def up(p, h): return (p[0], p[1] - h)

def fit_room(name, w, h, B, L, F, R):
    img = Image.open(os.path.join(ROOT, 'interiors', name + '.webp')).convert('RGBA')
    s = (32 * (w + h)) / (R[0] - L[0])                     # game px per source px
    top = B[1] * s + 6                                     # wall height above the back corner (game px)
    margin, slab = 14, 26
    # target corners in game px, back corner at (0,0)
    Bt, Lt, Rt, Ft = (0, 0), (-32 * h, 16 * h), (32 * w, 16 * w), (32 * (w - h), 16 * (w + h))
    ox, oy = -Lt[0] + margin, top                          # shift so everything is positive
    W, H = int((32 * (w + h) + 2 * margin) * OUT), int((top + Ft[1] + slab) * OUT)
    T = lambda p: ((p[0] + ox) * OUT, (p[1] + oy) * OUT)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    # floor (+ the slab edge below it)
    poly = [T(Bt), T(Rt), (T(Rt)[0] + margin * OUT, T(Rt)[1]), T((Rt[0] + margin, Rt[1] + slab)), T((Ft[0], Ft[1] + slab)), T((Lt[0] - margin, Lt[1] + slab)), (T(Lt)[0] - margin * OUT, T(Lt)[1]), T(Lt)]
    canvas.alpha_composite(piece(img, (W, H), [B, L, F, R], [T(Bt), T(Lt), T(Ft), T(Rt)], poly))
    # walls: keep verticals vertical, scale heights by s
    k = 200
    for base, tgt, side in ((L, Lt, -1), (R, Rt, 1)):
        src4 = [B, base, up(base, k), up(B, k)]
        dst4 = [T(Bt), T(tgt), T(up(tgt, k * s)), T(up(Bt, k * s))]
        edge = (T(tgt)[0] + side * margin * OUT, T(tgt)[1])
        poly = [T(Bt), T(tgt), edge, (edge[0], 0), (T(Bt)[0], 0)]
        canvas.alpha_composite(piece(img, (W, H), src4, dst4, poly))
    os.makedirs(os.path.join(ROOT, 'fit', 'interiors'), exist_ok=True)
    canvas.save(os.path.join(ROOT, 'fit', 'interiors', name + '.webp'), quality=88)
    return {'file': f'fit/interiors/{name}.webp', 'ax': ox * OUT, 'ay': oy * OUT, 'anchor': 'back'}

def fit_building(name, w, d, L, F, R, Lt, Ft, Rt, Bt):
    img = Image.open(os.path.join(ROOT, 'buildings', name + '.webp')).convert('RGBA')
    s = (32 * (w + d)) / (R[0] - L[0])
    sv = s * SQUASH                                            # vertical scale for walls
    Hh = (F[1] - Ft[1]) * sv                                  # wall height in game px
    below = (img.height - F[1]) * s * SQUASH + 6
    F0, L0, R0 = (0, 0), (-32 * w, -16 * w), (32 * d, -16 * d)  # front corner at (0,0)
    B0 = (L0[0] + R0[0], L0[1] + R0[1])
    m = 14
    top = -B0[1] + Hh + 80                                    # room for the roof and what sits on it
    ox, oy = -L0[0] + m, top
    W, H = int((32 * (w + d) + 2 * m) * OUT), int((top + below) * OUT)
    T = lambda p: ((p[0] + ox) * OUT, (p[1] + oy) * OUT)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    # walls: one perspective warp per face, from the ground corners up to the roof-edge corners
    for a, b, at, bt, an, bn in ((L, F, L0, F0, Lt, Ft), (F, R, F0, R0, Ft, Rt)):
        if at is L0: poly = [(0, T(up(L0, Hh))[1]), T(up(L0, Hh)), T(up(F0, Hh)), (T(F0)[0], H), (0, H)]
        else: poly = [T(up(F0, Hh)), T(up(R0, Hh)), (W, T(up(R0, Hh))[1]), (W, H), (T(F0)[0], H)]
        canvas.alpha_composite(piece(img, (W, H), [a, b, bn, an], [T(at), T(bt), T(up(bt, Hh)), T(up(at, Hh))], poly))  # (sv is implied by Hh)
    # roof: its own warp onto the roof diamond
    poly = [(0, T(up(L0, Hh))[1]), T(up(L0, Hh)), T(up(F0, Hh)), T(up(R0, Hh)), (W, T(up(R0, Hh))[1]), (W, 0), (0, 0)]
    roof_img, objects = lift_objects(img, ROOF_OBJECTS.get(name, []), [Lt, Ft, Rt, Bt])
    dst = [T(up(L0, Hh)), T(up(F0, Hh)), T(up(R0, Hh)), T(up(B0, Hh))]
    canvas.alpha_composite(piece(roof_img, (W, H), [Lt, Ft, Rt, Bt], dst, poly))
    Hm = cv2.getPerspectiveTransform(np.float32([Lt, Ft, Rt, Bt]), np.float32(dst))
    for crop, (bx, by) in objects:
        px, py = cv2.perspectiveTransform(np.float32([[[bx, by]]]), Hm)[0][0]
        cw, ch = int(crop.width * s * 0.85 * OUT), int(crop.height * sv * 1.1 * OUT)
        sprite = crop.resize((max(cw, 1), max(ch, 1)), Image.LANCZOS)
        canvas.alpha_composite(sprite, (int(px - cw / 2), max(0, int(py - ch + 4 * s * OUT))))
    bbox = canvas.getbbox(); cut = int(bbox[1]) if bbox else 0
    canvas = canvas.crop((0, cut, W, H))
    os.makedirs(os.path.join(ROOT, 'fit', 'buildings'), exist_ok=True)
    canvas.save(os.path.join(ROOT, 'fit', 'buildings', name + '.webp'), quality=88)
    return {'file': f'fit/buildings/{name}.webp', 'ax': ox * OUT, 'ay': oy * OUT - cut, 'anchor': 'front', 'height': Hh}

if __name__ == '__main__':
    out = {}
    for n, v in ROOMS.items(): out['interior.' + n] = fit_room(n, *v)
    for n, v in BUILDINGS.items(): out['building.' + n] = fit_building(n, *v)
    json.dump(out, open(os.path.join(ROOT, 'fit.json'), 'w'), indent=1)
    print('fitted', len(out))
