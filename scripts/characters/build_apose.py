"""
Cut a case's full-body A-pose art (generated to match its patient portrait, white background)
into the 2D cutout puppet used by components/game/Character2D.jsx, the same way case 1 is
made (scripts/build_puppet.py on case 1's A-pose).

Layers (back to front): arm_l, arm_r, body (torso, neck, legs), head (hair, ears, face),
face_<mood>. No leg layers (the game never walks a patient). The arms are cut at the
shoulder with a vertical line above the armpit and along the gap below it; the part of a
sleeve the hair hides is filled in (and outlined) so a raised arm shows no hole.

  py -I scripts/characters/build_apose.py --src <folder with <id>_full.png> --case 2 [--preview out#.png]

Output: public/characters/case<id>/puppet/{arm_l,arm_r,body,head,face_<mood>}.webp,
        lib/puppets/case<id>.json
Needs Pillow + numpy.
"""
import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import bg_holes, components, dilate, erode, figure_alpha, flood, grow, lum, save_webp  # noqa: E402
from faces import FaceKit, harmonic_fill, skin_at  # noqa: E402
from cases import APOSE, MOODS_PUPPET  # noqa: E402


def runs(row, min_gap=6):
    """Solid runs of a boolean row; gaps narrower than min_gap are bridged."""
    d = np.diff(np.r_[0, row.astype(np.int8), 0])
    st, en = list(np.nonzero(d == 1)[0]), list(np.nonzero(d == -1)[0])
    out = []
    for s, e in zip(st, en):
        if out and s - out[-1][1] < min_gap:
            out[-1][1] = e
        else:
            out.append([s, e])
    return out


def poly(points, shape):
    im = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(im).polygon([tuple(map(float, p)) for p in points], fill=255)
    return np.asarray(im) > 0


def arm_masks(fig, head_m, y_neck, side, sp, cx):
    """One arm: (mask, cut x, armpit y, pivot, fill polygon or None). side -1 = left of image."""
    H, W = fig.shape
    gy, gx = np.mgrid[0:H, 0:W]

    def split(r):  # the arm run, if this row has a gap between the arm and the torso on this side
        if len(r) < 2:
            return None
        if side < 0:
            return r[0] if r[1][0] < cx and r[0][1] < cx - 0.6 * sp else None
        return r[-1] if r[-2][1] > cx and r[-1][0] > cx + 0.6 * sp else None

    y_ap = None
    for y in range(int(y_neck + 0.8 * sp), H):
        if split(runs(fig[y])) is not None:
            y_ap = y
            break
    assert y_ap is not None, "no armpit found"
    r = runs(fig[y_ap])
    x_cut = r[1][0] if side < 0 else r[-2][1]   # torso's outer edge where the gap opens
    arm = np.zeros((H, W), bool)
    # above the armpit: everything outside the cut line, below the neck, not head
    above = (gy >= y_neck) & (gy < y_ap) & ((gx < x_cut) if side < 0 else (gx >= x_cut))
    arm |= above & fig & ~head_m
    # below: the outermost run while the arm is separate from the torso
    edge_pts = []
    for y in range(y_ap, H):
        run = split(runs(fig[y]))
        if run is None:
            break
        s, e = run
        arm[y, s:e] = fig[y, s:e]
        edge_pts.append((y, s if side < 0 else e))
    arm &= ~head_m
    # keep the main piece (stray hair-strand ends inside the cut)
    lab, comps = components(arm, 1)
    k = max(comps, key=lambda c: c[1])[0]
    arm = lab == k
    # outer sleeve line just below the armpit, extended up under the hair to the cut line
    pts = np.array([p for p in edge_pts[: int(0.45 * sp)]], np.float32)
    fill_poly = None
    if len(pts) > 5:
        a_, b_ = np.polyfit(pts[:, 0], pts[:, 1], 1)       # x = a*y + b
        if abs(a_) > 1e-3:
            y_apex = (x_cut - b_) / a_
            y_apex = max(y_neck, min(y_apex, y_ap))
            fill_poly = [(x_cut, y_apex), (x_cut, y_ap), (a_ * y_ap + b_, y_ap)]
    pivot = (float(x_cut), float(y_neck + 0.37 * (y_ap - y_neck)))
    return arm, int(x_cut), int(y_ap), pivot, fill_poly


