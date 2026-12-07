// Cut the generated title logo (public/brand/raw/logo.png, plain white background) into a
// transparent, trimmed PNG at public/brand/logo.png. Same idea as slice-icons.mjs:
// flood-fill near-white from the image edges → transparent, soft alpha on the rim.
//   node scripts/cut-logo.mjs [in] [out]
import sharp from "sharp";

const IN = process.argv[2] || "public/brand/raw/logo.png";
const OUT = process.argv[3] || "public/brand/logo.png";
const WHITE = 240, RIM = 205, MAX_W = 1200;

const { data, info } = await sharp(IN).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const minc = (i) => Math.min(data[i], data[i + 1], data[i + 2]);
const bg = new Uint8Array(W * H);
const stack = [];
const push = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const p = y * W + x; if (bg[p]) return; if (minc(p * 4) < WHITE) return; bg[p] = 1; stack.push(p); };
for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
while (stack.length) { const p = stack.pop(); const x = p % W, y = (p / W) | 0; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
for (let p = 0; p < W * H; p++) {
  const i = p * 4;
  if (bg[p]) { data[i + 3] = 0; continue; }
  const x = p % W, y = (p / W) | 0;
  const nearBg = (x > 0 && bg[p - 1]) || (x < W - 1 && bg[p + 1]) || (y > 0 && bg[p - W]) || (y < H - 1 && bg[p + W]);
  const m = minc(i);
  if (nearBg && m >= RIM) data[i + 3] = Math.round(255 * (WHITE - m) / (WHITE - RIM));
}
await sharp(data, { raw: { width: W, height: H, channels: 4 } })
  .trim({ threshold: 1 })
  .resize({ width: MAX_W, withoutEnlargement: true })
  .png({ compressionLevel: 9, palette: false })
  .toFile(OUT);
const m = await sharp(OUT).metadata();
console.log(OUT, m.width + "x" + m.height);
