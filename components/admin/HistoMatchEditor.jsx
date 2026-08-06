"use client";

import { useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

// Editor for the histology labeling game.
// value = { enabled, boxes:[{ax,ay,bx,by,answer}], distractors:[..] } | null
//   ax,ay = the feature point on the slide   bx,by = where the answer box sits
// Author flow: press on a feature and drag out to where the label box should go
// (a leader line connects them). Drag a box or its dot to reposition. Players drag
// the matching term from the pool into each empty box.
const clampPct = (v) => Math.max(0, Math.min(100, Math.round((Number(v) || 0) * 10) / 10));
const anchorOf = (b) => ({ x: b.ax != null ? b.ax : b.x || 0, y: b.ay != null ? b.ay : b.y || 0 });
const boxOf = (b) => ({ x: b.bx != null ? b.bx : b.x || 0, y: b.by != null ? b.by : b.y || 0 });
const cell = { fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, padding: "9px 11px", borderRadius: 9, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", outline: "none" };

export default function HistoMatchEditor({ id, value, onChange }) {
  const data = value && typeof value === "object" ? value : {};
  const enabled = data.enabled !== false;
  const rawBoxes = Array.isArray(data.boxes) ? data.boxes : [];
  // normalise legacy {x,y} → {ax,ay,bx,by}
  const boxes = rawBoxes.map((b) => ({ ax: anchorOf(b).x, ay: anchorOf(b).y, bx: boxOf(b).x, by: boxOf(b).y, answer: b.answer || "" }));
  const distractors = Array.isArray(data.distractors) ? data.distractors : [];
  const [sel, setSel] = useState(null);
  const [imgOk, setImgOk] = useState(true);
  const [draft, setDraft] = useState(null); // live { ax, ay, bx, by } while creating/dragging
  const frameRef = useRef(null);
  const gesture = useRef(null); // { type:'draft'|'box'|'anchor', index }

  const img = id != null && id !== "" ? supabase.storage.from("image").getPublicUrl(`histo/${id}_histo.png`).data.publicUrl : null;

  const emit = (next) => onChange({ enabled, boxes, distractors, ...next });
  const setBoxes = (b) => emit({ boxes: b });

  const posOf = (e) => {
    const r = frameRef.current.getBoundingClientRect();
    return { x: clampPct(((e.clientX - r.left) / r.width) * 100), y: clampPct(((e.clientY - r.top) / r.height) * 100) };
  };

  function onMove(e) {
    const g = gesture.current; if (!g) return;
    const p = posOf(e);
    if (g.type === "draft") setDraft((d) => ({ ...d, bx: p.x, by: p.y }));
    else if (g.type === "box") setBoxes(boxes.map((b, i) => (i === g.index ? { ...b, bx: p.x, by: p.y } : b)));
    else if (g.type === "anchor") setBoxes(boxes.map((b, i) => (i === g.index ? { ...b, ax: p.x, ay: p.y } : b)));
  }
  function onUp(e) {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    const g = gesture.current; gesture.current = null;
    if (g && g.type === "draft") {
      const p = posOf(e);
      const dist = Math.hypot(p.x - g.ax, p.y - g.ay);
      const bx = dist < 4 ? g.ax : p.x;                     // plain click → box just above the point
      const by = dist < 4 ? clampPct(g.ay - 11) : p.y;
      const next = [...boxes, { ax: g.ax, ay: g.ay, bx, by, answer: "" }];
      setBoxes(next); setSel(next.length - 1);
    }
    setDraft(null);
  }
  function startGesture(type, index, e) {
    e.preventDefault(); e.stopPropagation();
    gesture.current = { type, index };
    if (type === "draft") { const p = posOf(e); gesture.current.ax = p.x; gesture.current.ay = p.y; setDraft({ ax: p.x, ay: p.y, bx: p.x, by: p.y }); }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  const updBox = (i, patch) => setBoxes(boxes.map((b, k) => (k === i ? { ...b, ...patch } : b)));
  const delBox = (i) => { setBoxes(boxes.filter((_, k) => k !== i)); setSel(null); };

  return (
    <div>
      <label style={{ display: "inline-flex", alignItems: "center", gap: 9, marginBottom: 12, cursor: "pointer", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, color: "var(--opd-ink)" }}>
        <input type="checkbox" checked={enabled} onChange={(e) => emit({ enabled: e.target.checked })} style={{ width: 18, height: 18, accentColor: "#16a37b" }} />
        Show this labeling game in the game (players must finish it before the histology quiz)
      </label>

      <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 12.5, color: "#8a98a8", marginBottom: 10 }}>
        <b style={{ color: "var(--opd-purple)" }}>Press on a feature and drag out</b> to where the answer box should sit (a line connects them). Drag a box or its dot to move it. Type the correct term below.
      </div>

      <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
        {/* clickable slide */}
        <div style={{ flex: "1 1 400px", minWidth: 300 }}>
          <div ref={frameRef} onPointerDown={(e) => startGesture("draft", null, e)}
            style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", borderRadius: 12, overflow: "hidden", border: "2px solid var(--opd-line)", background: imgOk ? "#0d0f14" : "linear-gradient(135deg,#f3d9ea,#e7c6dd)", cursor: "crosshair", touchAction: "none", userSelect: "none" }}>
            {img && imgOk && <img src={img} alt="histology" onError={() => setImgOk(false)} draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", pointerEvents: "none" }} />}
            {!imgOk && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#a05a86", fontSize: 13, fontFamily: "'IBM Plex Sans Thai',sans-serif", pointerEvents: "none" }}>Upload a histology image first (Images ▸ Histology slide)</div>}

            {/* leader lines (live draft + saved) */}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}>
              {boxes.map((b, i) => <line key={i} x1={b.ax} y1={b.ay} x2={b.bx} y2={b.by} stroke={sel === i ? "#f59014" : "rgba(255,255,255,.9)"} strokeDasharray="1.4 1.2" style={{ strokeWidth: 1.5 }} vectorEffect="non-scaling-stroke" />)}
              {draft && <line x1={draft.ax} y1={draft.ay} x2={draft.bx} y2={draft.by} stroke="#2f86d6" strokeDasharray="1.4 1.2" style={{ strokeWidth: 1.5 }} vectorEffect="non-scaling-stroke" />}
            </svg>

            {/* anchor dots (draggable) */}
            {boxes.map((b, i) => (
              <span key={"a" + i} onPointerDown={(e) => { setSel(i); startGesture("anchor", i, e); }}
                title="Feature point (drag to move)"
                style={{ position: "absolute", left: `${b.ax}%`, top: `${b.ay}%`, transform: "translate(-50%,-50%)", width: 14, height: 14, borderRadius: "50%", background: sel === i ? "#f59014" : "#fff", border: "2px solid var(--opd-purple)", boxShadow: "0 1px 4px rgba(0,0,0,.5)", cursor: "grab", zIndex: 3 }} />
            ))}
            {draft && <span style={{ position: "absolute", left: `${draft.ax}%`, top: `${draft.ay}%`, transform: "translate(-50%,-50%)", width: 14, height: 14, borderRadius: "50%", background: "#2f86d6", border: "2px solid #fff", zIndex: 3, pointerEvents: "none" }} />}

            {/* label boxes (draggable) */}
            {boxes.map((b, i) => (
              <div key={"b" + i} onPointerDown={(e) => { setSel(i); startGesture("box", i, e); }}
                title="Answer box (drag to move)"
                style={{ position: "absolute", left: `${b.bx}%`, top: `${b.by}%`, transform: "translate(-50%,-50%)", minWidth: 34, padding: "4px 9px", borderRadius: 9, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap", cursor: "grab", border: `2.5px ${sel === i ? "solid #f59014" : "dashed #fff"}`, background: sel === i ? "rgba(255,240,214,.96)" : "rgba(20,40,70,.6)", color: sel === i ? "#8a5200" : "#fff", boxShadow: "0 3px 8px rgba(0,0,0,.4)", zIndex: 4 }}>
                {b.answer || "• • •"}
              </div>
            ))}
          </div>
        </div>

        {/* boxes + distractors */}
        <div style={{ flex: "1 1 300px", minWidth: 270 }}>
          <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-purple)", marginBottom: 8 }}>BOXES · {boxes.length}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {boxes.map((b, i) => (
              <div key={i} onClick={() => setSel(i)} style={{ border: `2px solid ${sel === i ? "var(--opd-purple)" : "var(--opd-line)"}`, borderRadius: 11, padding: 9, background: sel === i ? "#f3f9ff" : "#f8fbff" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ flex: "none", width: 22, height: 22, borderRadius: 7, background: "var(--opd-purple)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>{i + 1}</span>
                  <input style={{ ...cell, flex: 1 }} value={b.answer || ""} onChange={(e) => updBox(i, { answer: e.target.value })} placeholder="Correct term (e.g. Keratin pearl)" />
                  <button type="button" onClick={() => delBox(i)} title="Remove" style={{ flex: "none", width: 30, height: 30, borderRadius: 8, border: "2px solid #f6c9d6", background: "#fff", color: "#e0356b", cursor: "pointer" }}>×</button>
                </div>
              </div>
            ))}
            {boxes.length === 0 && <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#9a8aa6" }}>No boxes yet — press a feature on the slide and drag out to place a label box.</div>}
          </div>

          <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-coral)", margin: "16px 0 6px" }}>DISTRACTORS (wrong terms, one per line)</div>
          <textarea style={{ ...cell, width: "100%", minHeight: 76, resize: "vertical" }} value={distractors.join("\n")} onChange={(e) => emit({ distractors: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })} placeholder={"Granuloma\nDysplasia\nAmyloid"} />
          <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 12, color: "#8a98a8", marginTop: 6 }}>Pool = {boxes.length} correct term{boxes.length === 1 ? "" : "s"} + {distractors.length} distractor{distractors.length === 1 ? "" : "s"} (shuffled).</div>
        </div>
      </div>
    </div>
  );
}