def ink_band(rgba, region, outside, ink, w=3.0):
    """Paint an outline of width w inside `region` along its border with `outside`."""
    rgb = rgba[..., :3].astype(np.float32)
    dist = np.full(region.shape, 99, np.int32)
    cur = dilate(outside, 1) & region
    seen = cur.copy()
    for k in range(1, int(math.ceil(w)) + 2):
        dist[cur] = k
        nxt = dilate(cur, 1) & region & ~seen
        seen |= nxt
        cur = nxt
    band = np.clip(w + 0.5 - dist, 0, 1).astype(np.float32)
    rgb = rgb * (1 - band[..., None]) + np.array(ink, np.float32) * band[..., None]
    out = rgba.copy()
    out[..., :3] = rgb
    return out


def build(case, src_dir, root, preview=None):
    cfg = APOSE[case]
    rgb0 = np.asarray(Image.open(os.path.join(src_dir, f"{case}_full.png")).convert("RGB"))
    H, W = rgb0.shape[:2]
    a = rgb0.astype(np.float32)
    L = lum(a)
    gy, gx = np.mgrid[0:H, 0:W]
    border = np.zeros((H, W), bool); border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    nw = (255 - a.min(-1)) < 14
    fig0 = ~flood(border & nw, nw)

    (lx, ly), (rx, ry) = cfg["eyes"]
    sp = math.hypot(rx - lx, ry - ly)
    mx, ey = (lx + rx) / 2, (ly + ry) / 2
    seed = cfg.get("seed", (mx, ey + 0.3 * sp))
    cfg["seed"] = seed
    skin = skin_at(a, seed)
    dskin = np.sqrt(((a - skin) ** 2).sum(-1))
    sd = np.zeros((H, W), bool); sd[int(seed[1]), int(seed[0])] = True
    face = flood(sd, (dskin < cfg.get("skin_tol", 45)) & fig0 & (gy < ey + 1.4 * sp))
    face_full = ~grow(border, ~face)
    hair_rgb = np.array(cfg["hair_rgb"], np.float32).reshape(-1, 3)
    dh = np.min([np.sqrt(((a - c) ** 2).sum(-1)) for c in hair_rgb], axis=0)
    bluish = a[..., 2] - a[..., 0] > 12
    hairish = fig0 & (dh < cfg.get("hair_tol", 60)) & ~face_full & ~bluish

    holes = bg_holes(a, hairish, face_full)
    for hx_, hy_ in cfg.get("holes", []):
        sd2 = np.zeros((H, W), bool); sd2[hy_, hx_] = True
        holes |= flood(sd2, (255 - a.min(-1)) < 20)
    rgba, fig, bg = figure_alpha(rgb0, extra_bg=holes)
    alpha = rgba[..., 3]
    hairish &= fig
    jaw_ink = dilate(face_full, 6) & fig & (L < skin.mean() - 45) & (gy > ey) & (gy < ey + 1.5 * sp)

    # ---- head: above the cut + face + hair hanging below it (and that hair's outline)
    y_cut = ey + cfg.get("cut", 0.6) * sp
    top = fig & (gy < y_cut)
    below = (gy >= y_cut) & (gy < y_cut + cfg.get("hair_drop", 0) * sp)
    hair_low = np.zeros((H, W), bool)
    if cfg.get("hair_drop", 0) > 0:
        core = erode(hairish, 3)
        core_low = grow(top & core, core | top) & below
        hair_low = dilate(core_low, 6) & fig & (hairish | (L < 120)) & ~face_full & below & ~bluish
        hair_low = erode(dilate(hair_low, 4), 4) & fig & ~face_full & ~bluish
    head_m = top | (face_full & fig) | jaw_ink | hair_low
    head_m = erode(dilate(head_m, 1), 1) & fig
    lab, comps = components(head_m, 1)
    head_m = lab == max(comps, key=lambda c: c[1])[0]
    chin = int(np.nonzero(face_full.any(1))[0].max())
    y_neck = chin + 0.05 * sp

    # ---- arms
    arms = {}
    for name, side in (("arm_l", -1), ("arm_r", 1)):
        arms[name] = arm_masks(fig, head_m, y_neck, side, sp, mx)
    arm_any = arms["arm_l"][0] | arms["arm_r"][0]
    body_m = fig & ~head_m & ~arm_any
    # the region outside each cut line above the armpit belongs to the arm, never the body
    for name, side in (("arm_l", -1), ("arm_r", 1)):
        _, x_cut, y_ap, _, _ = arms[name]
        out_side = (gx < x_cut) if side < 0 else (gx >= x_cut)
        body_m &= ~(out_side & (gy >= y_neck) & (gy < y_ap))
    lab, comps = components(body_m, 1)
    keep = np.zeros_like(body_m)
    for k, sz, bb, ce in comps:
        if sz > 1500:
            keep |= lab == k
    head_m |= body_m & ~keep & (gy < y_neck + sp)   # specks by the hair go with the head
    body_m = keep
    if os.environ.get("DEBUG_MASKS"):
        dbg = np.zeros((H, W, 3), np.uint8)
        dbg[body_m] = (60, 160, 255); dbg[head_m] = (255, 120, 60); dbg[holes] = (255, 255, 0)
        dbg[arms["arm_l"][0]] = (80, 220, 80); dbg[arms["arm_r"][0]] = (220, 80, 220)
        Image.fromarray(dbg).save(os.environ["DEBUG_MASKS"].replace("#", str(case)))

    ink = cfg.get("ink", (45, 38, 38))
    clean_all = (alpha > 250) & (L > 70)

    def layer(mask):
        o = rgba.copy()
        o[..., 3] = np.where(mask, alpha, 0)
        return o

    # ---- body: fill what the head hides near the shoulders / neck (nod, tilt)
    body = layer(body_m)
    D = int(0.3 * sp)
    tgt = head_m & dilate(body_m, D) & (gy >= y_cut) & ~dilate(bg, 4) & ~arm_any
    for name, side in (("arm_l", -1), ("arm_r", 1)):
        _, x_cut, y_ap, _, _ = arms[name]
        tgt &= ~(((gx < x_cut) if side < 0 else (gx >= x_cut)))
    body = harmonic_fill(body, erode(body_m & clean_all, 2), tgt, iters=250)
    body[..., 3] = np.where(tgt, 255, body[..., 3])

    # ---- arms: fill the sleeve under the hair, then outline that filled part
    out_layers = {}
    for name, side in (("arm_l", -1), ("arm_r", 1)):
        m, x_cut, y_ap, pivot, fpoly = arms[name]
        arr = layer(m)
        if fpoly is not None:
            pm = poly(fpoly, (H, W))
            # round off the top a little and keep it outside the cut line
            pm = dilate(pm, max(1, int(0.04 * sp))) & ((gx < x_cut) if side < 0 else (gx >= x_cut)) & (gy < y_ap + 2)
            tgt = pm & ~m & head_m          # only what the hair hides
            if tgt.sum() > 20:
                arr = harmonic_fill(arr, erode(m & clean_all, 2), tgt, iters=250)
                arr[..., 3] = np.where(tgt, 255, arr[..., 3])
                full = m | tgt
                # outline on the filled part only, against the outside (not the cut side)
                cut_side = (gx >= x_cut - 1) if side < 0 else (gx <= x_cut)
                outside = ~full & ~cut_side
                arr = ink_band(arr, tgt, outside, ink, w=cfg.get("line_px", 3.0))
        out_layers[name] = arr

    # ---- head: soft 1px seam where it meets the body
    head = rgba.copy()
    hal = np.where(head_m, alpha, 0).astype(np.float32)
    hal[head_m & dilate(body_m, 1)] *= 0.6
    head[..., 3] = hal

    # ---- face: erase features, one decal per mood
    face_ok = face | erode(face_full, 2)
    kit = FaceKit(a, cfg, face_ok)
    head, _ = kit.plate(head)
    ys, xs = np.nonzero(face_full)
    fb = [max(0, int(xs.min()) - 10), max(0, int(ys.min()) - 10), int(xs.max() - xs.min()) + 20, int(ys.max() - ys.min()) + 20]
    decals = {m: kit.decal(m, fb) for m in MOODS_PUPPET}

    # ---- frame = the figure (like case 1)
    ys, xs = np.nonzero(fig)
    frame = [int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]
    k = min(1.0, 464 / frame[2])
    out = os.path.join(root, "public", "characters", f"case{case}", "puppet")
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith(".webp"):
            os.remove(os.path.join(out, f))
    boxes = {}
    for name, arr in (("arm_l", out_layers["arm_l"]), ("arm_r", out_layers["arm_r"]), ("body", body), ("head", head)):
        m = arr[..., 3] > 0
        ys, xs = np.nonzero(m)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        save_webp(arr[y0:y1, x0:x1], os.path.join(out, name + ".webp"), q=cfg.get("q", 90), scale=k)
        boxes[name] = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]
    allm = np.zeros(decals["calm"].shape[:2], bool)
    for d in decals.values():
        allm |= d[..., 3] > 2
    ys, xs = np.nonzero(allm)
    cx0, cy0, cx1, cy1 = max(0, xs.min() - 3), max(0, ys.min() - 3), xs.max() + 4, ys.max() + 4
    for m, d in decals.items():
        save_webp(d[cy0:cy1, cx0:cx1], os.path.join(out, f"face_{m}.webp"), q=95, scale=k)
    face_box = [int(fb[0]) + int(cx0), int(fb[1]) + int(cy0), int(cx1 - cx0), int(cy1 - cy0)]
    # round head crops are tuned on case 1 (chin 0.60 frame widths below the frame top)
    head_fit = float(np.clip(0.60 / ((chin - frame[1]) / frame[2]), 0.5, 1))
    meta = {
        "src": f"/characters/case{case}/puppet",
        "headFit": round(head_fit, 3),
        "frame": frame,
        "layers": boxes,
        "pivots": {
            "neck": [round(float(mx), 1), round(float(y_neck), 1)],
            "arm_l": [round(v, 1) for v in arms["arm_l"][3]],
            "arm_r": [round(v, 1) for v in arms["arm_r"][3]],
        },
        "face": {"box": face_box, "moods": MOODS_PUPPET},
        "eyes": [[round(float(x), 1), round(float(y), 1)] for x, y in cfg["eyes"]],
        "sweat": [round(float(v), 1) for v in (mx - 0.95 * sp, ey - 0.55 * sp, 0.16 * sp, 0.22 * sp)],
        "thought": [round(float(v), 1) for v in (mx + 0.9 * sp, ey - 1.9 * sp, 1.25 * sp, 0.83 * sp)],
    }
    with open(os.path.join(root, "lib", "puppets", f"case{case}.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(meta, f, indent=2)
        f.write("\n")
    print(case, json.dumps({k_: meta[k_] for k_ in ("headFit", "frame", "layers", "pivots")}))

    if preview:
        # rest pose, both arms raised (cheer, ~120 deg), calm + worried faces
        def piece(n):
            return Image.open(os.path.join(out, n + ".webp")).convert("RGBA").resize((boxes[n][2], boxes[n][3]), Image.LANCZOS)

        def compose(angle, mood):
            cv = Image.new("RGBA", (W, H), (190, 196, 206, 255))
            for n, s in (("arm_l", 1), ("arm_r", -1)):
                im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
                im.alpha_composite(piece(n), tuple(boxes[n][:2]))
                px, py = meta["pivots"][n]
                im = im.rotate(-s * angle, center=(px, py), resample=Image.BICUBIC)  # css rotate(+) = clockwise
                cv.alpha_composite(im)
            cv.alpha_composite(piece("body"), tuple(boxes["body"][:2]))
            cv.alpha_composite(piece("head"), tuple(boxes["head"][:2]))
            fi = Image.open(os.path.join(out, f"face_{mood}.webp")).convert("RGBA").resize((face_box[2], face_box[3]), Image.LANCZOS)
            cv.alpha_composite(fi, tuple(face_box[:2]))
            return cv.crop((frame[0] - 20, frame[1] - 20, frame[0] + frame[2] + 20, frame[1] + frame[3] + 20))
        tiles = [compose(0, "calm"), compose(120, "happy"), compose(-18, "worried")]
        sw = sum(t.width for t in tiles)
        sheet = Image.new("RGB", (sw, tiles[0].height), (190, 196, 206))
        x = 0
        for t in tiles:
            sheet.paste(t.convert("RGB"), (x, 0)); x += t.width
        sheet.save(preview)
    return meta


def main():
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--case", type=int, nargs="+", default=sorted(APOSE))
    ap.add_argument("--preview")
    args = ap.parse_args()
    for c in args.case:
        pv = args.preview.replace("#", str(c)) if args.preview else None
        build(c, args.src, root, pv)


if __name__ == "__main__":
    main()
