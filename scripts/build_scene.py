"""
Bring a room background to life (components/game/SceneLife.jsx): make the patient who is
painted INTO the background blink and change expression, and list where the ambient effects go.

Input : docs/character-ref/<char>/scene_clinic_room.png   (copy of Supabase image/background/<id>_clinic_room.png)
        public/characters/<char>/face/<mood>.png + face.json (made by extract_face_decals.py)
Output: public/characters/<char>/scene/plate.webp             the face with its own eyes/brows/mouth/sweat removed
        public/characters/<char>/scene/face_<mood>.webp       new features for each mood, already tilted + scaled
        public/characters/<char>/scene/face_<mood>_blink.webp same, with the eyes closed
        lib/scenes/<char>_clinic.json                         positions (in background pixels) for the app

The painted face is longer than the character sheet's face, so each decal is cut into three
bands (brows / eyes+nose / mouth): brows and eyes sit on the painted eyes, the mouth band is
moved down onto the painted mouth.

If the background image in Supabase is replaced, copy the new one in and re-run:
    py scripts/build_scene.py
    py scripts/build_scene.py --preview preview.png
Needs Pillow + numpy. The coordinates below are for case1's clinic background (1671x941).
"""
import argparse
import json
import math
import os

import numpy as np
from PIL import Image

# ---- painted patient (background pixels) ----
EYES = [(533.0, 345.5), (601.8, 335.5)]   # centres of the painted eyes (left, right)
MOUTH = (575.0, 390.5)                     # centre of the painted mouth
SWEAT = (506.0, 374.0)                     # painted sweat drop (redrawn as an SVG when worried)
FACE_SEED = (567, 342)                     # face skin between the eyes
SKIN_TOL = 60
ERASE_GROW = 4                             # px: also wipes the white halo drawn around each feature
SS = 2                                     # supersampling of the new feature images
BOLD = 1                                   # stroke thickening in supersampled px (0 = off)

# ---- ambient effects (background pixels) ----
EFFECTS = {
    "lamp": {"cx": 990, "cy": 240, "rx": 112, "ry": 52, "angle": 22},
    "beam": [[905, 196], [925, 292], [735, 430], [630, 300]],          # dust motes float in here
    "screen": [[1150, 316], [1242, 321], [1220, 372], [1130, 370]],    # monitor glass
    "bowl_eyes": {"l": [1171.5, 537.5], "r": [1225, 539], "r_px": 7, "color": "#e9faff"},
    "sparkles": [[138.5, 137.5, 14], [162.5, 122.5, 8], [129, 177.5, 8], [269, 127.5, 9], [266, 215, 9]],
}

# decal bands, in eye-spacing units relative to the decal's eye line
BROW_CUT = -0.22   # above this = brows
MOUTH_CUT = 0.36   # below this = mouth


def dilate(m, n=1):
    for _ in range(n):
        o = m.copy()
        o[1:] |= m[:-1]
        o[:-1] |= m[1:]
        o[:, 1:] |= m[:, :-1]
        o[:, :-1] |= m[:, 1:]
        m = o
    return m


def grow(start, allowed):
    region = start & allowed
    n = region.sum()
    while True:
        region = dilate(region) & allowed
        k = region.sum()
        if k == n:
            return region
        n = k


def relax_fill(rgb, known, target, iters=300, margin=8):
    """Fill `target` from `known` neighbours, then smooth (Laplace). Works on the target's bbox."""
    ys, xs = np.nonzero(target)
    y0, y1 = max(0, ys.min() - margin), ys.max() + margin + 1
    x0, x1 = max(0, xs.min() - margin), xs.max() + margin + 1
    out = rgb.astype(np.float32).copy()
    out[y0:y1, x0:x1] = _relax(rgb[y0:y1, x0:x1], known[y0:y1, x0:x1], target[y0:y1, x0:x1], iters)
    return out


