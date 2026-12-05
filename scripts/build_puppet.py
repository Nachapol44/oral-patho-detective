"""
Cut the A-pose art into a 2D "cutout puppet" for components/game/Character2D.jsx.

Input : docs/character-ref/<char>/apose_front.png        (1024x1024, transparent background)
        public/characters/<char>/face/<mood>.png + face.json  (made by extract_face_decals.py)
Output: public/characters/<char>/puppet/{head,body,arm_l,arm_r,leg_l,leg_r}.webp
        public/characters/<char>/puppet/face_<mood>.webp   (face decals scaled to this art)
        lib/puppets/<char>.json                              (layer boxes + pivots, imported by the app)

Layers (back to front): legs, arms, body, head, face. Every layer is cut from the original
pixels; parts hidden behind another layer (shoulders under the hair, the top of the legs under
the apron, the head's own eyes/mouth) are filled by spreading the neighbouring colours, so
nothing shows a hole when a part rotates a few degrees.

Run (Windows: use the real interpreter, not the Microsoft Store alias):
    py scripts/build_puppet.py
    py scripts/build_puppet.py --preview preview.png
Needs Pillow + numpy. Cut lines below are for case1's A-pose; another character needs its own.
"""
import argparse
import json
import os

import numpy as np
from PIL import Image, ImageDraw

# ---- cut lines (pixels of the 1024x1024 A-pose) -------------------------------------------
NECK_Y = 345                        # head layer = everything above + the hair hanging below
HAIR_BAND = 405                     # hair can hang down to here
SHOULDER_X = (438, 587)             # body keeps the torso between these; arms are outside
ARM_L_POLY = [(438, 340), (438, 472), (418, 500), (330, 660), (200, 660), (200, 340)]
ARM_OUTER_L = ((320, 502), (425, 375))  # outer sleeve line, extended up under the hair
PIVOT_ARM_L = (440, 392)
ARM_SEED_L = (380, 470)            # a pixel inside the left sleeve
LEG_TOP = 722                       # legs = non-apron pixels below this
LEG_FILL_TOP = 690                  # legs are extended up to here (hidden behind the apron)
LEG_SPLIT_X = 511.5
PIVOT_NECK = (512, 340)
FACE_SEED = (512, 240)              # skin between the eyes
SKIN_TOL = 60
FACE_KEEP_SIDE, FACE_KEEP_TOP, FACE_KEEP_BOTTOM = 0.95, 0.75, 1.05  # eye-spacing units


def dilate(m):
    o = m.copy()
    o[1:] |= m[:-1]
    o[:-1] |= m[1:]
    o[:, 1:] |= m[:, :-1]
    o[:, :-1] |= m[:, 1:]
    return o


def grow(start, allowed):
    region = start & allowed
    n = region.sum()
    while True:
        region = dilate(region) & allowed
        k = region.sum()
        if k == n:
            return region
        n = k


def poly_mask(poly, shape):
    im = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(im).polygon(poly, fill=255)
    return np.asarray(im) > 0


def mirror_poly(poly, cx=512.5):
    return [(2 * cx - x, y) for x, y in poly]


def fill(rgba, known, target, iters=200, margin=40):
    """Spread colours from `known` pixels into `target` pixels (opaque result)."""
    if not target.any():
        return rgba
    ys, xs = np.nonzero(target)
    y0, y1 = max(0, ys.min() - margin), ys.max() + margin + 1
    x0, x1 = max(0, xs.min() - margin), xs.max() + margin + 1
    out = rgba.copy()
    out[y0:y1, x0:x1] = _fill(rgba[y0:y1, x0:x1], known[y0:y1, x0:x1], target[y0:y1, x0:x1], iters)
    return out


