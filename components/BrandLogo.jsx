"use client";
import { useState } from "react";

// Title logo: the generated wordmark (public/brand/logo.webp, source in public/brand/raw/).
// If the image can't load, the original CSS text logo passed as `fallback` is shown instead,
// so the old logo is kept and still works.
export default function BrandLogo({ fallback, width = "min(520px, 88vw, 60vh)", style }) {
  const [ok, setOk] = useState(true);
  if (!ok) return fallback;
  return (
    <img
      src="/brand/logo.webp"
      alt="Oral Patho Detective"
      width={1200}
      height={504}
      draggable={false}
      onError={() => setOk(false)}
      style={{ display: "block", width, height: "auto", margin: "0 auto", userSelect: "none", ...style }}
    />
  );
}
