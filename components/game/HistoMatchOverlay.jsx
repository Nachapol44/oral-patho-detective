"use client";

import { useEffect, useMemo, useRef, useState } from "react";

// Histology labeling game — replaces the crossword before the histo quiz.
// Empty boxes sit on the slide; drag the correct term from the pool into each box.
//   correct → box locks green (+points)   wrong → red shake, chip stays in the pool
// Gated: every box must be labeled before continuing to the quiz.
//   boxPts  : points awarded per correct box (pool split across boxes)
//   data    : { enabled, boxes:[{x,y,answer}], distractors:[..] }
const norm = (s) => String(s || "").trim().toLowerCase();
// a box has an anchor point on the feature (ax,ay) and the label box position (bx,by),
// joined by a leader line. Older data only had {x,y} → treat it as both.
const anchorOf = (b) => ({ x: b.ax != null ? b.ax : b.x || 0, y: b.ay != null ? b.ay : b.y || 0 });
const boxOf = (b) => ({ x: b.bx != null ? b.bx : b.x || 0, y: b.by != null ? b.by : b.y || 0 });

// onAnswer(isCorrect): fires when a term is dropped on a box (right or wrong), e.g. the patient reacts
export default function HistoMatchOverlay({ open, id, image, data, isTutorial = false, boxPts = 0, onPoints, onContinue, onChange, onAnswer }) {
  const boxes = data && Array.isArray(data.boxes) ? data.boxes : [];
  const boxRefs = useRef([]);
  const dragRef = useRef(null);              // active chip while dragging
  const startRef = useRef({ x: 0, y: 0 });
  const [solved, setSolved] = useState({});  // boxIndex -> placed term
  const [wrong, setWrong] = useState(null);  // boxIndex flashing red
  const [drag, setDrag] = useState(null);    // ghost { key, text, x, y, returning }
  const [imgOk, setImgOk] = useState(true);
  const [done, setDone] = useState(false);
  const [hoverBox, setHoverBox] = useState(null); // box the pointer is over/near while dragging
  const [guide, setGuide] = useState(null);       // tutorial: {fx,fy,tx,ty} demo-hand path
  // drag near the top/bottom edge scrolls the overlay, so a box that is off-screen
  // (tablets, long term pools) can still be reached mid-drag
  const scrollRef = useRef(null);
  const edgeRef = useRef(0);                       // -1 scroll up, 1 scroll down, 0 none
  const rafRef = useRef(0);
  const chipRefs = useRef({});                     // pool chip DOM nodes (key → el)

  // pool = every answer + distractors, shuffled once per open
  const pool0 = useMemo(() => {
    const all = [
      ...boxes.map((b, i) => ({ key: "a" + i, text: b.answer })),
      ...((data && data.distractors) || []).filter(Boolean).map((t, i) => ({ key: "d" + i, text: t })),
    ];
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    return all;
  }, [data]);
  const [pool, setPool] = useState(pool0);

  useEffect(() => { if (open) { setPool(pool0); setSolved({}); setDone(false); setWrong(null); } }, [open, pool0]);

  // persist solved count (for Quests) + celebrate when all labeled
  useEffect(() => {
    if (!open) return;
    try { sessionStorage.setItem(`opd:${id}:match`, JSON.stringify(Object.keys(solved).map(Number))); } catch {}
    if (onChange) onChange();
    if (boxes.length > 0 && Object.keys(solved).length >= boxes.length && !done) setDone(true);
  }, [solved, open]);

  const lastRef = useRef({ x: 0, y: 0 });
  // forgiving hit-test: an empty box counts if the pointer is inside it (padded),
  // otherwise snap to the nearest empty box whose centre is within RADIUS.
  function nearestBox(cx, cy) {
    const PAD = 34, RADIUS = 130;
    let inHit = -1, inD = Infinity, nrHit = -1, nrD = RADIUS;
    boxRefs.current.forEach((el, i) => {
      if (!el || solved[i] != null) return;
      const r = el.getBoundingClientRect();
      const bx = r.left + r.width / 2, by = r.top + r.height / 2;
      const d = Math.hypot(cx - bx, cy - by);
      if (cx >= r.left - PAD && cx <= r.right + PAD && cy >= r.top - PAD && cy <= r.bottom + PAD) { if (d < inD) { inD = d; inHit = i; } }
      if (d < nrD) { nrD = d; nrHit = i; }
    });
    return inHit >= 0 ? inHit : nrHit;
  }
  function detach() {
    edgeRef.current = 0;
    if (rafRef.current) { clearInterval(rafRef.current); rafRef.current = 0; }
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    setHoverBox(null);
  }
  function endDrag(cx, cy) {
    detach();
    const chip = dragRef.current; dragRef.current = null;
    if (!chip) { setDrag(null); return; }
    const hit = nearestBox(cx, cy);
    if (hit >= 0 && norm(boxes[hit].answer) === norm(chip.text)) {
      setDrag(null);
      setSolved((s) => ({ ...s, [hit]: chip.text }));
      setPool((p) => p.filter((c) => c.key !== chip.key));
      try { const v = (Number(sessionStorage.getItem(`opd:${id}:points`)) || 0) + boxPts; sessionStorage.setItem(`opd:${id}:points`, String(v)); if (onPoints) onPoints(v); } catch {}
      if (onAnswer) onAnswer(true);
      return;
    }
    // wrong (or dropped on nothing) → shake the box (if any) and bounce the chip back
    if (hit >= 0) { setWrong(hit); setTimeout(() => setWrong((w) => (w === hit ? null : w)), 480); if (onAnswer) onAnswer(false); }
    setDrag({ ...chip, x: startRef.current.x, y: startRef.current.y, returning: true });
    setTimeout(() => setDrag(null), 200);
  }
  function onMove(e) {
    if (!dragRef.current) return;
    lastRef.current = { x: e.clientX, y: e.clientY };
    setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d));
    setHoverBox(nearestBox(e.clientX, e.clientY));
    const EDGE = 80;
    edgeRef.current = e.clientY < EDGE ? -1 : e.clientY > window.innerHeight - EDGE ? 1 : 0;
    if (edgeRef.current && !rafRef.current) rafRef.current = setInterval(edgeScroll, 16);
  }
  // keeps scrolling while the finger rests at the edge (no pointermove events then)
  function edgeScroll() {
    const el = scrollRef.current;
    if (!dragRef.current || !edgeRef.current || !el) { clearInterval(rafRef.current); rafRef.current = 0; return; }
    el.scrollTop += edgeRef.current * 10;
    setHoverBox(nearestBox(lastRef.current.x, lastRef.current.y)); // boxes moved under the finger
  }
  function onUp(e) {
    const cx = e && Number.isFinite(e.clientX) ? e.clientX : lastRef.current.x;
    const cy = e && Number.isFinite(e.clientY) ? e.clientY : lastRef.current.y;
    endDrag(cx, cy);
  }
  function onDown(e, chip) {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    startRef.current = { x: e.clientX, y: e.clientY };
    lastRef.current = { x: e.clientX, y: e.clientY };
    dragRef.current = chip;
    setDrag({ ...chip, x: e.clientX, y: e.clientY });
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }
  useEffect(() => () => detach(), []);

  // tutorial: point the player from the correct term to the next empty box
  const dragging = !!drag;
  const guideIdx = isTutorial ? boxes.findIndex((_, i) => solved[i] == null) : -1;
  const guideChip = guideIdx >= 0 ? pool.find((c) => norm(c.text) === norm(boxes[guideIdx].answer)) : null;
  useEffect(() => {
    if (!open || !isTutorial || dragging || guideIdx < 0 || !guideChip) { setGuide(null); return; }
    let raf = 0;
    const measure = () => {
      const chipEl = chipRefs.current[guideChip.key];
      const boxEl = boxRefs.current[guideIdx];
      if (!chipEl || !boxEl) { setGuide(null); return; }
      const c = chipEl.getBoundingClientRect(), b = boxEl.getBoundingClientRect();
      setGuide({ fx: c.left + c.width / 2, fy: c.top + c.height / 2, tx: b.left + b.width / 2, ty: b.top + b.height / 2 });
    };
    raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", measure); };
  }, [open, isTutorial, dragging, guideIdx, guideChip && guideChip.key, imgOk]);

  if (!open || !boxes.length) return null;
  const count = Object.keys(solved).length;

  return (
    <div ref={scrollRef} style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(8,28,52,.62)", backdropFilter: "blur(3px)", overflowY: "auto", display: "flex", padding: "20px 12px", animation: "opd-fade .25s ease both" }}>
      {/* width is sized from the screen height (globals.css .match-card) so the slide, term pool and button fit without scrolling */}
      <div className="opd-card match-card" style={{ position: "relative", width: "100%", margin: "auto", padding: "20px 18px 24px", background: "linear-gradient(180deg,#ffffff 0%,#f4f9ff 100%)", animation: "pop-in-lg .4s cubic-bezier(.34,1.56,.64,1) both" }}>

        {/* title */}
        <div style={{ textAlign: "center", marginBottom: 6 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10, color: "#fff", fontSize: 19, letterSpacing: 1.3, background: "linear-gradient(135deg,#5fb0ee 0%,#2f86d6 55%,#7a5cf0 100%)", padding: "9px 22px", borderRadius: 24, boxShadow: "0 8px 22px rgba(47,134,214,.4)", border: "2px solid #fff" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
            LABEL THE SLIDE
          </span>
        </div>
        <p style={{ textAlign: "center", color: "var(--opd-muted)", fontSize: 15, marginBottom: 14, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
          Drag each term onto its empty box. Correct answers lock <b style={{ color: "#15803d" }}>green</b>; wrong ones bounce back. Label every box to continue.
        </p>

        {done && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 9, background: "#e9faf0", border: "2px solid #2bd67b", color: "#15803d", borderRadius: 12, padding: "9px 14px", marginBottom: 14, fontSize: 16, animation: "opd-pop .25s ease-out both" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
            <b>All labeled — great eye!</b>
          </div>
        )}

        {/* slide with the empty/solved boxes overlaid */}
        <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", borderRadius: 14, overflow: "hidden", border: "3px solid var(--opd-line)", background: imgOk ? "#0d0f14" : "linear-gradient(135deg,#f3d9ea,#e7c6dd)", boxShadow: "inset 0 0 40px rgba(0,0,0,.35)" }}>
          {image && imgOk && <img src={image} alt="histology" onError={() => setImgOk(false)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}

          {/* leader lines: from each feature point to its label box */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}>
            {boxes.map((b, i) => {
              const a = anchorOf(b), p = boxOf(b); const on = solved[i] != null;
              // dark navy edge under a white dash (green once solved), so the line reads on any stain colour
              return (
                <g key={i}>
                  <line x1={a.x} y1={a.y} x2={p.x} y2={p.y} stroke="var(--opd-ink)" strokeOpacity="0.85" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: on ? 6 : 5.5 }} />
                  <line x1={a.x} y1={a.y} x2={p.x} y2={p.y} stroke={on ? "#21b378" : "#ffffff"} strokeLinecap="round" strokeDasharray={on ? "0" : "7 5"} vectorEffect="non-scaling-stroke" style={{ strokeWidth: on ? 3 : 2.5 }} />
                </g>
              );
            })}
          </svg>
          {/* feature dots (anchors) */}
          {boxes.map((b, i) => {
            const a = anchorOf(b), on = solved[i] != null;
            return <span key={"a" + i} style={{ position: "absolute", left: `${a.x}%`, top: `${a.y}%`, transform: "translate(-50%,-50%)", width: 16, height: 16, borderRadius: "50%", background: on ? "#21b378" : "#fff", border: `3px solid ${on ? "#0f7a52" : "var(--opd-ink)"}`, boxShadow: "0 0 0 3px rgba(255,255,255,.85)", zIndex: 2, pointerEvents: "none" }} />;
          })}

          {/* label boxes (drop targets) */}
          {boxes.map((b, i) => {
            const p = boxOf(b); const on = solved[i] != null;
            const hover = dragging && hoverBox === i && !on;      // pointer is over/near this box
            const guideT = !dragging && guideIdx === i && !on;    // tutorial: this is the box to aim for
            return (
              <div key={i} ref={(el) => (boxRefs.current[i] = el)}
                style={{
                  position: "absolute", left: `${p.x}%`, top: `${p.y}%`,
                  minWidth: on ? 60 : 58, maxWidth: 190, minHeight: 34, padding: "7px 12px", borderRadius: 11, textAlign: "center",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, fontWeight: 600, lineHeight: 1.2,
                  border: on ? "2.5px solid #21b378" : wrong === i ? "2.5px solid #e0356b" : hover ? "3px solid #7bd0ff" : guideT ? "3px dashed var(--opd-amber)" : "2.5px dashed #ffffff",
                  background: on ? "rgba(233,250,240,.97)" : wrong === i ? "rgba(253,238,242,.97)" : hover ? "rgba(47,134,214,.62)" : guideT ? "rgba(90,58,0,.4)" : "rgba(16,30,48,.66)",
                  color: on ? "#15803d" : wrong === i ? "#b91c4b" : "#fff",
                  backdropFilter: on ? "none" : "blur(1px)",
                  boxShadow: on ? "0 6px 16px rgba(33,179,120,.35)" : hover ? "0 0 0 4px rgba(123,208,255,.35), 0 6px 18px rgba(0,0,0,.4)" : guideT ? "0 0 0 4px rgba(245,144,20,.28)" : "0 4px 12px rgba(0,0,0,.35)",
                  transform: `translate(-50%,-50%) scale(${hover ? 1.1 : 1})`,
                  transition: "transform .12s ease, box-shadow .12s ease, background .12s ease, border-color .12s ease",
                  animation: on ? "match-pop .32s cubic-bezier(.34,1.56,.64,1) both" : wrong === i ? "match-shake .45s ease both" : guideT ? "guide-pulse 1.4s ease-in-out infinite" : undefined,
                  zIndex: on ? 4 : hover ? 6 : 3,
                }}>
                {on ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#21b378" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                    {solved[i]}
                  </span>
                ) : (
                  <span style={{ letterSpacing: 2, opacity: .85 }}>• • •</span>
                )}
              </div>
            );
          })}
        </div>

        {/* progress */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 2px 10px" }}>
          <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, color: "var(--opd-accent-text)", letterSpacing: 0.5 }}>{count}/{boxes.length} LABELED</span>
          <div style={{ flex: 1, height: 8, borderRadius: 6, background: "#e6eef5", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${boxes.length ? (count / boxes.length) * 100 : 0}%`, background: "linear-gradient(90deg,#5fe0a0,#21b378)", borderRadius: 6, transition: "width .35s ease" }} />
          </div>
        </div>

        {/* pool bar */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", background: "#f8fbff", border: "2px dashed var(--opd-line)", borderRadius: 14, padding: "14px 12px", minHeight: 62 }}>
          {pool.length === 0 ? (
            <span style={{ color: "#9a8aa6", fontSize: 14, fontFamily: "'IBM Plex Sans Thai',sans-serif", alignSelf: "center" }}>Pool empty</span>
          ) : pool.map((c) => {
            const cue = !dragging && guideChip && c.key === guideChip.key; // tutorial: drag this one
            return (
              <div key={c.key} ref={(el) => { chipRefs.current[c.key] = el; }}
                className={"match-chip" + (drag && drag.key === c.key && !drag.returning ? " dragging" : "")}
                style={cue
                  ? { animation: "guide-bob 1.3s ease-in-out infinite", borderColor: "var(--opd-amber)", boxShadow: "0 0 0 4px rgba(245,144,20,.28), 0 7px 16px rgba(245,144,20,.3)" }
                  : { animation: "match-chip-in .25s ease both" }}
                onPointerDown={(e) => onDown(e, c)}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={cue ? "var(--opd-amber-d)" : "var(--opd-purple-l)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="6" r="1" /><circle cx="15" cy="6" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="9" cy="18" r="1" /><circle cx="15" cy="18" r="1" /></svg>
                {c.text}
              </div>
            );
          })}
        </div>

        {/* continue (gated until every box is labeled) */}
        <div style={{ textAlign: "center", marginTop: 18 }}>
          <button onClick={onContinue} disabled={!done}
            className={"opd-btn " + (done ? "btn-play" : "btn-2")}
            style={{ width: "auto", padding: "12px 32px", fontSize: 16, margin: "0 auto", opacity: done ? 1 : 0.5, cursor: done ? "pointer" : "not-allowed" }}>
            {done ? "Continue to quiz ▸" : "Label every box to continue"}
          </button>
        </div>
      </div>

      {/* drag ghost */}
      {drag && (
        <div className="match-chip match-ghost" style={{ left: drag.x, top: drag.y, transition: drag.returning ? "left .2s ease, top .2s ease" : "none" }}>
          {drag.text}
        </div>
      )}

      {/* tutorial demo — a hand travels from the highlighted term to its box, on a loop */}
      {guide && !dragging && (
        <div style={{ position: "fixed", left: 0, top: 0, zIndex: 110, pointerEvents: "none", "--fx": `${guide.fx}px`, "--fy": `${guide.fy}px`, "--tx": `${guide.tx}px`, "--ty": `${guide.ty}px`, animation: "guide-hand 2.1s ease-in-out infinite" }}>
          <svg width="46" height="46" viewBox="0 0 24 24" style={{ display: "block", transform: "translate(-3px,-2px)", filter: "drop-shadow(0 3px 6px rgba(0,0,0,.55))" }} fill="#ffffff" stroke="var(--opd-purple)" strokeWidth="1.1" strokeLinejoin="round">
            <path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-.5V4.8a1.5 1.5 0 0 1 3 0V11m0-.2V6.4a1.5 1.5 0 0 1 3 0V14c0 3.3-2.2 6-6 6h-1.2c-1.6 0-2.6-.7-3.5-1.9l-3.1-4.2a1.6 1.6 0 0 1 2.5-2L8 13.2z" />
          </svg>
        </div>
      )}
    </div>
  );
}