def _fill(rgba, known, target, iters, relax=150):
    rgb = rgba[..., :3].astype(np.float32)
    have = known.copy()
    todo = target & ~have
    for _ in range(iters):
        if not todo.any():
            break
        acc = np.zeros_like(rgb)
        cnt = np.zeros(have.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            sh = np.roll(np.roll(have, dy, 0), dx, 1)
            acc += np.roll(np.roll(rgb * have[..., None], dy, 0), dx, 1) * 1.0
            cnt += sh
        new = todo & (cnt > 0)
        rgb[new] = acc[new] / cnt[new][:, None]
        have |= new
        todo &= ~new
    # relax: smooth the filled area (Laplace) so it has no streaks
    t = target & have
    w = have.astype(np.float32)
    for _ in range(relax):
        acc = np.zeros_like(rgb)
        cnt = np.zeros_like(w)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(rgb * w[..., None], (dy, dx), (0, 1))
            cnt += np.roll(w, (dy, dx), (0, 1))
        ok = t & (cnt > 0)
        rgb[ok] = acc[ok] / cnt[ok][:, None]
    out = rgba.copy()
    out[..., :3] = np.where(target[..., None], rgb, rgba[..., :3]).astype(np.uint8)
    out[..., 3] = np.where(target, 255, rgba[..., 3])
    return out


def side_of(p, a, b):
    """>0 when p is to the right of the line a->b (image coords)."""
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])


def crop_save(rgba, path, pad=2):
    ys, xs = np.nonzero(rgba[..., 3] > 0)
    x0, y0 = max(0, xs.min() - pad), max(0, ys.min() - pad)
    x1, y1 = min(rgba.shape[1], xs.max() + pad + 1), min(rgba.shape[0], ys.max() + pad + 1)
    Image.fromarray(rgba[y0:y1, x0:x1], "RGBA").save(path, "WEBP", quality=90, method=6)
    return [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]


