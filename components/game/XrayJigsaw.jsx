"use client";

import { useEffect, useRef, useState } from "react";

const GRID = 3;
const SIZE = 84;
const PANEL_W = 480;
const PANEL_H = 540;
const BOARD = SIZE * GRID; // 252
const BOARD_LEFT = (PANEL_W - BOARD) / 2; // 114
const BOARD_TOP = 70;
const TRAY_TOP = BOARD_TOP + BOARD + 26;
const TRAY_LEFT = (PANEL_W - (4 * 96 - 12)) / 2;

function shuffle(a) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export default function XrayJigsaw({ imgUrl, onSolved }) {
  const panelRef = useRef(null);
  const dragRef = useRef(null);
  const solvedRef = useRef(false);
  const [pieces, setPieces] = useState(null);
  const [solved, setSolved] = useState(false);   // all placed → grid lines fade out
  const [scanning, setScanning] = useState(false); // grid gone → green scan sweep

  useEffect(() => {
    const total = GRID * GRID;
    const all = [...Array(total).keys()];
    // 1) exactly 3 random pieces start already placed on the board
    const placedIds = shuffle(all).slice(0, 3);
    const placedSet = new Set(placedIds);
    // 2) the remaining pieces go into the tray in RANDOM order
    const trayIds = shuffle(all.filter((i) => !placedSet.has(i)));

    const next = [];
    placedIds.forEach((i) => {
      const row = Math.floor(i / GRID), col = i % GRID;
      next.push({ i, placed: true, x: BOARD_LEFT + col * SIZE, y: BOARD_TOP + row * SIZE });
    });
    trayIds.forEach((i, li) => {
      const tc = li % 4, tr = Math.floor(li / 4);
      next.push({ i, placed: false, x: TRAY_LEFT + tc * 96, y: TRAY_TOP + tr * 96 });
    });
    setPieces(next);
  }, [imgUrl]);

  useEffect(() => {
    if (pieces && !solvedRef.current && pieces.every((p) => p.placed)) {
      solvedRef.current = true;
      setSolved(true); // 1) grid + seams fade away
      const t1 = setTimeout(() => setScanning(true), 520); // 2) then the green scan sweep
      const t2 = setTimeout(() => onSolved && onSolved(), 2100);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [pieces, onSolved]);

  function sliceStyle(i) {
    const row = Math.floor(i / GRID), col = i % GRID;
    return {
      backgroundImage: `url(${imgUrl})`,
      backgroundSize: `${GRID * 100}% ${GRID * 100}%`,
      backgroundPosition: `${(col / (GRID - 1)) * 100}% ${(row / (GRID - 1)) * 100}%`,
      backgroundColor: "#1a1430",
    };
  }
  function onMove(e) {
    const d = dragRef.current;
    if (!d) return;
    const x = clamp(e.clientX - d.rect.left - d.dx, 0, PANEL_W - SIZE);
    const y = clamp(e.clientY - d.rect.top - d.dy, 0, PANEL_H - SIZE);
    setPieces((ps) => ps.map((p) => (p.i === d.i ? { ...p, x, y } : p)));
  }
  function onUp() {
    const d = dragRef.current;
    dragRef.current = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    if (!d) return;
    setPieces((ps) => ps.map((p) => {
      if (p.i !== d.i) return p;
      const row = Math.floor(p.i / GRID), col = p.i % GRID;
      const slotCx = BOARD_LEFT + col * SIZE + SIZE / 2;
      const slotCy = BOARD_TOP + row * SIZE + SIZE / 2;
      if (Math.hypot(p.x + SIZE / 2 - slotCx, p.y + SIZE / 2 - slotCy) < SIZE * 0.55) {
        return { ...p, placed: true, x: BOARD_LEFT + col * SIZE, y: BOARD_TOP + row * SIZE };
      }
      return p;
    }));
  }
  function onDown(e, i) {
    const p = pieces.find((x) => x.i === i);
    if (!p || p.placed) return;
    const rect = panelRef.current.getBoundingClientRect();
    dragRef.current = { i, dx: e.clientX - (rect.left + p.x), dy: e.clientY - (rect.top + p.y), rect };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  if (!pieces) return null;

  return (
    <div ref={panelRef} style={{ position: "relative", width: PANEL_W, height: PANEL_H, padding: 0, overflow: "hidden", borderRadius: 28, border: "6px solid #fff", background: "linear-gradient(160deg,var(--opd-purple),#1f5fa8)", boxShadow: "0 22px 55px rgba(15,55,110,.5), 0 0 0 3px rgba(95,176,238,.5)", animation: "pop-in-lg .42s cubic-bezier(.34,1.56,.64,1) both" }}>
      <div style={{ textAlign: "center", paddingTop: 16, color: "#fff", fontSize: 22, fontWeight: 700, letterSpacing: 1, textShadow: "0 2px 4px rgba(0,0,0,.35)" }}>REASSEMBLE THE X-RAY</div>

      {/* dark viewer behind the board */}
      <div style={{ position: "absolute", left: BOARD_LEFT - 10, top: BOARD_TOP - 10, width: BOARD + 20, height: BOARD + 20, background: "rgba(12,28,52,.6)", borderRadius: 14, boxShadow: "inset 0 0 26px rgba(95,176,238,.45)" }} />

      {/* board slots — dashed guide lines fade out once solved */}
      {[...Array(GRID * GRID)].map((_, i) => {
        const row = Math.floor(i / GRID), col = i % GRID;
        return <div key={"s" + i} style={{ position: "absolute", left: BOARD_LEFT + col * SIZE, top: BOARD_TOP + row * SIZE, width: SIZE, height: SIZE, border: "1px dashed rgba(255,255,255,.25)", boxSizing: "border-box", opacity: solved ? 0 : 1, transition: "opacity .45s ease" }} />;
      })}

      {/* pieces — white seams dissolve when solved so the film becomes whole */}
      {pieces.map((p) => (
        <div
          key={p.i}
          onPointerDown={(e) => onDown(e, p.i)}
          style={{
            position: "absolute", left: p.x, top: p.y, width: SIZE, height: SIZE,
            ...sliceStyle(p.i),
            transition: dragRef.current?.i === p.i ? "none" : "box-shadow .2s, border-color .45s ease, left .15s, top .15s",
            cursor: p.placed ? "default" : "grab",
            borderRadius: solved ? 0 : 5,
            border: `2px solid ${solved ? "transparent" : "#fff"}`,
            boxShadow: p.placed ? "none" : "0 5px 14px rgba(0,0,0,.4)",
            zIndex: p.placed ? 1 : 5, touchAction: "none",
          }}
          title={p.placed ? "" : "Drag onto the board"}
        />
      ))}

      {/* solved — once the grid has dissolved, sweep a green scan + COMPLETE */}
      {scanning && (
        <>
          <div style={{ position: "absolute", left: BOARD_LEFT, top: BOARD_TOP, width: BOARD, height: BOARD, borderRadius: 6, border: "2px solid #2bd67b", pointerEvents: "none", zIndex: 8, animation: "xray-glow 1s ease-in-out infinite" }} />
          <div style={{ position: "absolute", left: BOARD_LEFT, top: BOARD_TOP, width: BOARD, height: BOARD, borderRadius: 6, overflow: "hidden", pointerEvents: "none", zIndex: 9 }}>
            <div style={{ position: "absolute", left: 0, right: 0, height: 6, background: "linear-gradient(90deg,transparent,#2bd67b,transparent)", boxShadow: "0 0 16px 5px rgba(43,214,123,.75)", animation: "xray-scan 1.3s linear infinite" }} />
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: BOARD_TOP + BOARD + 16, textAlign: "center", color: "#34e289", fontSize: 24, letterSpacing: 2, textShadow: "0 0 12px rgba(43,214,123,.8)", zIndex: 10 }}>✓ COMPLETE</div>
        </>
      )}
    </div>
  );
}
