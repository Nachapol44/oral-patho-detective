"""
Bring the patient painted into a case's clinic room (Supabase image/background/<id>_clinic_room.png)
to life for components/game/SceneLife.jsx: a plate that wipes the painted eyes/brows/mouth, and
one face image per mood the scene shows (worried -> calm -> happy, plus a closed-eye frame for
worried and calm). Ambient effects (lamp glow, beam, monitor sheen, sink-bowl blink, poster
sparkles) are found by matching case 1's room, which every room was painted from.

  py -I scripts/characters/build_scene.py --src <folder with <id>_clinic_room.png> --case 2 [--preview out.png]

Output: public/characters/case<id>/scene/{plate,face_<mood>[_blink]}.webp, lib/scenes/case<id>_clinic.json
Needs Pillow + numpy. If a room image in Supabase is replaced, re-run for that case.
"""
import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import dilate, flood, grow, lum, save_webp  # noqa: E402
from faces import FaceKit, skin_at  # noqa: E402
from cases import SCENE  # noqa: E402

# case 1's room: effect anchors (background pixels), from scripts/build_scene.py on redesign-ui
C1_EFFECTS = {
    "lamp": {"cx": 990, "cy": 240, "rx": 112, "ry": 52, "angle": 22},
    "beam": [[905, 196], [925, 292], [735, 430], [630, 300]],
    "screen": [[1150, 316], [1242, 321], [1220, 372], [1130, 370]],
    "bowl_eyes": {"l": [1171.5, 537.5], "r": [1225, 539], "r_px": 7, "color": "#e9faff"},
    "sparkles": [[138.5, 137.5, 14], [162.5, 122.5, 8], [129, 177.5, 8], [269, 127.5, 9], [266, 215, 9]],
}
ANCHORS = {"lamp": (990, 240, 70), "screen": (1186, 345, 60), "bowl": (1198, 538, 45), "poster": (200, 170, 70)}


def ncc_offset(ref, img, xy, half, search):
    """Where the patch of `ref` around xy sits in `img` (normalized cross-correlation, FFT)."""
    x, y = xy
    P = ref[y - half:y + half + 1, x - half:x + half + 1].astype(np.float64)
    y0, y1 = max(0, y - half - search), min(img.shape[0], y + half + search + 1)
    x0, x1 = max(0, x - half - search), min(img.shape[1], x + half + search + 1)
    S = img[y0:y1, x0:x1].astype(np.float64)
    ph, pw = P.shape
    P = P - P.mean()
    pn = np.sqrt((P ** 2).sum())
    sh = (S.shape[0] + ph, S.shape[1] + pw)
    num = np.fft.irfft2(np.fft.rfft2(S, sh) * np.fft.rfft2(P[::-1, ::-1], sh), sh)
    num = num[ph - 1:S.shape[0], pw - 1:S.shape[1]]
    c1 = np.cumsum(np.cumsum(np.pad(S, ((1, 0), (1, 0))), 0), 1)
    c2 = np.cumsum(np.cumsum(np.pad(S ** 2, ((1, 0), (1, 0))), 0), 1)
    box = lambda c: c[ph:, pw:] - c[:-ph, pw:] - c[ph:, :-pw] + c[:-ph, :-pw]
    s1, s2 = box(c1), box(c2)
    var = np.maximum(s2 - s1 ** 2 / (ph * pw), 1e-6)
    ncc = num / (np.sqrt(var) * pn)
    iy, ix = np.unravel_index(np.argmax(ncc), ncc.shape)
    return int((x0 + ix + half) - x), int((y0 + iy + half) - y), float(ncc[iy, ix])


def effects_for(room1, room):
    g1, g = lum(room1), lum(room)
    off = {}
    for k, (x, y, h) in ANCHORS.items():
        dx, dy, score = ncc_offset(g1, g, (x, y), h, 90)
        off[k] = (dx, dy, score)
    fx = json.loads(json.dumps(C1_EFFECTS))
    dx, dy, _ = off["lamp"]
    fx["lamp"]["cx"] += dx; fx["lamp"]["cy"] += dy
    fx["beam"] = [[p[0] + dx, p[1] + dy] for p in fx["beam"]]
    dx, dy, _ = off["screen"]
    fx["screen"] = [[p[0] + dx, p[1] + dy] for p in fx["screen"]]
    dx, dy, _ = off["bowl"]
    fx["bowl_eyes"]["l"] = [fx["bowl_eyes"]["l"][0] + dx, fx["bowl_eyes"]["l"][1] + dy]
    fx["bowl_eyes"]["r"] = [fx["bowl_eyes"]["r"][0] + dx, fx["bowl_eyes"]["r"][1] + dy]
    dx, dy, _ = off["poster"]
    fx["sparkles"] = [[p[0] + dx, p[1] + dy, p[2]] for p in fx["sparkles"]]
    return fx, off


