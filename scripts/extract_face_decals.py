"""
Build the face decals for the 3D character (components/game/Character3D.jsx).

Input : docs/character-ref/<char>/<mood>.png  — full-head portraits (hair, ears, face) 512x512
Output: public/characters/<char>/face/<mood>.png — ONLY the face features (eyes, brows,
        nose, mouth, cheeks, tear) on a transparent background, all aligned to the same frame
        public/characters/<char>/face/face.json — frame size + eye centers, used to place the
        decal on the 3D head.

How: flood-fill the skin of the face from a seed between the eyes. Everything enclosed by that
skin region but not skin-colored is a feature; hair and the jaw outline sit outside it and drop
away. Alpha comes from the color distance to skin, so blush stays soft.

Run (Windows: use the real interpreter, not the Microsoft Store alias):
    py scripts/extract_face_decals.py
    py scripts/extract_face_decals.py --char case1 --preview preview.png
Needs Pillow + numpy.
"""
import argparse
import json
import os
from collections import deque

import numpy as np
from PIL import Image

# mood name used in code  ->  source file name
MOODS = {
    "calm": "calm",
    "happy": "happy",
    "worried": "worried",
    "surprised": "surprised",
    "sad": "sad_open_eyes",  # open eyes + tear, matches the Expressions row of the sheet
    "angry": "angry",
    "blink": "blink",
}
SEED = (256, 300)      # (x, y) a skin pixel between the eyes / above the nose
SKIN_TOL = 60          # max RGB distance still counted as face skin (incl. the shadow under the bangs)
ALPHA_LO, ALPHA_HI = 12, 60  # color distance → alpha ramp (soft blush, solid lines)
PAD = 18               # px of margin around the union of all features
# keep-window around the eyes, in units of eye spacing: drops the ears and forehead hair lines
KEEP_SIDE, KEEP_TOP, FEATHER = 0.92, 0.66, 10
# brow band (eye spacing units above the eyes). In some source faces the bangs touch the left
# brow, so it gets cut with the hair — then the right brow is mirrored over (those faces are symmetric)
BROW_BAND = (0.66, 0.2)
ALPHA_FLOOR = 0.2
OUT_W = 512            # output width (height keeps the frame's aspect)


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


def features(path):
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im).astype(np.float32)
    rgb, alpha = a[..., :3], a[..., 3]
    x, y = SEED
    skin = np.median(rgb[y - 4:y + 5, x - 4:x + 5].reshape(-1, 3), axis=0)
    dist = np.sqrt(((rgb - skin) ** 2).sum(-1))

    seed = np.zeros(alpha.shape, bool)
    seed[y, x] = True
    face = grow(seed, (dist < SKIN_TOL) & (alpha > 200))

    border = np.zeros_like(face)
    border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    outside = grow(border, ~face)
    filled = ~outside  # face skin + everything it encloses

    fa = np.clip((dist - ALPHA_LO) / (ALPHA_HI - ALPHA_LO), 0, 1) * (alpha / 255.0)
    fa[~filled] = 0
    ys, xs = np.nonzero(filled)
    return {
        "rgb": rgb, "alpha": fa, "skin": skin,
        "cx": xs.mean(), "cy": ys.mean(), "scale": np.sqrt(filled.sum()),
    }