def _relax(rgb, known, target, iters):
    rgb = rgb.astype(np.float32).copy()
    have = known & ~target
    todo = target.copy()
    while todo.any():
        acc = np.zeros_like(rgb)
        cnt = np.zeros(have.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(rgb * have[..., None], (dy, dx), (0, 1))
            cnt += np.roll(have, (dy, dx), (0, 1))
        new = todo & (cnt > 0)
        if not new.any():
            break
        rgb[new] = acc[new] / cnt[new][:, None]
        have |= new
        todo &= ~new
    w = (have | target).astype(np.float32)
    for _ in range(iters):
        acc = np.zeros_like(rgb)
        cnt = np.zeros_like(w)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(rgb * w[..., None], (dy, dx), (0, 1))
            cnt += np.roll(w, (dy, dx), (0, 1))
        ok = target & (cnt > 0)
        rgb[ok] = acc[ok] / cnt[ok][:, None]
    return rgb


def dark_centroid(alpha_rgba, y0, y1):
    a = alpha_rgba[..., 3].astype(np.float32) / 255
    lum = alpha_rgba[..., :3].astype(np.float32) @ np.array([0.299, 0.587, 0.114])
    w = a * (lum < 120)
    w[:y0] = 0
    w[y1:] = 0
    ys, xs = np.nonzero(w > 0.3)
    return xs.mean(), ys.mean()


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap = argparse.ArgumentParser()
    ap.add_argument("--char", default="case1")
    ap.add_argument("--preview", help="optional PNG: the face area for every mood")
    args = ap.parse_args()
    src = os.path.join(root, "docs", "character-ref", args.char, "scene_clinic_room.png")
    face_dir = os.path.join(root, "public", "characters", args.char, "face")
    out = os.path.join(root, "public", "characters", args.char, "scene")
    os.makedirs(out, exist_ok=True)

    bg = Image.open(src).convert("RGB")
    W, H = bg.size
    rgb = np.asarray(bg).astype(np.float32)
    gy, gx = np.mgrid[0:H, 0:W]

    (lx, ly), (rx, ry) = EYES
    sp = math.hypot(rx - lx, ry - ly)
    ang = math.atan2(ry - ly, rx - lx)                 # head tilt
    emx, emy = (lx + rx) / 2, (ly + ry) / 2
    ux, uy = math.cos(ang), math.sin(ang)              # face "right"
    vx, vy = -uy, ux                                   # face "down"

    # ---- plate: erase the painted features (holes in the face skin) ----
    sx, sy = FACE_SEED
    skin = np.median(rgb[sy - 3:sy + 4, sx - 3:sx + 4].reshape(-1, 3), axis=0)
    dist = np.sqrt(((rgb - skin) ** 2).sum(-1))
    near = (np.abs(gx - emx) < 1.6 * sp) & (np.abs(gy - emy) < 1.6 * sp)
    seed = np.zeros((H, W), bool)
    seed[sy, sx] = True
    face = grow(seed, (dist < SKIN_TOL) & near)
    border = ~near
    enclosed = ~grow(border, ~face)
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    # brows can touch the bangs: also take dark strokes just above the eyes inside the face band
    fu = (gx - emx) * ux + (gy - emy) * uy
    fv = (gx - emx) * vx + (gy - emy) * vy
    brow_band = (np.abs(fu) < 0.8 * sp) & (fv > -0.75 * sp) & (fv < -0.15 * sp)
    feat = (enclosed & ~face) | (brow_band & (lum < 110) & dilate(face, 3))
    feat = dilate(feat, ERASE_GROW) & (enclosed | brow_band)
    feat |= (np.hypot(gx - SWEAT[0], gy - SWEAT[1]) < 13) & enclosed  # the white sweat drop reads as skin
    filled = relax_fill(rgb, face & ~feat, feat)
    ys, xs = np.nonzero(feat)
    pad = 6
    x0, y0, x1, y1 = xs.min() - pad, ys.min() - pad, xs.max() + pad + 1, ys.max() + pad + 1
    soft = dilate(feat, 2)[y0:y1, x0:x1]
    plate = np.dstack([filled[y0:y1, x0:x1], soft * 255.0]).clip(0, 255).astype(np.uint8)
    Image.fromarray(plate, "RGBA").save(os.path.join(out, "plate.webp"), "WEBP", lossless=True)
    plate_box = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]

    # ---- new features: cut each decal into brows / eyes / mouth bands, place them ----
    with open(os.path.join(face_dir, "face.json"), encoding="utf-8") as f:
        fm = json.load(f)
    (dlx, dly), (drx, dry) = fm["eyes"]
    dsp = drx - dlx
    demx, demy = (dlx + drx) / 2, (dly + dry) / 2
    k = sp / dsp
    decals = {m: np.asarray(Image.open(os.path.join(face_dir, m + ".png")).convert("RGBA")) for m in fm["moods"]}
    brow_y = int(demy + BROW_CUT * dsp)
    mouth_y = int(demy + MOUTH_CUT * dsp)
    # how far the painted mouth sits below where the decal's mouth would land
    cmx, cmy = dark_centroid(decals["calm"], mouth_y, fm["height"])
    painted = ((MOUTH[0] - emx) * vx + (MOUTH[1] - emy) * vy)   # along face-down
    shift = painted - (cmy - demy) * k                           # extra drop for the mouth band

    # output box (background pixels) covering the whole face
    bx0, by0 = int(emx - 1.3 * sp), int(emy - 1.0 * sp)
    bw, bh = int(2.6 * sp), int(2.2 * sp)

    # new features may only land inside the face (keeps stray decal specks off the jaw/hair line)
    inside = enclosed.copy()
    for _ in range(7):  # erode
        inside = ~dilate(~inside)
    inside_box = Image.fromarray((inside[by0:by0 + bh, bx0:bx0 + bw] * 255).astype(np.uint8), "L").resize((bw * SS, bh * SS), Image.BILINEAR)
    inside_arr = np.asarray(inside_box).astype(np.float32) / 255

    def place(band, extra_down):
        """Affine-map a decal band into the output box (supersampled)."""
        im = Image.fromarray(band, "RGBA")
        # output px (ox, oy) -> background (X, Y) -> decal (dx, dy)
        # X = bx0 + ox/SS ; decal = dem + ((X-emx)*u + (Y-emy - ...)) / k
        a = ux / (k * SS); b = uy / (k * SS)
        d = vx / (k * SS); e = vy / (k * SS)
        X0 = bx0 - emx - vx * extra_down
        Y0 = by0 - emy - vy * extra_down
        c = demx + (X0 * ux + Y0 * uy) / k
        f = demy + (X0 * vx + Y0 * vy) / k
        return im.transform((bw * SS, bh * SS), Image.AFFINE, (a, b, c, d, e, f), Image.BICUBIC)

    def compose(brows_from, eyes_from, mouth_from):
        canvas = Image.new("RGBA", (bw * SS, bh * SS), (0, 0, 0, 0))
        for src_m, ya, yb, drop in ((brows_from, 0, brow_y, 0), (eyes_from, brow_y, mouth_y, 0),
                                    (mouth_from, mouth_y, fm["height"], shift)):
            band = decals[src_m].copy()
            band[:ya, :, 3] = 0
            band[yb:, :, 3] = 0
            canvas.alpha_composite(place(band, drop))
        # drop faint residue, then thicken the strokes a little (the background's lines are heavier):
        # stack 1px-shifted copies under the original so the added edge keeps the real colours
        arr = np.asarray(canvas).copy()
        arr[..., 3] = np.where(arr[..., 3] < 70, 0, arr[..., 3])
        arr[..., 3] = (arr[..., 3] * inside_arr).astype(np.uint8)
        clean = Image.fromarray(arr, "RGBA")
        bold = Image.new("RGBA", clean.size, (0, 0, 0, 0))
        for dx, dy in ((-BOLD, 0), (BOLD, 0), (0, -BOLD), (0, BOLD)):
            bold.alpha_composite(clean, (max(dx, 0), max(dy, 0)), (max(-dx, 0), max(-dy, 0)))
        bold.alpha_composite(clean)
        return bold

    for m in fm["moods"]:
        compose(m, m, m).save(os.path.join(out, f"face_{m}.webp"), "WEBP", quality=92, method=6)
        compose(m, "blink", m).save(os.path.join(out, f"face_{m}_blink.webp"), "WEBP", quality=92, method=6)

    meta = {
        "src": f"/characters/{args.char}/scene",
        "size": [W, H],
        "plate": plate_box,
        "face": [bx0, by0, bw, bh],
        "moods": fm["moods"],
        "sweat": [SWEAT[0], SWEAT[1], round(math.degrees(ang), 1)],
        "effects": EFFECTS,
    }
    lib_dir = os.path.join(root, "lib", "scenes")
    os.makedirs(lib_dir, exist_ok=True)
    with open(os.path.join(lib_dir, f"{args.char}_clinic.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print(json.dumps({k: v for k, v in meta.items() if k != "effects"}))

    if args.preview:
        crop = (bx0 - 20, by0 - 20, bx0 + bw + 20, by0 + bh + 20)
        tiles = [bg.crop(crop)]
        base = bg.convert("RGBA")
        base.alpha_composite(Image.open(os.path.join(out, "plate.webp")).convert("RGBA"), (plate_box[0], plate_box[1]))
        tiles.append(base.crop(crop))
        for m in ("worried", "worried_blink", "calm", "happy", "surprised"):
            b2 = base.copy()
            fimg = Image.open(os.path.join(out, f"face_{m}.webp")).convert("RGBA").resize((bw, bh), Image.LANCZOS)
            b2.alpha_composite(fimg, (bx0, by0))
            tiles.append(b2.crop(crop))
        tw, th = tiles[0].size
        sheet = Image.new("RGB", (tw * len(tiles), th), "white")
        for i, t in enumerate(tiles):
            sheet.paste(t.convert("RGB"), (i * tw, 0))
        sheet = sheet.resize((sheet.width * 2, sheet.height * 2), Image.LANCZOS)
        sheet.save(args.preview)
        print("preview:", args.preview)


if __name__ == "__main__":
    main()
