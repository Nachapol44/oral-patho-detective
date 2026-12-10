"""
Cut a case's patient portrait (Supabase image/patient/<id>_patient.png, head + shoulders on
white) into the 2D bust puppet used by components/game/Character2D.jsx.

Layers (back to front): body (shoulders, arms, neck), head (hair, ears, face), face_<mood>.
The art has no separate arms, so the arms stay part of the body (poses move the head and the
whole figure; the arm keyframes have nothing to move). Only the moods the game shows are made.

  py -I scripts/characters/build_bust.py --src <folder with <id>_patient.png> --case 2 [--preview out.png]

Output: public/characters/case<id>/puppet/{body,head,face_<mood>}.webp, lib/puppets/case<id>.json
Needs Pillow + numpy.
"""
import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import bg_holes, components, dilate, erode, figure_alpha, flood, grow, lum, save_webp  # noqa: E402
from faces import FaceKit, harmonic_fill, skin_at  # noqa: E402
from cases import BUST, MOODS_PUPPET  # noqa: E402

# case 1's puppet framing (frame 464x914, head 361 wide, head top at frame top): every bust is
# framed the same way so PatientBust's crops show the same amount of each patient
C1_HEAD_FRAC = 361 / 464
C1_ASPECT = 914 / 464


def reink(rgba, cfg):
    """Bring thin / light line art up to the weight of the other patients."""
    if not cfg:
        return rgba
    rgb = rgba[..., :3].copy()
    ink = np.array(cfg.get("ink", (38, 30, 30)), np.float32)
    L = lum(rgb)
    im = Image.fromarray(np.clip(L, 0, 255).astype(np.uint8))
    lmax = np.asarray(im.filter(ImageFilter.MaxFilter(7))).astype(np.float32)
    line = np.clip((lmax - L - 25) / 70, 0, 1)                       # 0 flat colour .. 1 line
    # thicken: spread the darkest neighbour 1px, only where there is a line nearby
    mn = np.dstack([np.asarray(Image.fromarray(rgb[..., c].astype(np.uint8)).filter(ImageFilter.MinFilter(3))) for c in range(3)]).astype(np.float32)
    near = np.asarray(Image.fromarray((line * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))).astype(np.float32) / 255
    t = cfg.get("thicken", 0.7) * near
    rgb = rgb * (1 - t[..., None]) + mn * t[..., None]
    L2 = lum(rgb)
    line2 = np.clip((lmax - L2 - 25) / 70, 0, 1)
    d = cfg.get("darken", 0.6) * line2
    rgb = rgb * (1 - d[..., None]) + ink * d[..., None]
    # outer contour: a solid ink band just inside the silhouette
    a = rgba[..., 3] / 255
    m = a > 0.5
    w = cfg.get("contour", 3.0)
    dist = np.zeros(m.shape, np.float32)
    cur = m.copy()
    for k in range(1, int(math.ceil(w)) + 2):
        nxt = erode(cur, 1)
        dist[cur & ~nxt] = k
        cur = nxt
    dist[cur] = 99
    band = np.clip(w + 0.5 - dist, 0, 1)
    band = np.asarray(Image.fromarray((band * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32) / 255
    band *= m
    rgb = rgb * (1 - band[..., None]) + ink * band[..., None]
    # the anti-aliased rim (outside the solid mask) takes the ink colour too
    rim = (a > 0) & ~m
    rgb[rim] = ink
    out = rgba.copy()
    out[..., :3] = rgb
    return out


def build(case, src_dir, root, preview=None):
    cfg = BUST[case]
    rgb0 = np.asarray(Image.open(os.path.join(src_dir, f"{case}_patient.png")).convert("RGB"))
    H, W = rgb0.shape[:2]
    a = rgb0.astype(np.float32)
    L = lum(a)
    gy, gx = np.mgrid[0:H, 0:W]
    border = np.zeros((H, W), bool); border[0, :] = border[:, 0] = border[:, -1] = True  # not the bottom row
    nw = (255 - a.min(-1)) < 14
    fig0 = ~flood(border & nw, nw)

    (lx, ly), (rx, ry) = cfg["eyes"]
    sp = math.hypot(rx - lx, ry - ly)
    mx, ey = (lx + rx) / 2, (ly + ry) / 2
    seed = cfg.get("seed", (mx, ey + 0.25 * sp))
    cfg["seed"] = seed
    skin = skin_at(a, seed)
    dskin = np.sqrt(((a - skin) ** 2).sum(-1))
    sd = np.zeros((H, W), bool); sd[int(seed[1]), int(seed[0])] = True
    face = flood(sd, (dskin < cfg.get("skin_tol", 45)) & fig0)
    face_full = ~grow(border, ~face)          # face incl. its features (holes)
    hair_rgb = np.array(cfg["hair_rgb"], np.float32).reshape(-1, 3)  # one colour or a list
    dh = np.min([np.sqrt(((a - c) ** 2).sum(-1)) for c in hair_rgb], axis=0)
    hairish = fig0 & (dh < cfg.get("hair_tol", 70)) & ~face_full & ~(a[..., 2] - a[..., 0] > 12)  # never bluish (straps, shirts)

    holes = bg_holes(a, hairish, face_full)
    for hx_, hy_ in cfg.get("holes", []):  # background gaps listed by hand (ringed by outline only)
        sd2 = np.zeros((H, W), bool); sd2[hy_, hx_] = True
        holes |= flood(sd2, (255 - a.min(-1)) < 20)
    rgba, fig, bg = figure_alpha(rgb0, line_rgb=cfg.get("line_rgb"), extra_bg=holes)
    rgba = reink(rgba, cfg.get("reink"))
    alpha = rgba[..., 3]
    hairish &= fig
    jaw_ink = dilate(face_full, cfg.get("jaw_px", 7)) & fig & (L < skin.mean() - 45) & (gy > ey)

    # ---- head mask
    y_cut = ey + cfg.get("cut", 0.5) * sp
    if cfg.get("hair_exclude"):
        for (x0, y0, x1, y1) in cfg["hair_exclude"]:
            hairish[y0:y1, x0:x1] = False
    top = fig & (gy < y_cut)
    below = (gy >= y_cut) & (gy < y_cut + cfg.get("hair_drop", 0) * sp)
    bluish = a[..., 2] - a[..., 0] > 12
    hair_low = np.zeros((H, W), bool)
    if cfg.get("hair_drop", 0) > 0:
        # thick hair only (outlines are hair-coloured too, but thin: erosion drops them), connected
        # to the hair above the cut; then the hair's own outline / dark strands right next to it
        core = erode(hairish, 3)
        core_low = grow(top & core, core | top) & below
        hair_low = dilate(core_low, 6) & fig & (hairish | (L < 120)) & ~face_full & below & ~bluish
        hair_low = erode(dilate(hair_low, 4), 4) & fig & ~face_full & ~bluish
    head_m = top | (face_full & fig) | jaw_ink | hair_low
    # ears / bits below the cut that belong to the face outline
    head_m = erode(dilate(head_m, 1), 1) & fig
    # drop stray islands of the head mask (keep the largest blob)
    lab, comps = components(head_m, 1)
    big = max(comps, key=lambda c: c[1])[0]
    head_m = lab == big
    body_m = fig & ~head_m
    lab, comps = components(body_m, 1)
    keep = np.zeros_like(body_m)
    for k, sz, bb, ce in comps:
        if sz > 2000:
            keep |= lab == k
    print("  body pieces:", sorted([c[1] for c in comps], reverse=True)[:8])
    head_m |= body_m & ~keep  # tiny body specks go with the head
    body_m = keep
    if os.environ.get("DEBUG_MASKS"):
        dbg = np.zeros((H, W, 3), np.uint8)
        dbg[body_m] = (60, 160, 255); dbg[head_m] = (255, 120, 60); dbg[holes] = (255, 255, 0)
        Image.fromarray(dbg).resize((W // 2, H // 2)).save(os.environ["DEBUG_MASKS"].replace("#", str(case)))

    # ---- body layer: fill what the head covers (near the body), so nod / tilt shows no hole
    body = rgba.copy()
    body[..., 3] = np.where(body_m, alpha, 0)
    D = int(cfg.get("fill_px", 0.32) * sp)
    near_body = dilate(body_m, D)
    near_bg = dilate(bg, 5)
    tgt = head_m & near_body & ~near_bg
    clean = body_m & (L > 70) & (alpha > 250)
    clean = erode(clean, 2)
    body = harmonic_fill(body, clean, tgt, iters=250)
    body[..., 3] = np.where(tgt, 255, body[..., 3])
    # soft 1px seam on the head where it meets the body (the fill sits underneath)
    head = rgba.copy()
    hal = np.where(head_m, alpha, 0).astype(np.float32)
    seam = head_m & dilate(body_m, 1)
    hal[seam] *= 0.6
    head[..., 3] = hal

    # ---- face: erase features from the head, decals per mood
    face_ok = face | erode(face_full, 2)
    kit = FaceKit(a, cfg, face_ok)
    clean_rgb, erased = kit.plate(head)
    head = clean_rgb
    # erased area must not have been touched by re-inking: take skin-ish colours only
    ys, xs = np.nonzero(face_full)
    fb = [int(xs.min()) - 10, int(ys.min()) - 10, int(xs.max() - xs.min()) + 20, int(ys.max() - ys.min()) + 20]
    fb[1] = max(fb[1], 0); fb[0] = max(fb[0], 0)
    decals = {m: kit.decal(m, fb) for m in MOODS_PUPPET}

    # ---- frame: case 1's proportions around this head
    hy, hx = np.nonzero(head_m)
    head_w = hx.max() - hx.min() + 1
    head_top = hy.min()
    fw = head_w / C1_HEAD_FRAC
    fh = fw * C1_ASPECT
    neck_x = (hx.min() + hx.max()) / 2
    frame = [round(float(neck_x - fw / 2), 1), round(float(head_top - 2), 1), round(float(fw), 1), round(float(fh), 1)]

    # ---- save. Images are stored at case 1's size (frame ~464 px wide): the game never shows a
    # bust wider than that in device pixels. Boxes in the JSON stay in source pixels.
    k = min(1.0, 464 / frame[2])
    out = os.path.join(root, "public", "characters", f"case{case}", "puppet")
    os.makedirs(out, exist_ok=True)
    boxes = {}
    # no crop shows more than ~1.1 frame widths below the head top (polaroid 4:5 at zoom 1.1,
    # round crops at zoom 1.35 x headFit): drop the shirt below 1.3 widths, it is never seen
    y_max = int(frame[1] + 1.3 * frame[2])
    body[y_max:, :, 3] = 0
    for name, arr in (("body", body), ("head", head)):
        m = arr[..., 3] > 0
        ys, xs = np.nonzero(m)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        save_webp(arr[y0:y1, x0:x1], os.path.join(out, name + ".webp"), q=cfg.get("q", 90), scale=k)
        boxes[name] = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]
    # crop decals to their common content box
    allm = np.zeros(decals["calm"].shape[:2], bool)
    for d in decals.values():
        allm |= d[..., 3] > 2
    ys, xs = np.nonzero(allm)
    cx0, cy0, cx1, cy1 = max(0, xs.min() - 3), max(0, ys.min() - 3), xs.max() + 4, ys.max() + 4
    for m, d in decals.items():
        save_webp(d[cy0:cy1, cx0:cx1], os.path.join(out, f"face_{m}.webp"), q=95, scale=k)
    face_box = [int(fb[0]) + int(cx0), int(fb[1]) + int(cy0), int(cx1 - cx0), int(cy1 - cy0)]
    neck_y = y_cut + 0.25 * sp
    # round head crops (corner reaction, report): case 1 is chibi (chin at 0.60 of the frame
    # width below the head top); these adults have longer heads, so those crops zoom out by this
    chin = np.nonzero(face_full.any(1))[0].max()
    head_fit = float(np.clip(0.60 / ((chin - frame[1]) / frame[2]), 0.5, 1))
    meta = {
        "src": f"/characters/case{case}/puppet",
        "bust": True,
        "headFit": round(head_fit, 3),
        "frame": frame,
        "layers": boxes,
        "pivots": {"neck": [round(float(neck_x), 1), round(float(neck_y), 1)]},
        "face": {"box": face_box, "moods": MOODS_PUPPET},
        "eyes": [[round(float(x), 1), round(float(y), 1)] for x, y in cfg["eyes"]],
        "sweat": [round(float(v), 1) for v in (mx - 0.95 * sp, ey - 0.55 * sp, 0.16 * sp, 0.22 * sp)],
    }
    os.makedirs(os.path.join(root, "lib", "puppets"), exist_ok=True)
    with open(os.path.join(root, "lib", "puppets", f"case{case}.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(meta, f, indent=2)
        f.write("\n")
    print(case, json.dumps({k: meta[k] for k in ("frame", "layers", "pivots")}))

    if preview:
        sheet = Image.new("RGBA", (W * 4, H), (190, 196, 206, 255))
        sheet.alpha_composite(Image.fromarray(body.astype(np.uint8)), (0, 0))
        sheet.alpha_composite(Image.fromarray(head.astype(np.uint8)), (W, 0))
        for k, (off, mood) in enumerate(((2, "calm"), (3, "worried"))):
            x0, y0, w_, h_ = boxes["body"]
            sheet.alpha_composite(Image.open(os.path.join(out, "body.webp")).convert("RGBA"), (off * W + x0, y0))
            x0, y0, w_, h_ = boxes["head"]
            sheet.alpha_composite(Image.open(os.path.join(out, "head.webp")).convert("RGBA"), (off * W + x0, y0))
            sheet.alpha_composite(Image.open(os.path.join(out, f"face_{mood}.webp")).convert("RGBA"), (off * W + face_box[0], face_box[1]))
        sheet.convert("RGB").resize((W * 2, H // 2)).save(preview)
    return meta


def main():
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--case", type=int, nargs="+", default=sorted(BUST))
    ap.add_argument("--preview")
    args = ap.parse_args()
    for c in args.case:
        pv = args.preview.replace("#", str(c)) if args.preview else None
        build(c, args.src, root, pv)


if __name__ == "__main__":
    main()
