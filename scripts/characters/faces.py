"""Face features: find them, erase them from the art, and draw them again for each mood.

Every mood decal is built from the character's OWN eyes and brows (cut from the art, brows
tilted per mood); mouths and closed eyes are drawn as tapered ink strokes in the character's
own line colour, so all moods share one style. Drawn at 4x and downsampled (smooth AA)."""
import math

import numpy as np
from PIL import Image, ImageDraw

from kit import components, dilate, erode, flood, grow, lum

SS = 4  # supersampling for drawn strokes


def harmonic_fill(rgb, known, target, iters=400):
    """Fill target pixels from known neighbours (nearest spread, then Laplace smoothing)."""
    ys, xs = np.nonzero(target)
    if not len(ys):
        return rgb
    m = 6
    y0, y1 = max(0, ys.min() - m), min(rgb.shape[0], ys.max() + m + 1)
    x0, x1 = max(0, xs.min() - m), min(rgb.shape[1], xs.max() + m + 1)
    sub = rgb[y0:y1, x0:x1, :3].astype(np.float32).copy()
    have = known[y0:y1, x0:x1] & ~target[y0:y1, x0:x1]
    t = target[y0:y1, x0:x1]
    todo = t & ~have
    for _ in range(300):
        if not todo.any():
            break
        acc = np.zeros_like(sub); cnt = np.zeros(t.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            acc += np.roll(sub * have[..., None], (dy, dx), (0, 1)); cnt += np.roll(have, (dy, dx), (0, 1))
        new = todo & (cnt > 0)
        sub[new] = acc[new] / cnt[new][:, None]
        have |= new; todo &= ~new
    w = have.astype(np.float32)
    for _ in range(iters):
        acc = np.zeros_like(sub); cnt = np.zeros_like(w)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(sub * w[..., None], (dy, dx), (0, 1)); cnt += np.roll(w, (dy, dx), (0, 1))
        ok = t & (cnt > 0)
        sub[ok] = acc[ok] / cnt[ok][:, None]
    out = rgb.copy()
    reg = out[y0:y1, x0:x1]
    reg[..., :3] = np.where(t[..., None], sub, reg[..., :3])
    return out


def skin_at(rgb, xy, r=4):
    x, y = int(xy[0]), int(xy[1])
    return np.median(rgb[y - r:y + r + 1, x - r:x + r + 1, :3].reshape(-1, 3).astype(np.float32), axis=0)


def cut_patch(rgb, mask, skin, ink):
    """RGBA patch of a feature: solid inside, edge ring un-blended from the skin behind it."""
    a = rgb[..., :3].astype(np.float32)
    core = erode(mask, 1)
    ring = mask & ~core
    d_ink = max(np.linalg.norm(ink - skin), 1)
    # alpha from projection of (c - skin) on (ink - skin)
    proj = ((a - skin) @ (ink - skin)) / (d_ink ** 2)
    al = np.clip(proj, 0, 1)
    alpha = np.zeros(mask.shape, np.float32)
    alpha[core] = 1
    alpha[ring] = al[ring]
    col = a.copy()
    safe = np.maximum(alpha, 1e-3)[..., None]
    col = np.where(ring[..., None], np.clip((a - (1 - safe) * skin) / safe, 0, 255), col)
    return np.dstack([col, alpha * 255])


def feature_mask(rgb, box, skin, face_ok, thr=38, grow_px=2, pick=None, best=False, reach=None):
    """Non-skin components inside box (x0,y0,x1,y1) that sit on the face (not hair)."""
    a = rgb[..., :3].astype(np.float32)
    d = np.sqrt(((a - skin) ** 2).sum(-1))
    H, W = d.shape
    x0, y0, x1, y1 = [int(round(v)) for v in box]
    win = np.zeros((H, W), bool); win[max(0, y0):y1, max(0, x0):x1] = True
    m = (d > thr) & win
    lab, comps = components(m, 6)
    keep = np.zeros_like(m)
    chosen = []
    for k, sz, bb, ce in comps:
        c = lab == k
        ring = dilate(c, 3) & ~c
        on_face = (face_ok[ring].mean() if ring.any() else 0)
        if on_face < 0.45:
            continue
        if pick and not pick(sz, bb, ce):
            continue
        chosen.append((bb[2] - bb[0], c))
    if best and chosen:
        chosen = [max(chosen, key=lambda t: t[0])]
    for _, c in chosen:
        keep |= c
    if reach:  # never reach into hair: only pixels close to the face skin
        keep &= dilate(face_ok, reach)
    soft = (d > 12) & win & dilate(keep, grow_px + 2)
    if reach:
        soft &= dilate(face_ok, 2)
    return dilate(keep, grow_px) | soft, keep


# ---------------------------------------------------------------- strokes

def _canvas(w, h):
    return Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))