def build(case, src_dir, root, preview=None):
    cfg = SCENE[case]
    rgb = np.asarray(Image.open(os.path.join(src_dir, f"{case}_clinic_room.png")).convert("RGB"))
    room1 = np.asarray(Image.open(os.path.join(src_dir, "1_clinic_room.png")).convert("RGB"))
    H, W = rgb.shape[:2]
    a = rgb.astype(np.float32)
    (lx, ly), (rx, ry) = cfg["eyes"]
    sp = math.hypot(rx - lx, ry - ly)
    mx, ey = (lx + rx) / 2, (ly + ry) / 2
    cfg.setdefault("seed", (mx, ey + 0.3 * sp))
    skin = skin_at(a, cfg["seed"], r=2)
    d = np.sqrt(((a - skin) ** 2).sum(-1))
    win = np.zeros((H, W), bool)
    win[int(ey - 1.6 * sp):int(ey + 2 * sp), int(mx - 1.6 * sp):int(mx + 1.6 * sp)] = True
    sd = np.zeros((H, W), bool); sd[int(cfg["seed"][1]), int(cfg["seed"][0])] = True
    face = flood(sd, (d < cfg.get("skin_tol", 45)) & win)
    kit = FaceKit(a, cfg, face)

    # plate: the painted face with its features wiped, alpha only where something was wiped
    clean, erased = kit.plate(a)
    soft = dilate(erased, 2)
    al = np.asarray(Image.fromarray((soft * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)
    al = np.maximum(al, erased * 255.0)
    ys, xs = np.nonzero(al > 0)
    px0, py0, px1, py1 = xs.min() - 2, ys.min() - 2, xs.max() + 3, ys.max() + 3
    plate = np.dstack([clean[py0:py1, px0:px1, :3], al[py0:py1, px0:px1]])

    # faces: one box for every mood (covers the open "happy" mouth too)
    fb = [int(mx - 0.85 * sp), int(ey - 0.85 * sp), int(1.7 * sp), int(1.9 * sp)]
    out = os.path.join(root, "public", "characters", f"case{case}", "scene")
    os.makedirs(out, exist_ok=True)
    frames = {}
    for mood in ("worried", "calm", "happy"):
        frames[mood] = kit.decal(mood, fb, closed=(mood == "happy"))
        if mood != "happy":
            frames[mood + "_blink"] = kit.decal(mood, fb, closed=True)
    allm = np.zeros(frames["calm"].shape[:2], bool)
    for f in frames.values():
        allm |= f[..., 3] > 2
    ys, xs = np.nonzero(allm)
    cx0, cy0, cx1, cy1 = max(0, xs.min() - 2), max(0, ys.min() - 2), xs.max() + 3, ys.max() + 3
    for name, f in frames.items():
        save_webp(f[cy0:cy1, cx0:cx1], os.path.join(out, f"face_{name}.webp"), q=95)
    save_webp(plate, os.path.join(out, "plate.webp"), q=96)

    fx, off = effects_for(room1, rgb) if case != 1 else (C1_EFFECTS, {})
    for k, (dx, dy, s) in off.items():
        print(f"  {k}: offset ({dx},{dy}) score {s:.2f}")
        if s < 0.5:
            print(f"  WARNING: weak match for {k}")
    meta = {
        "src": f"/characters/case{case}/scene",
        "size": [W, H],
        "plate": [int(px0), int(py0), int(px1 - px0), int(py1 - py0)],
        "face": [int(fb[0] + cx0), int(fb[1] + cy0), int(cx1 - cx0), int(cy1 - cy0)],
        "moods": ["worried", "calm", "happy"],
        "sweat": [round(float(mx - 0.92 * sp), 1), round(float(ey - 0.3 * sp), 1), -8.3],  # temple, like case 1
        "effects": fx,
    }
    with open(os.path.join(root, "lib", "scenes", f"case{case}_clinic.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(meta, f, indent=2)
        f.write("\n")
    print(case, json.dumps({k: meta[k] for k in ("size", "plate", "face")}))

    if preview:
        x0, y0 = int(mx - 2 * sp), int(ey - 1.5 * sp)
        crop = (x0, y0, x0 + int(4 * sp), y0 + int(3.4 * sp))
        tiles = [Image.fromarray(rgb).crop(crop)]
        base = Image.fromarray(rgb).convert("RGBA")
        base.alpha_composite(Image.open(os.path.join(out, "plate.webp")).convert("RGBA"), (int(px0), int(py0)))
        tiles.append(base.crop(crop))
        for name in ("worried", "worried_blink", "calm", "happy"):
            t = base.copy()
            t.alpha_composite(Image.open(os.path.join(out, f"face_{name}.webp")).convert("RGBA"), (meta["face"][0], meta["face"][1]))
            tiles.append(t.crop(crop))
        tw, th = tiles[0].size
        sheet = Image.new("RGB", (tw * len(tiles), th))
        for i, t in enumerate(tiles):
            sheet.paste(t.convert("RGB"), (i * tw, 0))
        sheet.resize((tw * len(tiles) * 2, th * 2), Image.LANCZOS).save(preview)


def main():
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--case", type=int, nargs="+", default=sorted(SCENE))
    ap.add_argument("--preview")
    args = ap.parse_args()
    for c in args.case:
        build(c, args.src, root, args.preview.replace("#", str(c)) if args.preview else None)


if __name__ == "__main__":
    main()
