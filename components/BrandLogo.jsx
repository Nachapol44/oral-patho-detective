"use client";
import { useState } from "react";

// Title logo: the generated wordmark recoloured to main's logo colours and white line
// (public/brand/logo.webp, made by scripts/recolor-logo.mjs --outline=white --no-magnifier).
// Main's own magnifying glass glides across DETECTIVE and really magnifies the letters under it:
// a moving circle holds a 1.55x copy of the logo (transform-only animation, see .brand-logo in globals.css).
// If the image can't load, the old CSS text logo passed as `fallback` is shown instead.
export default function BrandLogo({ fallback }) {
  const [ok, setOk] = useState(true);
  if (!ok) return fallback;
  return (
    <div className="brand-logo" role="img" aria-label="Oral Patho Detective">
      <img className="bl-base" src="/brand/logo.webp" alt="" width={1200} height={504} draggable={false} onError={() => setOk(false)} />
      <div className="bl-track" aria-hidden="true">
        <div className="bl-mag">
          <img className="bl-mag-img" src="/brand/logo.webp" alt="" draggable={false} />
        </div>
        {/* main's magnifying glass (same drawing as the old CSS logo) */}
        <svg className="bl-lens" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="blGlass" cx="36%" cy="28%" r="80%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.5)" />
              <stop offset="38%" stopColor="rgba(210,236,255,0.14)" />
              <stop offset="100%" stopColor="rgba(150,200,245,0.1)" />
            </radialGradient>
          </defs>
          <line x1="29" y1="29" x2="44" y2="44" stroke="#b9701a" strokeWidth="7" strokeLinecap="round" />
          <line x1="29" y1="29" x2="44" y2="44" stroke="#f5a623" strokeWidth="4" strokeLinecap="round" />
          <circle cx="19" cy="19" r="15" fill="url(#blGlass)" stroke="#f5a623" strokeWidth="4.5" />
          <circle cx="19" cy="19" r="15" fill="none" stroke="#fff" strokeWidth="1.4" opacity="0.85" />
          <ellipse cx="13" cy="11.5" rx="4.5" ry="2.6" fill="rgba(255,255,255,0.85)" transform="rotate(-32 13 11.5)" />
        </svg>
      </div>
    </div>
  );
}