def _down(im):
    w, h = im.size
    return np.asarray(im.resize((w // SS, h // SS), Image.LANCZOS)).astype(np.float32)


def stroke(draw, pts, width, color, taper=0.55):
    """Tapered ink stroke through pts (already in SS pixels). width = max width in SS px."""
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        t = i / max(n - 1, 1)
        k = 1 - taper * (abs(t - 0.5) * 2) ** 1.6
        r = max(width * k / 2, 0.6 * SS)
        draw.ellipse((x - r, y - r, x + r, y + r), fill=color)


def qcurve(p0, c, p1, n=60):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]) for t in np.linspace(0, 1, n)]


def rotate_pts(pts, ang, cx, cy):
    ca, sa = math.cos(ang), math.sin(ang)
    return [(cx + (x - cx) * ca - (y - cy) * sa, cy + (x - cx) * sa + (y - cy) * ca) for x, y in pts]


# ---------------------------------------------------------------- the kit

def _border(m):
    b = np.zeros_like(m)
    b[0, :] = b[-1, :] = b[:, 0] = b[:, -1] = True
    return b


class FaceKit:
    """Everything about one painted face. Coordinates in source pixels.

    cfg keys: eyes [(x,y),(x,y)], seed (skin xy), tilt (deg, roll of the face, + = clockwise),
              brow_tilt (deg, inner end up in the source), mouth_keep {mood: True} to reuse
              the painted mouth, extras {mood: [mask names]}, scale (1 = puppet art)."""

    def __init__(self, rgb, cfg, face_ok):
        self.rgb = rgb
        self.cfg = cfg
        (lx, ly), (rx, ry) = cfg["eyes"]
        self.sp = math.hypot(rx - lx, ry - ly)
        self.roll = math.atan2(ry - ly, rx - lx)
        self.mx, self.ey = (lx + rx) / 2, (ly + ry) / 2
        self.skin = skin_at(rgb, cfg["seed"])
        self.face_ok = face_ok
        sp = self.sp
        a = rgb[..., :3].astype(np.float32)
        Lm = lum(a)

        def local(u, v):  # face-aligned units (eye spacing) -> pixels
            c, s = math.cos(self.roll), math.sin(self.roll)
            return (self.mx + (u * c - v * s) * sp, self.ey + (u * s + v * c) * sp)
        self.local = local

        def box(u0, v0, u1, v1):
            pts = [local(u0, v0), local(u1, v0), local(u0, v1), local(u1, v1)]
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            return (min(xs), min(ys), max(xs), max(ys))

        ex = cfg.get("eye_box", (0.2, 0.22))
        self.masks = {}
        self.cores = {}
        for i, (x, y) in enumerate(cfg["eyes"]):
            win = np.zeros(Lm.shape, bool)
            win[int(y - ex[1] * sp):int(y + ex[1] * sp), int(x - ex[0] * sp):int(x + ex[0] * sp)] = True
            lab, comps = components((Lm < 110) & win, 8)
            core = np.zeros_like(win)
            if comps:
                k = max(comps, key=lambda c: c[1])[0]
                core = lab == k
                core = ~grow(_border(core), ~core)  # fill the highlight hole
            d = np.sqrt(((a - self.skin) ** 2).sum(-1))
            self.cores[f"eye{i}"] = core
            self.masks[f"eye{i}"] = dilate(core, 1) | ((d > 12) & dilate(core, 3))
        bb = cfg.get("brow_box", (-0.05, -0.85, 0.5, -0.2))  # u from eye centre (outer->inner mirrored), v
        for i, side in enumerate((-1, 1)):
            ux = [side * 0.5 + side * -bb[0], side * 0.5 + side * -bb[2]]
            # u range around each eye: eye at u = side*0.5
            u0, u1 = sorted([side * 0.5 - 0.46, side * 0.5 + 0.46])
            b = box(u0, bb[1], u1, bb[3])
            self.masks[f"brow{i}"], self.cores[f"brow{i}"] = feature_mask(
                rgb, b, self.skin, face_ok, thr=cfg.get("brow_thr", 55), grow_px=1, reach=max(4, int(0.14 * sp)),
                pick=lambda sz, bb_, ce: sz > 30 and (bb_[2] - bb_[0]) > 0.18 * sp)
        mb = cfg.get("mouth_box", (-0.42, 0.52, 0.42, 1.2))
        self.masks["mouth"], self.cores["mouth"] = feature_mask(
            rgb, box(*mb), self.skin, face_ok, thr=cfg.get("mouth_thr", 40), grow_px=2, best=True,
            pick=lambda sz, bb_, ce: (bb_[2] - bb_[0]) > 0.12 * sp)
        for name, b in cfg.get("extra_boxes", {}).items():  # tears, sweat: (u0,v0,u1,v1)
            # tears / sweat: light blue drops only (never the jaw line or an ear inside the box)
            self.masks[name], self.cores[name] = feature_mask(
                rgb, box(*b), self.skin, face_ok | ~face_ok, thr=25, grow_px=2,
                pick=lambda sz, bb_, ce: self._bluish(bb_))
        for name in cfg.get("no_erase", []):
            self.masks.pop(name, None)

        # line colour: darkest part of the eyes
        e = self.cores["eye0"] | self.cores["eye1"]
        self.ink = np.percentile(a[e], 10, axis=0) if e.any() else np.array([30, 25, 25], np.float32)
        m = self.cores["mouth"]
        self.mouth_ink = np.percentile(a[m], 15, axis=0) if m.any() else self.ink * 1.0
        ys, xs = np.nonzero(m)
        if len(xs):
            self.mouth_c = ((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2)
            self.mouth_w = xs.max() - xs.min()
        else:
            self.mouth_c, self.mouth_w = local(0, 0.8), 0.3 * sp
        # stroke weight: the eye-line thickness in this art
        self.line = cfg.get("line", 0.042) * sp

    def _bluish(self, bb):
        """Tear / sweat drop: light and cool (much less red than the skin)."""
        x0, y0, x1, y1 = bb
        p = self.rgb[y0:y1 + 1, x0:x1 + 1, :3].reshape(-1, 3).astype(np.float32)
        p = p[np.sqrt(((p - self.skin) ** 2).sum(-1)) > 25]
        if not len(p):
            return False
        m = p.mean(0)
        return m @ np.array([0.299, 0.587, 0.114]) > 120 and (m[1] + m[2]) / 2 - m[0] > -15

    # ---- erase every listed feature, return clean rgb
    def plate(self, rgb):
        tgt = np.zeros(rgb.shape[:2], bool)
        for m in self.masks.values():
            tgt |= m
        known = ~tgt
        return harmonic_fill(rgb, known, tgt), tgt

    def patch(self, name):
        m = self.masks[name]
        core = self.cores[name]
        ink = np.percentile(self.rgb[..., :3][core].astype(np.float32), 10, axis=0) if core.any() else self.ink
        return cut_patch(self.rgb, m, self.skin, ink)

    # ---- draw one mood: returns float RGBA the size of `bounds` (x0,y0,w,h) in source px
    def decal(self, mood, bounds, closed=None):
        x0, y0, w, h = bounds
        cv = np.zeros((h, w, 4), np.float32)

        def put_img(arr):  # straight-alpha "over", arr already in the bounds frame
            a = arr[..., 3:4] / 255
            b = cv[..., 3:4] / 255
            oa = a + b * (1 - a)
            cv[..., :3] = np.where(oa > 0, (arr[..., :3] * a + cv[..., :3] * b * (1 - a)) / np.maximum(oa, 1e-6), 0)
            cv[..., 3:4] = oa * 255

        def put(p):  # a full-size source-pixel RGBA patch
            put_img(p[y0:y0 + h, x0:x0 + w])

        cfg = self.cfg
        sp = self.sp
        if closed is None:
            closed = mood in ("blink", "happy")
        lid = "happy" if mood == "happy" else "blink"
        # eyes
        if not closed:
            for i in (0, 1):
                put(self.patch(f"eye{i}"))
        else:
            im = _canvas(w, h); dr = ImageDraw.Draw(im)
            col = tuple(int(c) for c in self.ink) + (255,)
            for i, (ex, ey) in enumerate(cfg["eyes"]):
                hw = 0.105 * sp
                if lid == "blink":   # flat lid line, a touch curved
                    pts = qcurve((ex - hw, ey + 0.02 * sp), (ex, ey + 0.07 * sp), (ex + hw, ey + 0.02 * sp))
                else:                 # happy ^ ^
                    pts = qcurve((ex - hw, ey + 0.05 * sp), (ex, ey - 0.09 * sp), (ex + hw, ey + 0.05 * sp))
                pts = rotate_pts(pts, self.roll, ex, ey)
                stroke(dr, [((x - x0) * SS, (y - y0) * SS) for x, y in pts], self.line * 1.25 * SS, col, taper=0.5)
            put_img(_down(im))
        # brows: own brows, tilted per mood
        want = {"calm": 0, "blink": 0, "happy": 2, "worried": 16, "sad": 12}[mood]
        lift = {"calm": 0, "blink": 0, "happy": -0.05, "worried": -0.02, "sad": 0.0}[mood]
        base = cfg.get("brow_tilt", 0)
        for i in (0, 1):
            name = f"brow{i}"
            if name not in self.cores or not self.cores[name].any():
                continue
            p = self.patch(name)
            ys, xs = np.nonzero(self.masks[name])
            cx, cy = xs.mean(), ys.mean()
            ang = (want - base) * (1 if i == 0 else -1)  # left brow: inner (right) end up = CCW
            im = Image.fromarray(np.clip(p, 0, 255).astype(np.uint8), "RGBA")
            # premultiplied rotate avoids dark fringes
            im = im.rotate(ang, resample=Image.BICUBIC, center=(cx, cy),
                           translate=(0, lift * sp))
            put(np.asarray(im).astype(np.float32))
        # mouth
        keep = cfg.get("mouth_keep", {})
        if keep.get(mood):
            put(self.patch("mouth"))
        else:
            put_img(self.draw_mouth(mood, bounds))
        for name in cfg.get("extras", {}).get(mood, []):
            put(self.patch(name))
        return cv

    def draw_mouth(self, mood, bounds):
        x0, y0, w, h = bounds
        im = _canvas(w, h); dr = ImageDraw.Draw(im)
        sp = self.sp
        cx, cy = self.mouth_c
        cy += self.cfg.get("mouth_dy", 0) * sp
        mw = float(np.clip(self.mouth_w, 0.24 * sp, 0.4 * sp))
        col = tuple(int(c) for c in self.mouth_ink) + (255,)
        lw = self.line * 0.95
        P = lambda pts: [((x - x0) * SS, (y - y0) * SS) for x, y in rotate_pts(pts, self.roll, cx, cy)]
        if mood in ("calm", "blink"):
            hw = mw * 0.36
            stroke(dr, P(qcurve((cx - hw, cy - 0.02 * sp), (cx, cy + 0.075 * sp), (cx + hw, cy - 0.02 * sp))), lw * SS, col)
        elif mood == "sad":
            hw = mw * 0.28
            stroke(dr, P(qcurve((cx - hw, cy + 0.03 * sp), (cx, cy - 0.06 * sp), (cx + hw, cy + 0.03 * sp))), lw * SS, col)
        elif mood == "worried":
            hw = mw * 0.42
            n = 120
            pts = [(cx - hw + 2 * hw * t, cy + 0.022 * sp * math.sin(t * math.pi * 6 + math.pi / 2) * (0.6 + 0.4 * math.sin(t * math.pi)))
                   for t in np.linspace(0, 1, n)]
            stroke(dr, P(pts), lw * 0.85 * SS, col, taper=0.45)
        elif mood == "happy":
            hw = mw * 0.5
            top = qcurve((cx - hw, cy - 0.04 * sp), (cx, cy - 0.01 * sp), (cx + hw, cy - 0.04 * sp), 40)
            bot = qcurve((cx + hw, cy - 0.04 * sp), (cx, cy + 0.34 * sp), (cx - hw, cy - 0.04 * sp), 60)
            poly = P(top + bot)
            fill = tuple(int(v) for v in self.cfg.get("mouth_fill", (214, 98, 92))) + (255,)
            dr.polygon(poly, fill=fill)
            # tongue: lighter lower half, clipped to the mouth
            tg = _canvas(w, h); td = ImageDraw.Draw(tg)
            tc = (cx, cy + 0.2 * sp)
            r = hw * 0.62
            td.ellipse(((tc[0] - x0 - r) * SS, (tc[1] - y0 - r * 0.55) * SS, (tc[0] - x0 + r) * SS, (tc[1] - y0 + r * 0.75) * SS),
                       fill=(240, 150, 140, 255))
            mask = Image.new("L", im.size, 0); ImageDraw.Draw(mask).polygon(poly, fill=255)
            im.paste(tg, (0, 0), Image.fromarray(np.minimum(np.asarray(tg)[..., 3], np.asarray(mask))))
            ol = poly + [poly[0]]
            stroke(dr, ol, lw * 0.9 * SS, col, taper=0.0)
        return _down(im)
