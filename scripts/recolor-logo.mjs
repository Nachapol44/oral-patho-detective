// Recolour the generated title logo to main's original logo colours and line style.
//   node scripts/recolor-logo.mjs <in.webp|png> <out.webp> [--outline=shade|white] [--no-magnifier]
// Needs sharp (not a project dependency): run it from a folder where `sharp` resolves.
//
//  - fills: orange -> main's #f59a14 family, blue -> main's --opd-purple #2f86d6 family
//    (hue set, lightness mapped so the generated base/shade land on main's base/ledge shades;
//    white gloss and the white sticker border stay as they are)
//  - the thick black outline -> a deep shade of the colour it borders (shade) or white (white)
//  - --no-magnifier: removes the drawn magnifier at the end of DETECTIVE, so the page can
//    glide main's own lens across the word instead
import sharp from "sharp";

const [, , src, dst, ...flags] = process.argv;
const OUTLINE = (flags.find((f) => f.startsWith("--outline=")) || "--outline=shade").split("=")[1];
const NO_MAG = flags.includes("--no-magnifier");

const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;
const px = new Float32Array(data); // r,g,b,a 0..255

const lum = (i) => 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hsl2rgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

// --- 0. optional: remove the drawn magnifier (everything right of the E's outline) ---
if (NO_MAG) {
  // the lens + handle live at x >= CUT; the E's own outline ends just left of it
  const CUT = Math.round(W * 0.876), TOP = Math.round(H * 0.38);
  for (let y = TOP; y < H; y++) for (let x = CUT; x < W; x++) px[(y * W + x) * 4 + 3] = 0;
  // the lens rim touches the E's short middle arm: paint that sliver as outline
  for (let y = Math.round(H * 0.6); y < Math.round(H * 0.76); y++) for (let x = Math.round(W * 0.858); x < CUT; x++) {
    const i = (y * W + x) * 4, r = px[i], b = px[i + 2];
    if (b > r + 60 && 0.299 * r + 0.587 * px[i + 1] + 0.114 * b < 120) { px[i] = 0; px[i + 1] = 8; px[i + 2] = 16; }
  }
  // re-grow a white sticker edge around what is left (the E's right side), 13px like the rest
  const R = Math.round(W * 0.011);
  const solid = new Uint8Array(N);
  for (let i = 0; i < N; i++) solid[i] = px[i * 4 + 3] > 200 && lum(i) < 60 ? 1 : 0; // outline pixels
  for (let y = TOP - R; y < H; y++) for (let x = CUT - R; x < Math.min(W, CUT + R + 2); x++) {
    if (y < 0) continue;
    const i = y * W + x;
    if (px[i * 4 + 3] > 250) continue;
    let near = false;
    for (let dy = -R; dy <= R && !near; dy++) for (let dx = -R; dx <= R; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy < 0 || yy >= H || xx < 0 || xx >= CUT || dx * dx + dy * dy > R * R) continue;
      if (solid[yy * W + xx]) { near = true; break; }
    }
    if (near) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 242; px[i * 4 + 3] = 255; }
  }
}

