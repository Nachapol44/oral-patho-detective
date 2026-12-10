"""Shared image helpers for the patient puppet / scene builders (Pillow + numpy only)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


def dilate(m, n=1):
    for _ in range(n):
        o = m.copy()
        o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
        m = o
    return m


def erode(m, n=1):
    return ~dilate(~m, n)


def disk_dilate(m, r):
    """Round dilation (PIL MaxFilter on a mask is square; this is closer to round)."""
    im = Image.fromarray((m * 255).astype(np.uint8))
    im = im.filter(ImageFilter.GaussianBlur(r * 0.55))
    return np.asarray(im) > 30


def grow(start, allowed):
    region = start & allowed
    n = region.sum()
    while True:
        region = dilate(region, 4) & allowed
        k = region.sum()
        if k == n:
            return region
        n = k


def flood(seed_mask, allowed):
    return grow(seed_mask, allowed)


def lum(rgb):
    return rgb[..., :3].astype(np.float32) @ np.array([0.299, 0.587, 0.114], np.float32)


def components(mask, min_size=1):
    """Label 4-connected components; returns (labels, list of (id, size, bbox, centroid))."""
    from collections import deque
    H, W = mask.shape
    lab = np.zeros((H, W), np.int32)
    out = []
    k = 0
    ys, xs = np.nonzero(mask)
    for sy, sx in zip(ys, xs):
        if lab[sy, sx]:
            continue
        k += 1
        q = deque([(sy, sx)]); lab[sy, sx] = k; pts = []
        while q:
            y, x = q.popleft(); pts.append((y, x))
            for dy, dx in N4:
                ny, nx = y + dy, x + dx
                if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = k; q.append((ny, nx))
        p = np.array(pts)
        if len(p) >= min_size:
            out.append((k, len(p), (p[:, 1].min(), p[:, 0].min(), p[:, 1].max(), p[:, 0].max()),
                        (p[:, 1].mean(), p[:, 0].mean())))
    return lab, out


def figure_alpha(rgb, line_rgb=None, white_tol=14, band=3, extra_bg=None):
    """Cut a cartoon figure off a flat white background.

    Background = near-white pixels connected to the image border. Pixels in a thin band around
    that boundary are un-matted against white (alpha from how far they are from white, colour
    de-blended), so the edge is anti-aliased with no white fringe.
    Returns float32 RGBA (0..255)."""
    a = rgb[..., :3].astype(np.float32)
    H, W = a.shape[:2]
    whiteness = 255 - a.min(-1)                    # 0 = pure white
    near_white = whiteness < white_tol
    border = np.zeros((H, W), bool)
    border[0, :] = border[:, 0] = border[:, -1] = True  # not the bottom row: the figure is cut there
    bg = flood(border & near_white, near_white)
    if extra_bg is not None:
        bg |= extra_bg
    fig = ~bg
    # keep only the biggest figure blob (drops specks / stray marks)
    _, comps = components(erode(fig, 1), 1)
    if comps:
        biggest = max(comps, key=lambda c: c[1])
        lab, _ = components(erode(fig, 1), 1)
        keep = dilate(lab == biggest[0], 1) & fig
        bg |= fig & ~keep
        fig = keep
    edge = dilate(bg, band) & dilate(fig, band)
    alpha = np.where(fig, 255.0, 0.0).astype(np.float32)
    rgbo = a.copy()
    # un-matte against white in the edge band: alpha = max over channels of (255-c)/(255-line)
    if line_rgb is None:
        line_rgb = np.array([40, 30, 28], np.float32)
    line = np.asarray(line_rgb, np.float32)
    denom = np.maximum(255 - line, 1)
    al = np.clip(((255 - a) / denom).max(-1), 0, 1)
    al = np.clip((al - 0.03) / 0.97, 0, 1)
    e = edge
    alpha[e] = al[e] * 255
    safe = np.maximum(al[e], 1e-3)[:, None]
    rgbo[e] = np.clip((a[e] - (1 - safe) * 255) / safe, 0, 255)
    # pixels with very low alpha: take the line colour (never a light fringe)
    weak = e & (al < 0.35)
    rgbo[weak] = line
    alpha[bg & ~e] = 0
    return np.dstack([rgbo, alpha]), fig, bg


def outline_width(alpha, rgb, scale_px, rings=14):
    """Median outer-outline thickness, as a fraction of scale_px (e.g. eye spacing)."""
    fig = alpha > 127
    L = lum(rgb)
    prev = fig
    widths = []
    dark_frac = []
    for k in range(1, rings + 1):
        inner = erode(prev, 1)
        ring = prev & ~inner
        dark_frac.append((L[ring] < 100).mean() if ring.any() else 0)
        prev = inner
    w = 0
    for f in dark_frac:
        if f > 0.5:
            w += 1
        else:
            break
    return w / scale_px, dark_frac


def save_webp(rgba, path, q=92, scale=1.0):
    """Save RGBA as WebP; scale < 1 downsizes in premultiplied alpha (no dark / light fringes)."""
    im = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), "RGBA")
    if scale < 1:
        w, h = im.size
        im = im.convert("RGBa").resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS).convert("RGBA")
    im.save(path, "WEBP", quality=q, method=6, exact=False)


def bg_holes(rgb, hairish, face_full, white_tol=14, max_white=5.6, min_size=6):
    """White gaps INSIDE the silhouette that are really background (between hair locks, between
    an arm and the body): pure white, not on the face, and ringed by hair or outline."""
    a = rgb[..., :3].astype(np.float32)
    H, W = a.shape[:2]
    wh = 255 - a.min(-1)
    nw = wh < white_tol
    border = np.zeros((H, W), bool)
    border[0, :] = border[:, 0] = border[:, -1] = True  # not the bottom row: the figure is cut there
    outside = flood(border & nw, nw)
    L = lum(a)
    lab, comps = components(nw & ~outside, min_size)
    out = np.zeros((H, W), bool)
    for k, sz, bb, ce in comps:
        c = lab == k
        if (dilate(face_full, 6) & c).any():
            continue
        ring = dilate(c, 3) & ~dilate(c, 1)
        # small slivers between hair locks may be a little off-white (anti-aliasing); white
        # shirts between the locks are much bigger, so they never qualify here
        if sz < 300 and wh[c].mean() < 9 and hairish[ring].mean() > 0.6:
            out |= c
            continue
        if wh[c].mean() >= max_white:
            continue
        if hairish[ring].mean() > 0.45 or (sz > 500 and (L[ring] < 120).mean() > 0.45):
            out |= c
    return out
