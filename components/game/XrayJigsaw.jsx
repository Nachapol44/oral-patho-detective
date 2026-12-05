"use client";

import { useEffect, useRef, useState } from "react";

// X-ray jigsaw. Laid out on a fixed 480×540 design canvas that is scaled to fit the screen,
// so it works the same on a phone. Two ways to play:
//   • drag a piece onto the board (a piece dropped in the wrong place goes back to the tray)
//   • tap / Enter a piece to pick it up, then tap / Enter a spot on the board
//     (a wrong spot flashes red and the piece stays picked up)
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
const slotXY = (i) => ({ x: BOARD_LEFT + (i % GRID) * SIZE, y: BOARD_TOP + Math.floor(i / GRID) * SIZE });

export default function XrayJigsaw({ imgUrl, onSolved }) {
  const panelRef = useRef(null);
  const dragRef = useRef(null);
  const solvedRef = useRef(false);
  const [pieces, setPieces] = useState(null);
  const [solved, setSolved] = useState(false);   // all placed → grid lines fade out
  const [scanning, setScanning] = useState(false); // grid gone → green scan sweep
  const [k, setK] = useState(1);                  // fit-to-screen scale
  const [sel, setSel] = useState(null);           // picked-up piece (tap mode)
  const [wrongSlot, setWrongSlot] = useState(null);
  const [msg, setMsg] = useState("");             // screen-reader feedback

  // scale the whole canvas to the space available (never upscale)
  useEffect(() => {
    const fit = () => setK(Math.min(1, (window.innerWidth - 24) / PANEL_W, (window.innerHeight - 150) / PANEL_H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const total = GRID * GRID;
    const all = [...Array(total).keys()];
    // 1) exactly 3 random pieces start already placed on the board
    const placedIds = shuffle(all).slice(0, 3);
    const placedSet = new Set(placedIds);
    // 2) the remaining pieces go into the tray in RANDOM order
    const trayIds = shuffle(all.filter((i) => !placedSet.has(i)));

    const next = [];
    placedIds.forEach((i) => { const s = slotXY(i); next.push({ i, placed: true, x: s.x, y: s.y }); });
    trayIds.forEach((i, li) => {
      const tc = li % 4, tr = Math.floor(li / 4);
      const hx = TRAY_LEFT + tc * 96, hy = TRAY_TOP + tr * 96;
      next.push({ i, placed: false, x: hx, y: hy, hx, hy });
    });
    setPieces(next);
  }, [imgUrl]);

  useEffect(() => {
    if (pieces && !solvedRef.current && pieces.every((p) => p.placed)) {
      solvedRef.current = true;
      setSolved(true); // 1) grid + seams fade away
      setMsg("Film complete.");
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
  const place = (i) => setPieces((ps) => ps.map((p) => (p.i === i ? { ...p, placed: true, ...slotXY(i) } : p)));
  const flashWrong = (slot) => { setWrongSlot(slot); setTimeout(() => setWrongSlot((w) => (w === slot ? null : w)), 450); };

  // ---- drag ----
  function onMove(e) {
    const d = dragRef.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true;
    const x = clamp((e.clientX - d.rect.left) / d.k - d.dx, 0, PANEL_W - SIZE);
    const y = clamp((e.clientY - d.rect.top) / d.k - d.dy, 0, PANEL_H - SIZE);
    setPieces((ps) => ps.map((p) => (p.i === d.i ? { ...p, x, y } : p)));
  }
  function onUp() {
    const d = dragRef.current;
    dragRef.current = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    if (!d) return;
    if (!d.moved) { setSel((s) => (s === d.i ? null : d.i)); return; } // a tap = pick up
    setPieces((ps) => ps.map((p) => {
      if (p.i !== d.i) return p;
      const s = slotXY(p.i);
      if (Math.hypot(p.x - s.x, p.y - s.y) < SIZE * 0.55) return { ...p, placed: true, x: s.x, y: s.y };
      // dropped on the board but in the wrong spot → flash that spot; either way back to the tray
      const cx = p.x + SIZE / 2 - BOARD_LEFT, cy = p.y + SIZE / 2 - BOARD_TOP;
      if (cx >= 0 && cy >= 0 && cx < BOARD && cy < BOARD) flashWrong(Math.floor(cy / SIZE) * GRID + Math.floor(cx / SIZE));
      return { ...p, x: p.hx, y: p.hy };
    }));
    setSel(null);
  }
  function onDown(e, i) {
    const p = pieces.find((x) => x.i === i);
    if (!p || p.placed) return;
    const rect = panelRef.current.getBoundingClientRect();
    dragRef.current = { i, k, rect, sx: e.clientX, sy: e.clientY, moved: false, dx: (e.clientX - rect.left) / k - p.x, dy: (e.clientY - rect.top) / k - p.y };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // ---- tap / keyboard ----
  function trySlot(slot) {
    if (sel == null) return;
    if (sel === slot) { place(sel); setSel(null); setMsg("Placed."); }
    else { flashWrong(slot); setMsg("Not this spot — try another."); }
  }

  if (!pieces) return null;
  const occupied = new Set(pieces.filter((p) => p.placed).map((p) => p.i));

  return (
    <div style={{ width: PANEL_W * k, height: PANEL_H * k, flex: "none" }}>
      <div ref={panelRef} style={{ position: "relative", width: PANEL_W, height: PANEL_H, transform: `scale(${k})`, transformOrigin: "0 0", padding: 0, overflow: "hidden", borderRadius: 28, border: "6px solid #fff", background: "linear-gradient(160deg,#4a9be0,#1f5fa8)", boxShadow: "0 22px 55px rgba(15,55,110,.5), 0 0 0 3px rgba(95,176,238,.5)", animation: "pop-in-lg .3s ease-out both" }}>
        <div style={{ textAlign: "center", paddingTop: 16, color: "#fff", fontSize: 22, letterSpacing: 1, textShadow: "0 2px 4px rgba(0,0,0,.35)" }}>REASSEMBLE THE X-RAY</div>

        {/* dark viewer behind the board */}
        <div style={{ position: "absolute", left: BOARD_LEFT - 10, top: BOARD_TOP - 10, width: BOARD + 20, height: BOARD + 20, background: "rgba(12,28,52,.6)", borderRadius: 14, boxShadow: "inset 0 0 26px rgba(95,176,238,.45)" }} />

        {/* board slots — buttons while a piece is picked up; dashed guides fade out once solved */}
        {[...Array(GRID * GRID)].map((_, i) => {
          const s = slotXY(i);
          const free = !occupied.has(i);
          const target = sel != null && free;
          return (
            <button key={"s" + i} type="button" tabIndex={target ? 0 : -1} aria-label={`Board spot ${i + 1}`} onClick={() => trySlot(i)} disabled={!target}
              style={{ position: "absolute", left: s.x, top: s.y, width: SIZE, height: SIZE, padding: 0, background: wrongSlot === i ? "rgba(224,53,107,.45)" : target ? "rgba(255,255,255,.08)" : "transparent", border: `${target ? 2 : 1}px dashed ${wrongSlot === i ? "#ff6f91" : target ? "rgba(255,255,255,.7)" : "rgba(255,255,255,.25)"}`, boxSizing: "border-box", opacity: solved ? 0 : 1, transition: "opacity .45s ease, background .15s", cursor: target ? "pointer" : "default", zIndex: target ? 6 : 0 }} />
          );
        })}

        {/* pieces — white seams dissolve when solved so the film becomes whole */}
        {pieces.map((p) => {
          const picked = sel === p.i;
          return (
            <div
              key={p.i}
              role={p.placed ? undefined : "button"}
              tabIndex={p.placed ? -1 : 0}
              aria-label={p.placed ? undefined : `X-ray piece${picked ? ", picked up" : ""}`}
              aria-pressed={p.placed ? undefined : picked}
              onPointerDown={(e) => onDown(e, p.i)}
              onKeyDown={(e) => { if (!p.placed && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setSel(picked ? null : p.i); } }}
              style={{
                position: "absolute", left: p.x, top: p.y, width: SIZE, height: SIZE,
                ...sliceStyle(p.i),
                transition: dragRef.current?.i === p.i ? "none" : "box-shadow .2s, border-color .45s ease, left .18s, top .18s",
                cursor: p.placed ? "default" : "grab",
                borderRadius: solved ? 0 : 5,
                border: `${picked ? 3 : 2}px solid ${solved ? "transparent" : picked ? "#ffb43d" : "#fff"}`,
                boxShadow: p.placed ? "none" : picked ? "0 0 0 4px rgba(255,180,61,.45), 0 8px 18px rgba(0,0,0,.45)" : "0 5px 14px rgba(0,0,0,.4)",
                zIndex: p.placed ? 1 : picked ? 7 : 5, touchAction: "none",
              }}
              title={p.placed ? "" : "Drag onto the board, or tap then tap a spot"}
            />
          );
        })}

        {/* solved — once the grid has dissolved, sweep a green scan + COMPLETE */}
        {scanning && (
          <>
            <div style={{ position: "absolute", left: BOARD_LEFT, top: BOARD_TOP, width: BOARD, height: BOARD, borderRadius: 6, border: "2px solid #2bd67b", pointerEvents: "none", zIndex: 8, animation: "xray-glow 1s ease-in-out 2" }} />
            <div style={{ position: "absolute", left: BOARD_LEFT, top: BOARD_TOP, width: BOARD, height: BOARD, borderRadius: 6, overflow: "hidden", pointerEvents: "none", zIndex: 9 }}>
              <div style={{ position: "absolute", left: 0, right: 0, height: 6, background: "linear-gradient(90deg,transparent,#2bd67b,transparent)", boxShadow: "0 0 16px 5px rgba(43,214,123,.75)", animation: "xray-scan 1.3s linear 1" }} />
            </div>
            <div style={{ position: "absolute", left: 0, right: 0, top: BOARD_TOP + BOARD + 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: "#fff", fontSize: 24, letterSpacing: 2, zIndex: 10 }}>
              <span style={{ display: "inline-flex", width: 32, height: 32, borderRadius: "50%", background: "#15803d", alignItems: "center", justifyContent: "center" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
              </span>
              COMPLETE
            </div>
          </>
        )}
        <span className="sr-only" role="status" aria-live="polite">{msg}</span>
      </div>
    </div>
  );
}
