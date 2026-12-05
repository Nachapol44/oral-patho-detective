"use client";

// Shrink an image in the browser before it goes to Supabase Storage (saves storage + egress).
// Scales it to fit maxW × maxH and re-encodes as WebP. Keeps the original file when the
// browser can't encode WebP (older Safari gives back PNG) or when the result isn't smaller.

export async function compressImage(file, { maxW = 1920, maxH = 1920, quality = 0.85 } = {}) {
  if (!file || !/^image\//.test(file.type) || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, maxW / bmp.width, maxH / bmp.height);
    const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d").drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob = await new Promise((res) => canvas.toBlob(res, "image/webp", quality));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

// presets by storage folder: room backgrounds are decoration; case images are evidence
// (histology is zoomed with the magnifier), so they keep more pixels and quality
export const IMAGE_PRESETS = {
  background: { maxW: 1920, maxH: 1080, quality: 0.85 },
  clinical: { maxW: 2400, maxH: 2400, quality: 0.9 },
  xray: { maxW: 2400, maxH: 2400, quality: 0.9 },
  histo: { maxW: 2800, maxH: 2800, quality: 0.92 },
  patient: { maxW: 900, maxH: 900, quality: 0.85 },
  avatar: { maxW: 256, maxH: 256, quality: 0.85 },
};
