"use client";

import { useState } from "react";

// Shows a self-prepared image from /public. If the file isn't there yet, shows a
// clear "image slot" telling you exactly which file to drop in — so the app never
// looks broken while you prepare images.

export default function CaseImage({ src, alt, caption, className = "" }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-purple-ring bg-purple-soft/40 p-6 text-center ${className}`}
      >
        <span className="mb-1 text-2xl">🖼️</span>
        <p className="text-xs text-muted">วางไฟล์ภาพที่</p>
        <code className="break-all text-[11px] text-purple">{src}</code>
        {caption && <p className="mt-2 text-xs text-ink/70">{caption}</p>}
      </div>
    );
  }

  return (
    <figure className={className}>
      <a href={src} target="_blank" rel="noopener noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full rounded-lg border border-line object-cover"
        />
      </a>
      {caption && <figcaption className="mt-1.5 text-xs text-muted">{caption}</figcaption>}
    </figure>
  );
}
