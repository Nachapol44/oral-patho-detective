// Slice the generated sprite sheets (original blue style) into single transparent icons.
//
//   node scripts/slice-icons.mjs                 all sheets found in public/icons/raw/
//   node scripts/slice-icons.mjs hud feedback    only these sheets
//   node scripts/slice-icons.mjs --raw <dir> --out <dir>   other folders (used for testing)
//
// For each sheet (layout in SHEETS below, same as docs/asset-list.md):
//   1. background removal: flood-fill from the sheet edges over near-white pixels → transparent,
//      so white areas enclosed by the black outline stay white. Soft edge on the anti-aliased rim.
//      On "frames" sheets every pure-green (#00FF00) pixel also becomes transparent (photo windows);
//      items listed in clearInside (the empty stamp rings) lose their enclosed white as well.
//   2. find the drawn shapes (connected pixels), give each to the grid cell its centre falls in,
//      so an item that pokes a little over its cell line is not cut.
//   3. trim to the item, add a small padding, fit into 256×256 and save to public/icons/<folder>/<name>.png
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export const SHEETS = {
  hud: { cols: 3, rows: 3, folder: "hud", items: ["home", "patient-file", "evidence-log", "quests", "hourglass", "magnifier", "trophy", "grad-cap", "logout"] },
  feedback: { cols: 3, rows: 3, folder: "feedback", items: ["star-on", "star-off", "check", "cross", "warning", "lock", "tooth-coin", "admin-shield", "stopwatch"] },
  exam: { cols: 3, rows: 3, folder: "exam", items: ["xray-film", "microscope", "flask", "report-page", "puzzle-piece", "crossword-grid", "patient-avatar", "specimen-slide", "zoom-in"] },
};

const SIZE = 256;          // output square
const PAD = 0.06;          // padding around the trimmed item, share of its longer side
const WHITE = 236;         // min(r,g,b) at or above this = background white (when reached from the edge)
const RIM = 200;           // rim pixels between RIM and WHITE next to the background get partial alpha
const MIN_AREA = 0.00015;  // shapes smaller than this share of the sheet are specks → ignored

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = path.resolve(opt("--raw", path.join(ROOT, "public/icons/raw")));
const OUT = path.resolve(opt("--out", path.join(ROOT, "public/icons")));

const isGreen = (r, g, b) => g >= 170 && r <= 120 && b <= 120 && g - Math.max(r, b) >= 80;