def eye_centers(rgb, region):
    from collections import deque
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    dark = (lum < 90) & region
    seen = np.zeros_like(dark)
    blobs = []
    for sy, sx in zip(*np.nonzero(dark)):
        if seen[sy, sx]:
            continue
        q, pts = deque([(sy, sx)]), []
        seen[sy, sx] = True
        while q:
            py, px = q.popleft()
            pts.append((py, px))
            for ny, nx in ((py + 1, px), (py - 1, px), (py, px + 1), (py, px - 1)):
                if 0 <= ny < dark.shape[0] and 0 <= nx < dark.shape[1] and dark[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        blobs.append(pts)
    blobs.sort(key=len, reverse=True)
    return sorted((np.array(p)[:, 1].mean(), np.array(p)[:, 0].mean()) for p in blobs[:2])


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap = argparse.ArgumentParser()
    ap.add_argument("--char", default="case1")
    ap.add_argument("--preview", help="optional PNG showing every layer on a grey background")
    args = ap.parse_args()
    src = os.path.join(root, "docs", "character-ref", args.char, "apose_front.png")
    face_dir = os.path.join(root, "public", "characters", args.char, "face")
    out = os.path.join(root, "public", "characters", args.char, "puppet")
    os.makedirs(out, exist_ok=True)

    img = np.asarray(Image.open(src).convert("RGBA")).copy()
    H, W = img.shape[:2]
    rgb = img[..., :3].astype(np.float32)
    alpha = img[..., 3]
    solid = alpha > 0
    gy, gx = np.mgrid[0:H, 0:W]
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    brownish = (rgb[..., 0] - rgb[..., 2] > 30) & (lum < 175)
    dark = lum < 90

    # ---- head: above the neck + hair (and its outline) hanging over the shoulders ----
    top = solid & (gy < NECK_Y)
    collar = (gy >= NECK_Y) & (gx > 462) & (gx < 563)  # neck + collar: never hair
    hair = grow(top, solid & brownish & ~collar & (gy < HAIR_BAND))
    near = hair
    for _ in range(8):
        near = dilate(near)
    hair |= near & collar & solid & brownish & (gy < HAIR_BAND)  # hair tips beside the neck
    head_m = top | hair
    edge = dilate(dilate(dilate(hair & (gy >= NECK_Y))))
    head_m |= edge & solid & (dark | (alpha < 250)) & ~collar & (gy < HAIR_BAND)  # the hair's own outline

    # ---- arms / legs / body ----
    arm_l_m = poly_mask(ARM_L_POLY, (H, W)) & solid & ~head_m
    arm_r_m = poly_mask(mirror_poly(ARM_L_POLY), (H, W)) & solid & ~head_m
    green0 = (rgb[..., 1] > rgb[..., 0] + 8) & (rgb[..., 1] > rgb[..., 2] + 8)  # apron
    # keep only the sleeve itself (drops stray hair-strand ends inside the cut polygon)
    def main_part(m, seed_xy):
        sd = np.zeros_like(m)
        sd[seed_xy[1], seed_xy[0]] = True
        return grow(sd, m)
    arm_l_m = main_part(arm_l_m & ~green0, ARM_SEED_L)
    arm_r_m = main_part(arm_r_m & ~green0, (int(2 * 512.5 - ARM_SEED_L[0]), ARM_SEED_L[1]))
    green = (rgb[..., 1] > rgb[..., 0] + 8) & (rgb[..., 1] > rgb[..., 2] + 8)
    apron_edge = dilate(dilate(green)) & dark
    legs_m = solid & (gy >= LEG_TOP) & ~green & ~(apron_edge & (gy < LEG_TOP + 30))
    legs_m = grow(legs_m & (gy > LEG_TOP + 40), legs_m)  # drop stray apron-hem bits
    in_arms = poly_mask(ARM_L_POLY, (H, W)) | poly_mask(mirror_poly(ARM_L_POLY), (H, W))
    body_m = solid & ~head_m & ~in_arms & ~legs_m  # stray bits inside the arm cuts are dropped

    def layer(mask):
        o = img.copy()
        o[..., 3] = np.where(mask, alpha, 0)
        return o

    head = layer(head_m)
    body = layer(body_m)
    arm_l, arm_r = layer(arm_l_m), layer(arm_r_m)
    leg_l = layer(legs_m & (gx < LEG_SPLIT_X))
    leg_r = layer(legs_m & (gx > LEG_SPLIT_X))

    # fill what the hair hid: the shoulders (body) and the tops of the sleeves (arms)
    under_hair = head_m & (gy >= NECK_Y - 10) & (gy < HAIR_BAND)
    clean = (alpha > 250) & ~dark  # fill from flat colour only, never from outlines
    body = fill(body, body_m & clean, under_hair & (gx >= SHOULDER_X[0]) & (gx <= SHOULDER_X[1]))
    (a, b) = ARM_OUTER_L
    right_of_l = side_of((gx, gy), a, b) > 0  # inside the sleeve
    ma, mb = [(2 * 512.5 - x, y) for x, y in (a, b)]
    left_of_r = side_of((gx, gy), ma, mb) < 0
    arm_l = fill(arm_l, arm_l_m & clean, under_hair & poly_mask(ARM_L_POLY, (H, W)) & right_of_l & (gy >= 352))
    arm_r = fill(arm_r, arm_r_m & clean, under_hair & poly_mask(mirror_poly(ARM_L_POLY), (H, W)) & left_of_r & (gy >= 352))
    # stretch the tops of the legs up behind the apron
    for leg in (leg_l, leg_r):
        m = leg[..., 3] > 200
        for x in range(W):
            ys = np.nonzero(m[:, x])[0]
            if len(ys) and ys[0] < LEG_TOP + 40:
                y0 = ys[0] + 2
                leg[LEG_FILL_TOP:y0, x] = leg[y0, x]

    # ---- erase the head's own eyes/brows/mouth; the face decals are drawn on top ----
    fx, fy = FACE_SEED
    skin = np.median(rgb[fy - 4:fy + 5, fx - 4:fx + 5].reshape(-1, 3), axis=0)
    dist = np.sqrt(((rgb - skin) ** 2).sum(-1))
    seed = np.zeros((H, W), bool)
    seed[fy, fx] = True
    face = grow(seed, (dist < SKIN_TOL) & head_m & (gy < NECK_Y))
    border = np.zeros_like(face)
    border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    enclosed = ~grow(border, ~face)
    eyes = eye_centers(rgb, enclosed & ~face)
    sp = eyes[1][0] - eyes[0][0]
    mx = (eyes[0][0] + eyes[1][0]) / 2
    ey = (eyes[0][1] + eyes[1][1]) / 2
    window = (np.abs(gx - mx) < FACE_KEEP_SIDE * sp) & (gy > ey - FACE_KEEP_TOP * sp) & (gy < ey + FACE_KEEP_BOTTOM * sp)
    # features = enclosed non-skin, plus dark strokes (brows) in the window that touch the face
    feat = (enclosed & ~face) | (window & dark & dilate(dilate(dilate(face))) & (gy < ey))
    feat = dilate(dilate(dilate(feat))) & window & ~(brownish & ~dark & ~enclosed)
    head = fill(head, face & ~feat, feat & window)

    # ---- face decals, scaled to this art ----
    with open(os.path.join(face_dir, "face.json"), encoding="utf-8") as f:
        fmeta = json.load(f)
    (dl, dr) = fmeta["eyes"]
    k = sp / (dr[0] - dl[0])
    fw, fh = round(fmeta["width"] * k), round(fmeta["height"] * k)
    face_x = mx - (dl[0] + dr[0]) / 2 * k
    face_y = ey - (dl[1] + dr[1]) / 2 * k
    for mood in fmeta["moods"]:
        im = Image.open(os.path.join(face_dir, mood + ".png")).convert("RGBA").resize((fw, fh), Image.LANCZOS)
        im.save(os.path.join(out, f"face_{mood}.webp"), "WEBP", quality=92, method=6)

    # ---- save layers + layout ----
    boxes = {}
    for name, arr in (("leg_l", leg_l), ("leg_r", leg_r), ("arm_l", arm_l), ("arm_r", arm_r),
                      ("body", body), ("head", head)):
        boxes[name] = crop_save(arr, os.path.join(out, name + ".webp"))
    ys, xs = np.nonzero(alpha > 0)
    fig = [int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]
    leg_l_top = boxes["leg_l"][1]
    meta = {
        "src": f"/characters/{args.char}/puppet",
        "frame": fig,  # figure box in source pixels; everything below is in the same pixels
        "layers": boxes,
        "pivots": {
            "neck": list(PIVOT_NECK),
            "arm_l": list(PIVOT_ARM_L),
            "arm_r": [round(2 * 512.5 - PIVOT_ARM_L[0], 1), PIVOT_ARM_L[1]],
            "leg_l": [boxes["leg_l"][0] + boxes["leg_l"][2] / 2, leg_l_top],
            "leg_r": [boxes["leg_r"][0] + boxes["leg_r"][2] / 2, boxes["leg_r"][1]],
        },
        "face": {"box": [round(face_x, 1), round(face_y, 1), fw, fh], "moods": fmeta["moods"]},
        "eyes": [[round(x, 1), round(y, 1)] for x, y in eyes],
    }
    lib_dir = os.path.join(root, "lib", "puppets")
    os.makedirs(lib_dir, exist_ok=True)
    with open(os.path.join(lib_dir, args.char + ".json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print(json.dumps(meta))

    if args.preview:
        sheet = Image.new("RGBA", (W * 4, H), (200, 200, 205, 255))
        names = [["body"], ["head"], ["arm_l", "arm_r", "leg_l", "leg_r"], None]
        for i, group in enumerate(names):
            if group is None:  # reassembled, calm face
                for n in ("leg_l", "leg_r", "arm_l", "arm_r", "body", "head"):
                    x, y, w, h = boxes[n]
                    sheet.alpha_composite(Image.open(os.path.join(out, n + ".webp")).convert("RGBA"), (i * W + x, y))
                fx0, fy0 = meta["face"]["box"][:2]
                sheet.alpha_composite(Image.open(os.path.join(out, "face_calm.webp")).convert("RGBA"),
                                      (int(i * W + round(fx0)), int(round(fy0))))
                continue
            for n in group:
                x, y, w, h = boxes[n]
                sheet.alpha_composite(Image.open(os.path.join(out, n + ".webp")).convert("RGBA"), (i * W + x, y))
        sheet.convert("RGB").save(args.preview)
        print("preview:", args.preview)


if __name__ == "__main__":
    main()
