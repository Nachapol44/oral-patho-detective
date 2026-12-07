"use client";

import { useRef, useState } from "react";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// circular microscope view of the histology slide — pannable specimen behind a round eyepiece.
export default function HistoViewer({ imgUrl, size = 420, dark = false, gray = false }) {
  const D = size;                 // eyepiece diameter
  const IW = Math.round(size * 1.9), IH = Math.round(size * 1.9); // pannable canvas
  const [pos, setPos] = useState({ x: (D - IW) / 2, y: (D - IH) / 2 });
  const drag = useRef(null);

  function onDown(e) {
    drag.current = { sx: e.clientX, sy: e.clientY, x: pos.x, y: pos.y };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }
  function onMove(e) {
    const d = drag.current;
    if (!d) return;
    setPos({
      x: clamp(d.x + (e.clientX - d.sx), D - IW, 0),
      y: clamp(d.y + (e.clientY - d.sy), D - IH, 0),
    });
  }
  function onUp() {
    drag.current = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
  }

  return (
    <div className={"scope" + (gray ? " gray" : dark ? " dark" : "")} onPointerDown={onDown} style={{ width: D, height: D }}>
      <div
        className="scope-canvas"
        style={{ left: pos.x, top: pos.y, width: IW, height: IH, backgroundImage: `url(${imgUrl})` }}
      />
      {/* gray (quiz) variant keeps the slide bright — no darkening vignette/glint */}
      {!gray && <div className="scope-vig" />}
      {!gray && <div className="scope-glint" />}
      <div className="opd-hint" style={{ position: "absolute", bottom: 14, left: "50%", transform: "translateX(-50%)", pointerEvents: "none", fontSize: 14, padding: "6px 14px" }}>
        Drag to move the slide
      </div>
    </div>
  );
}
