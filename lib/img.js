"use client";
import { useEffect, useState } from "react";

// Next's image optimizer: resizes + re-encodes (WebP) and caches on the server/CDN, so a
// 1.4–1.9 MB storage PNG reaches the player as ~100–200 KB and Supabase serves it once
// per size instead of once per player. Widths must be one of Next's default sizes.
export const optimized = (url, w = 1920, q = 75) =>
  `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=${q}`;

// First URL in `candidates` that actually loads (tried one after another), or null while
// probing / if none load. Replaces stacked CSS background layers, which download EVERY
// layer (a case scene and its tutorial fallback were both fetched).
export function useFirstImage(candidates) {
  const key = (candidates || []).filter(Boolean).join("|");
  const [src, setSrc] = useState(null);
  useEffect(() => {
    const list = key ? key.split("|") : [];
    let alive = true;
    let img = null;
    setSrc(null);
    const tryAt = (i) => {
      if (!alive || i >= list.length) return;
      img = new Image();
      img.onload = () => { if (alive) setSrc(list[i]); };
      img.onerror = () => tryAt(i + 1);
      img.src = list[i];
    };
    tryAt(0);
    return () => { alive = false; if (img) { img.onload = null; img.onerror = null; } };
  }, [key]);
  return src;
}
