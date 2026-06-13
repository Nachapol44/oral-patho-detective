"use client";

import { useRef, useState } from "react";

const VW = 460, VH = 340;   // viewport (rounded rect)
const IW = 880, IH = 660;   // image canvas (larger → pannable)

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export default function HistoViewer({ imgUrl }) {
  const [pos, setPos] = useState({ x: (VW - IW) / 2, y: (VH - IH) / 2 });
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
      x: clamp(d.x + (e.clientX - d.sx), VW - IW, 0),
      y: clamp(d.y + (e.clientY - d.sy), VH - IH, 0),
    });
  }
  function onUp() {
    drag.current = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
  }

  return (
    <div
      onPointerDown={onDown}
      style={{
        position: "relative", width: VW, height: VH, borderRadius: 22, overflow: "hidden",
        border: "6px solid #fff", background: "#15102a", cursor: "grab", touchAction: "none",
        boxShadow: "0 20px 50px rgba(50,1,80,.5), inset 0 0 30px rgba(150,110,220,.35)",
      }}
    >
      <div
        style={{
          position: "absolute", left: pos.x, top: pos.y, width: IW, height: IH,
          backgroundImage: `url(${imgUrl})`, backgroundSize: "cover", backgroundPosition: "center",
        }}
      />
      {/* round microscope vignette */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", boxShadow: "inset 0 0 80px rgba(0,0,0,.5)" }} />
      <div className="opd-hint" style={{ position: "absolute", bottom: 10, left: "50%", transform: "translateX(-50%)", pointerEvents: "none", fontSize: 13, padding: "6px 14px" }}>
        Drag to move the slide
      </div>
    </div>
  );
}