// --- 1. recolour the fills to main's palette ---
const ORANGE = { hue: 36, map: [[0.62, 0.52], [0.46, 0.39]] }; // generated L -> main L
const BLUE = { hue: 209, map: [[0.59, 0.51], [0.36, 0.38]] };
const mapL = (l, [[g1, m1], [g2, m2]]) => m1 + ((l - g1) * (m1 - m2)) / (g1 - g2);
for (let i = 0; i < N; i++) {
  if (px[i * 4 + 3] < 8) continue;
  const [h, s, l] = rgb2hsl(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  if (s < 0.45 || l < 0.16 || l > 0.9) continue; // gloss, white border, outline, greys
  const fam = h >= 18 && h <= 55 && s > 0.8 ? ORANGE : h >= 190 && h <= 225 && l < 0.72 ? BLUE : null; // light lens glass stays // brown hat (s<.8) stays
  if (!fam) continue;
  const [r, g, b] = hsl2rgb(fam.hue, s, Math.max(0.12, Math.min(0.92, mapL(l, fam.map))));
  px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = b;
}

// --- 2. local fill colour (blurred, outline/white/transparent excluded) ---
const isCore = new Uint8Array(N), wgt = new Float32Array(N), acc = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  const a = px[i * 4 + 3], L = lum(i);
  if (a > 128 && L < 55) isCore[i] = 1;
  const [, s] = rgb2hsl(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  if (a > 200 && L >= 55 && s > 0.3) { wgt[i] = 1; acc[i * 3] = px[i * 4]; acc[i * 3 + 1] = px[i * 4 + 1]; acc[i * 3 + 2] = px[i * 4 + 2]; }
}
function boxBlur(arr, ch, r) {
  const tmp = new Float32Array(arr.length);
  for (let y = 0; y < H; y++) for (let c = 0; c < ch; c++) { // horizontal
    let s = 0;
    for (let x = -r; x <= r; x++) s += arr[(y * W + Math.min(W - 1, Math.max(0, x))) * ch + c];
    for (let x = 0; x < W; x++) {
      tmp[(y * W + x) * ch + c] = s;
      s += arr[(y * W + Math.min(W - 1, x + r + 1)) * ch + c] - arr[(y * W + Math.max(0, x - r)) * ch + c];
    }
  }
  for (let x = 0; x < W; x++) for (let c = 0; c < ch; c++) { // vertical
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[(Math.min(H - 1, Math.max(0, y)) * W + x) * ch + c];
    for (let y = 0; y < H; y++) {
      arr[(y * W + x) * ch + c] = s;
      s += tmp[(Math.min(H - 1, y + r + 1) * W + x) * ch + c] - tmp[(Math.max(0, y - r) * W + x) * ch + c];
    }
  }
}
for (const r of [9, 9, 9]) { boxBlur(acc, 3, r); boxBlur(wgt, 1, r); }

// --- 3. outline -> shade of the local colour (or white) ---
const near = new Uint8Array(N); // core outline pixels + 2px anti-aliased fringe
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!isCore[y * W + x]) continue;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const yy = y + dy, xx = x + dx;
    if (yy >= 0 && yy < H && xx >= 0 && xx < W) near[yy * W + xx] = 1;
  }
}
const SHADE = 0.42;
for (let i = 0; i < N; i++) {
  if (!near[i] || px[i * 4 + 3] < 8) continue;
  const w = wgt[i];
  const c = w > 1e-3 ? [acc[i * 3] / w, acc[i * 3 + 1] / w, acc[i * 3 + 2] / w] : [22, 58, 92];
  const T = OUTLINE === "white" ? [255, 255, 255] : c.map((v) => v * SHADE);
  const p = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
  // p = f*black + (1-f)*B, B = the fill colour or the white border, whichever fits better
  let best = null;
  for (const B of [c, [242, 242, 242]]) {
    const bb = B[0] * B[0] + B[1] * B[1] + B[2] * B[2];
    const t = Math.max(0, Math.min(1, (p[0] * B[0] + p[1] * B[1] + p[2] * B[2]) / bb));
    const res = (p[0] - t * B[0]) ** 2 + (p[1] - t * B[1]) ** 2 + (p[2] - t * B[2]) ** 2;
    if (!best || res < best.res) best = { res, f: 1 - t, B };
  }
  const { f, B } = best;
  if (f < 0.04) continue;
  for (let k = 0; k < 3; k++) px[i * 4 + k] = f * T[k] + (1 - f) * B[k];
}

await sharp(Buffer.from(Uint8ClampedArray.from(px)), { raw: { width: W, height: H, channels: 4 } })
  .webp({ quality: 92, alphaQuality: 100 })
  .toFile(dst);
console.log("wrote", dst, OUTLINE, NO_MAG ? "no-magnifier" : "");
