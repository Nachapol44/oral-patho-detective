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

  useEffect(() => {
    const total = GRID * GRID;
    const all = [...Array(total).keys()];
    const numPlaced = 2 + Math.floor(Math.random() * 2);
    const placed = new Set(shuffle(all).slice(0, numPlaced));
    const loose = all.filter((i) => !placed.has(i));
    const numRot = Math.floor(Math.random() * Math.min(3, loose.length + 1));
    const rotSet = new Set(shuffle(loose).slice(0, numRot));
    let li = 0;
    setPieces(
      all.map((i) => {
        const row = Math.floor(i / GRID), col = i % GRID;
        if (placed.has(i)) {
          return { i, placed: true, rot: 0, rotatable: false, x: BOARD_LEFT + col * SIZE, y: BOARD_TOP + row * SIZE, anim: false };
        }
        const rotated = rotSet.has(i);
        const tc = li % 4, tr = Math.floor(li / 4);
        li++;
        return {
          i, placed: false, rotatable: rotated, rot: rotated ? [90, 180, 270][Math.floor(Math.random() * 3)] : 0,
          x: TRAY_LEFT + tc * 96, y: TRAY_TOP + tr * 96, anim: false,
        };
      })
    );
  }, [imgUrl]);

  useEffect(() => {
    if (pieces && !solvedRef.current && pieces.every((p) => p.placed)) {
      solvedRef.current = true;
      onSolved && onSolved();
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
  function rotate(i) {
    setPieces((ps) => ps.map((p) => {
      if (p.i !== i || !p.rotatable) return p;
      const rot = (p.rot + 90) % 360;
      return rot === 0 ? { ...p, rot, rotatable: false, anim: true } : { ...p, rot };
    }));
    setTimeout(() => setPieces((ps) => ps.map((p) => (p.i === i ? { ...p, anim: false } : p))), 650);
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
    if (p.rotatable && p.rot !== 0) { rotate(i); return; }
    const rect = panelRef.current.getBoundingClientRect();
    dragRef.current = { i, dx: e.clientX - (rect.left + p.x), dy: e.clientY - (rect.top + p.y), rect };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  if (!pieces) return null;

  return (
    <div ref={panelRef} style={{ position: "relative", width: PANEL_W, height: PANEL_H, padding: 0, overflow: "hidden", borderRadius: 28, border: "6px solid #fff", background: "linear-gradient(160deg,#9c2fbf,#560172)", boxShadow: "0 22px 55px rgba(50,1,80,.55), 0 0 0 3px rgba(156,47,191,.5)" }}>
      <div style={{ textAlign: "center", paddingTop: 16, color: "#fff", fontSize: 22, letterSpacing: 1, textShadow: "0 2px 4px rgba(0,0,0,.35)" }}>REASSEMBLE THE X-RAY</div>

      {/* dark viewer behind the board */}
      <div style={{ position: "absolute", left: BOARD_LEFT - 10, top: BOARD_TOP - 10, width: BOARD + 20, height: BOARD + 20, background: "rgba(20,16,40,.6)", borderRadius: 14, boxShadow: "inset 0 0 26px rgba(150,110,220,.45)" }} />

      {/* board slots */}
      {[...Array(GRID * GRID)].map((_, i) => {
        const row = Math.floor(i / GRID), col = i % GRID;
        return <div key={"s" + i} style={{ position: "absolute", left: BOARD_LEFT + col * SIZE, top: BOARD_TOP + row * SIZE, width: SIZE, height: SIZE, border: "1px dashed rgba(255,255,255,.25)", boxSizing: "border-box" }} />;
      })}

      {/* pieces */}
      {pieces.map((p) => {
        const rotMode = p.rotatable && p.rot !== 0;
        return (
          <div
            key={p.i}
            onPointerDown={(e) => onDown(e, p.i)}
            style={{
              position: "absolute", left: p.x, top: p.y, width: SIZE, height: SIZE,
              ...sliceStyle(p.i),
              transform: `rotate(${p.rot}deg)`,
              transition: dragRef.current?.i === p.i ? "none" : "transform .25s, box-shadow .2s, left .15s, top .15s",
              cursor: p.placed ? "default" : rotMode ? "pointer" : "grab",
              borderRadius: 5, border: "2px solid #fff",
              boxShadow: p.anim ? "0 0 0 3px #2bd67b, 0 0 18px #2bd67b" : p.placed ? "none" : "0 5px 14px rgba(0,0,0,.4)",
              zIndex: p.placed ? 1 : 5, touchAction: "none",
            }}
            title={rotMode ? "Tap to rotate" : p.placed ? "" : "Drag onto the panel"}
          />
        );
      })}
    </div>
  );
}