def eye_centers(rgb, alpha):
    """Two largest dark blobs = the eyes (taken from the calm face)."""
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    dark = (lum < 90) & (alpha > 0.5)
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
    eyes = []
    for pts in blobs[:2]:
        p = np.array(pts)
        eyes.append((p[:, 1].mean(), p[:, 0].mean()))
    return sorted(eyes)  # left (smaller x) first


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap = argparse.ArgumentParser()
    ap.add_argument("--char", default="case1")
    ap.add_argument("--preview", help="optional contact-sheet PNG path for checking the result")
    args = ap.parse_args()
    src = os.path.join(root, "docs", "character-ref", args.char)
    out = os.path.join(root, "public", "characters", args.char, "face")
    os.makedirs(out, exist_ok=True)

    data = {m: features(os.path.join(src, f + ".png")) for m, f in MOODS.items()}
    ref = data["calm"]

    # map every mood into calm's frame (align face centroid + size), then find a common crop
    boxes = []
    for d in data.values():
        s = ref["scale"] / d["scale"]
        d["s"], d["dx"], d["dy"] = s, ref["cx"] - d["cx"] * s, ref["cy"] - d["cy"] * s
        ys, xs = np.nonzero(d["alpha"] > 0.05)
        boxes.append((xs.min() * s + d["dx"], ys.min() * s + d["dy"], xs.max() * s + d["dx"], ys.max() * s + d["dy"]))
    x0 = min(b[0] for b in boxes) - PAD
    y0 = min(b[1] for b in boxes) - PAD
    x1 = max(b[2] for b in boxes) + PAD
    y1 = max(b[3] for b in boxes) + PAD
    k = OUT_W / (x1 - x0)
    out_h = int(round((y1 - y0) * k))

    eyes = [((ex - x0) * k, (ey - y0) * k) for ex, ey in eye_centers(ref["rgb"], ref["alpha"])]
    mx = (eyes[0][0] + eyes[1][0]) / 2
    ey = (eyes[0][1] + eyes[1][1]) / 2
    sp = eyes[1][0] - eyes[0][0]
    gx, gy = np.meshgrid(np.arange(OUT_W), np.arange(out_h))
    side = np.clip((KEEP_SIDE * sp - np.abs(gx - mx)) / FEATHER, 0, 1)
    top = np.clip((gy - (ey - KEEP_TOP * sp)) / FEATHER, 0, 1)
    keep = side * top

    previews = []
    for mood, d in data.items():
        rgba = np.dstack([d["rgb"], d["alpha"] * 255]).clip(0, 255).astype(np.uint8)
        im = Image.fromarray(rgba, "RGBA")
        # calm-frame crop box expressed in this image's own pixels
        s, dx, dy = d["s"], d["dx"], d["dy"]
        box = ((x0 - dx) / s, (y0 - dy) / s, (x1 - dx) / s, (y1 - dy) / s)
        dec = im.transform((OUT_W, out_h), Image.EXTENT, box, Image.BICUBIC)
        arr = np.asarray(dec).astype(np.float32)
        arr[..., 3] *= keep
        # drop faint residue (hair-line antialiasing, very light blush) — the 3D head draws its own blush
        a = arr[..., 3] / 255.0
        arr[..., 3] = np.clip((a - ALPHA_FLOOR) / (1 - ALPHA_FLOOR), 0, 1) * 255
        b0, b1 = int(ey - BROW_BAND[0] * sp), int(ey - BROW_BAND[1] * sp)
        c = int(round(mx))
        w = min(c, OUT_W - c)
        left, right = arr[b0:b1, c - w:c], arr[b0:b1, c:c + w]
        if (left[..., 3] > 150).sum() < 0.35 * (right[..., 3] > 150).sum():
            arr[b0:b1, c - w:c] = right[:, ::-1]
            print("  mirrored right brow ->", mood)
        dec = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
        dec.save(os.path.join(out, mood + ".png"), optimize=True)
        previews.append(dec)

    meta = {
        "width": OUT_W,
        "height": out_h,
        "eyes": [[round(x, 1), round(y, 1)] for x, y in eyes],
        "skin": "#%02x%02x%02x" % tuple(int(c) for c in ref["skin"]),
        "moods": list(MOODS),
    }
    with open(os.path.join(out, "face.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print("wrote", len(MOODS), "decals to", out)
    print(json.dumps(meta))

    if args.preview:
        skin = tuple(int(c) for c in ref["skin"])
        sheet = Image.new("RGB", (OUT_W * len(previews), out_h), skin)
        for i, p in enumerate(previews):
            sheet.paste(p, (i * OUT_W, 0), p)
        sheet.save(args.preview)
        print("preview:", args.preview)


if __name__ == "__main__":
    main()