function removeBackground(px, w, h, green) {
  const n = w * h;
  const bg = new Uint8Array(n);       // 1 = background reached from the edge
  const q = new Int32Array(n);
  let head = 0, tail = 0;
  const white = (i) => { const o = i * 4; return Math.min(px[o], px[o + 1], px[o + 2]) >= WHITE; };
  const seed = (i) => { if (!bg[i] && white(i)) { bg[i] = 1; q[tail++] = i; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (head < tail) {
    const i = q[head++], x = i % w, y = (i / w) | 0;
    if (x > 0) seed(i - 1); if (x < w - 1) seed(i + 1);
    if (y > 0) seed(i - w); if (y < h - 1) seed(i + w);
  }
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (bg[i]) { px[o + 3] = 0; continue; }
    const r = px[o], g = px[o + 1], b = px[o + 2];
    if (green && isGreen(r, g, b)) { px[o + 3] = 0; continue; }
    // anti-aliased rim: light pixel touching the background → fade by how white it is
    const m = Math.min(r, g, b);
    if (m >= RIM) {
      const x = i % w, y = (i / w) | 0;
      const nb = (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (y > 0 && bg[i - w]) || (y < h - 1 && bg[i + w]);
      if (nb) px[o + 3] = Math.round(255 * Math.min(1, (255 - m) / (255 - RIM)));
    }
    // green spill on the rim of a photo window
    if (green && g > Math.max(r, b) + 40 && g > 120) px[o + 1] = Math.max(r, b);
  }
}

// connected shapes (8-neighbour) of visible pixels → bounding boxes with centres
function shapes(px, w, h) {
  const n = w * h, seen = new Uint8Array(n), q = new Int32Array(n), out = [];
  for (let s = 0; s < n; s++) {
    if (seen[s] || px[s * 4 + 3] < 24) continue;
    let head = 0, tail = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, sx = 0, sy = 0;
    seen[s] = 1; q[tail++] = s;
    while (head < tail) {
      const i = q[head++], x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x; sy += y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (!seen[j] && px[j * 4 + 3] >= 24) { seen[j] = 1; q[tail++] = j; }
      }
    }
    out.push({ x0, y0, x1, y1, cx: sx / tail, cy: sy / tail, area: tail });
  }
  return out;
}

async function sliceSheet(name) {
  const cfg = SHEETS[name];
  const file = path.join(RAW, `${name}.png`);
  if (!fs.existsSync(file)) { console.log(`- ${name}: no ${path.relative(ROOT, file)}, skipped`); return []; }
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  removeBackground(data, w, h, !!cfg.green);
  const cw = w / cfg.cols, ch = h / cfg.rows;
  const boxes = cfg.items.map(() => null);
  for (const s of shapes(data, w, h)) {
    if (s.area < MIN_AREA * w * h) continue;
    const c = Math.min(cfg.cols - 1, Math.floor(s.cx / cw)), r = Math.min(cfg.rows - 1, Math.floor(s.cy / ch));
    const k = r * cfg.cols + c;
    if (k >= cfg.items.length) continue;
    const b = boxes[k];
    boxes[k] = b ? { x0: Math.min(b.x0, s.x0), y0: Math.min(b.y0, s.y0), x1: Math.max(b.x1, s.x1), y1: Math.max(b.y1, s.y1) } : { ...s };
  }
  // items whose enclosed white should be see-through too (stamp rings: text goes on top)
  for (const nm of cfg.clearInside || []) {
    const b = boxes[cfg.items.indexOf(nm)];
    if (!b) continue;
    for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
      const o = (y * w + x) * 4, m = Math.min(data[o], data[o + 1], data[o + 2]);
      if (m >= WHITE) data[o + 3] = 0;
      else if (m >= RIM) data[o + 3] = Math.min(data[o + 3], Math.round(255 * (255 - m) / (255 - RIM)));
    }
  }
  const sheet = sharp(data, { raw: { width: w, height: h, channels: 4 } });
  const dir = path.join(OUT, cfg.folder);
  fs.mkdirSync(dir, { recursive: true });
  const written = [];
  for (let k = 0; k < cfg.items.length; k++) {
    const b = boxes[k], dest = path.join(dir, `${cfg.items[k]}.png`);
    if (!b) { console.log(`  ! ${cfg.items[k]}: nothing found in cell ${k + 1}`); continue; }
    const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
    const pad = Math.round(Math.max(bw, bh) * PAD);
    const item = await sheet.clone().extract({ left: b.x0, top: b.y0, width: bw, height: bh }).png().toBuffer();
    // pad first, then fit (sharp would otherwise resize before extending)
    const padded = await sharp(item)
      .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png().toBuffer();
    await sharp(padded)
      .resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toFile(dest);
    const bytes = fs.statSync(dest).size;
    written.push({ file: dest, bytes });
    console.log(`  ✓ ${path.relative(ROOT, dest)}  (${bw}×${bh} → ${SIZE}², ${bytes} B)`);
  }
  return written;
}

const pick = args.length ? args : Object.keys(SHEETS);
const bad = pick.filter((n) => !SHEETS[n]);
if (bad.length) { console.error(`Unknown sheet(s): ${bad.join(", ")}. Known: ${Object.keys(SHEETS).join(", ")}`); process.exit(1); }
let total = 0, empty = 0;
for (const name of pick) {
  console.log(`${name}:`);
  const w = await sliceSheet(name);
  total += w.length; empty += w.filter((f) => f.bytes < 200).length;
}
console.log(`\n${total} icon(s) written${empty ? `, ${empty} suspiciously small` : ""}.`);
if (empty) process.exit(2);
