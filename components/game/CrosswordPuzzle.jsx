"use client";

import { useEffect, useMemo, useRef, useState } from "react";

// Crossword that checks each WORD on its own: once a word's squares are filled it
// locks green if correct (resumable). Solving every word fires onAllSolved.
// data = { rows, cols, entries:[{num,row,col,dir,answer,clue}], prefill:["r,c"] }
const isLetter = (ch) => /[A-Z]/.test(ch);

export default function CrosswordPuzzle({ data, solvedInit = [], onWordSolved, onAllSolved, highlight = false }) {
  const model = useMemo(() => buildModel(data), [data]);
  const { cellMap, entries, editableKeys, entryCells, rMin, rMax, cMin, cMax, given } = model;
  const colCount = cMax - cMin + 1;
  const rowCount = rMax - rMin + 1;
  const initSolved = (solvedInit || []).filter((i) => i >= 0 && i < entries.length);

  const [solved, setSolved] = useState(() => new Set(initSolved));
  const solvedCells = useMemo(() => { const s = new Set(); solved.forEach((id) => (entryCells[id] || []).forEach((k) => s.add(k))); return s; }, [solved, entryCells]);
  const fixed = (k) => given.has(k) || solvedCells.has(k);

  // pre-fill given + already-solved letters
  const [values, setValues] = useState(() => {
    const o = {};
    given.forEach((k) => { o[k] = cellMap[k].sol; });
    initSolved.forEach((id) => (entryCells[id] || []).forEach((k) => { if (isLetter(cellMap[k].sol)) o[k] = cellMap[k].sol; }));
    return o;
  });
  const initSolvedCells = new Set(); initSolved.forEach((id) => (entryCells[id] || []).forEach((k) => initSolvedCells.add(k)));
  const [active, setActive] = useState(() => ({ key: editableKeys.find((k) => !given.has(k) && !initSolvedCells.has(k)) || null, dir: "across" }));
  const [wrong, setWrong] = useState(() => new Set());
  const [flashWord, setFlashWord] = useState(null);   // entry id flashing green
  const [celebrating, setCelebrating] = useState(false); // full green-wave when all solved
  const [cellPx, setCellPx] = useState(32);
  const inputs = useRef({});
  const wrapRef = useRef(null);

  // size cells to the actual container width so the grid never overflows the card
  useEffect(() => {
    const el = wrapRef.current;
    const calc = () => {
      const w = (el ? el.clientWidth : (typeof window !== "undefined" ? window.innerWidth : 800)) - 8;
      setCellPx(Math.max(20, Math.min(40, Math.floor(w / colCount))));
    };
    calc();
    let ro;
    if (el && typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(calc); ro.observe(el); }
    window.addEventListener("resize", calc);
    return () => { window.removeEventListener("resize", calc); if (ro) ro.disconnect(); };
  }, [colCount]);

  // check each WORD as it gets filled — lock & green if correct, flag red if wrong
  useEffect(() => {
    for (const e of entries) {
      if (solved.has(e.id)) continue;
      const cells = (entryCells[e.id] || []).filter((k) => isLetter(cellMap[k].sol));
      if (cells.length === 0) continue;
      const allFilled = cells.every((k) => fixed(k) || values[k]);
      if (!allFilled) continue;
      const ok = cells.every((k) => (fixed(k) ? true : values[k] === cellMap[k].sol));
      if (ok) {
        const next = new Set(solved); next.add(e.id);
        setSolved(next);
        setFlashWord(e.id);
        setTimeout(() => setFlashWord((f) => (f === e.id ? null : f)), 950);
        setWrong((w) => { const n = new Set(w); cells.forEach((k) => n.delete(k)); return n; });
        if (onWordSolved) onWordSolved([...next]);
        if (next.size === entries.length) { setCelebrating(true); if (onAllSolved) onAllSolved(); }
        return; // one word per pass; the state change re-runs this effect for the rest
      } else {
        setWrong((w) => { const n = new Set(w); cells.forEach((k) => { if (!fixed(k) && values[k] && values[k] !== cellMap[k].sol) n.add(k); }); return n; });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, solved]);

  function focusKey(k) { const el = inputs.current[k]; if (el) el.focus(); }

  function step(key, dir, delta) {
    let [r, c] = key.split(",").map(Number);
    for (;;) {
      if (dir === "across") c += delta; else r += delta;
      const k = `${r},${c}`;
      const cell = cellMap[k];
      if (!cell) return null;
      if (isLetter(cell.sol) && !fixed(k)) return k; // skip separators, given & solved cells
    }
  }

  function onFocusCell(key) {
    const cell = cellMap[key];
    let dir = active.dir;
    if (dir === "across" && cell.acrossId == null) dir = "down";
    if (dir === "down" && cell.downId == null) dir = "across";
    setActive({ key, dir });
  }

  function onClickCell(key) {
    const cell = cellMap[key];
    if (active.key === key && cell.acrossId != null && cell.downId != null) {
      setActive((a) => ({ key, dir: a.dir === "across" ? "down" : "across" }));
    }
  }

  function onChangeCell(key, e) {
    const ch = (e.target.value.toUpperCase().match(/[A-Z]/g) || []).pop() || "";
    setValues((p) => ({ ...p, [key]: ch }));
    if (wrong.has(key)) setWrong((w) => { const n = new Set(w); n.delete(key); return n; });
    if (ch) { const nk = step(key, active.dir, 1); if (nk) focusKey(nk); }
  }

  function onKeyDownCell(key, e) {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (values[key]) setValues((p) => ({ ...p, [key]: "" }));
      else { const pk = step(key, active.dir, -1); if (pk) { focusKey(pk); setValues((p) => ({ ...p, [pk]: "" })); } }
    } else if (e.key === "ArrowRight") { const k = step(key, "across", 1); if (k) { setActive({ key: k, dir: "across" }); focusKey(k); } }
    else if (e.key === "ArrowLeft") { const k = step(key, "across", -1); if (k) { setActive({ key: k, dir: "across" }); focusKey(k); } }
    else if (e.key === "ArrowDown") { const k = step(key, "down", 1); if (k) { setActive({ key: k, dir: "down" }); focusKey(k); } }
    else if (e.key === "ArrowUp") { const k = step(key, "down", -1); if (k) { setActive({ key: k, dir: "down" }); focusKey(k); } }
    else if (e.key === " ") { e.preventDefault(); onClickCell(key); }
  }

  function selectEntry(en) {
    const k = `${en.row},${en.col}`;
    setActive({ key: k, dir: en.dir });
    setTimeout(() => focusKey(k), 0);
  }

  // cells of the active word → highlight
  const activeEntryId = active.key && cellMap[active.key]
    ? (active.dir === "across" ? cellMap[active.key].acrossId : cellMap[active.key].downId)
    : null;
  const activeWord = activeEntryId != null ? new Set(entryCells[activeEntryId]) : new Set();
  const flashSet = flashWord != null ? new Set(entryCells[flashWord] || []) : null;

  const across = entries.filter((e) => e.dir === "across");
  const down = entries.filter((e) => e.dir === "down");
  const fontPx = Math.round(cellPx * 0.5);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, width: "100%" }}>
      {/* grid (sized to the card via wrapRef; scrolls only if it still can't fit) */}
      <div ref={wrapRef} style={{ width: "100%", overflowX: "auto", display: "flex", justifyContent: "center" }}>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${colCount}, ${cellPx}px)`, gridAutoRows: `${cellPx}px`, padding: 10, borderRadius: "var(--opd-radius)", background: "linear-gradient(135deg,#eaf4ff 0%,#eaf4ff 45%,#fff1e6 100%)", boxShadow: "0 10px 26px rgba(31,95,168,.18), inset 0 2px 0 rgba(255,255,255,.7)" }}>
          {Array.from({ length: rowCount }).map((_, ri) =>
            Array.from({ length: colCount }).map((__, ci) => {
              const r = rMin + ri, c = cMin + ci;
              const key = `${r},${c}`;
              const cell = cellMap[key];
              if (!cell) return <div key={key} />;
              const locked = !isLetter(cell.sol);
              const inWord = activeWord.has(key);
              const isCur = active.key === key;
              const isWrong = wrong.has(key);
              const wave = celebrating
                ? { animation: "cw-win .8s ease both", animationDelay: `${(ri + ci) * 55}ms` }
                : (flashSet && flashSet.has(key) ? { animation: "cw-win .85s ease both" } : null);
              if (locked) {
                return (
                  <div key={key} style={{ width: cellPx, height: cellPx, border: "var(--opd-border)", background: "#e7eef5", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--opd-muted)", fontSize: fontPx }}>
                    {cell.sol === "_" ? "·" : cell.sol}
                  </div>
                );
              }
              // pre-revealed (given) letter — shown filled & locked (blue)
              if (given.has(key)) {
                return (
                  <div key={key} style={{ position: "relative", width: cellPx, height: cellPx, border: inWord ? "2px solid var(--opd-purple-l)" : "1px solid var(--opd-line)", background: "#eef6fb", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--opd-purple-d)", fontSize: fontPx, fontWeight: 700, ...(wave || {}) }}>
                    {cell.num != null && <span style={{ position: "absolute", top: 1, left: 2, fontSize: Math.max(8, Math.round(cellPx * 0.26)), color: "var(--opd-muted)", lineHeight: 1, fontFamily: "'IBM Plex Mono',monospace" }}>{cell.num}</span>}
                    {cell.sol}
                  </div>
                );
              }
              // a correctly-solved word — locked green
              if (solvedCells.has(key)) {
                return (
                  <div key={key} style={{ position: "relative", width: cellPx, height: cellPx, border: "1px solid #2bd67b", background: "var(--opd-success-bg)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--opd-success-text)", fontSize: fontPx, fontWeight: 700, ...(wave || {}) }}>
                    {cell.num != null && <span style={{ position: "absolute", top: 1, left: 2, fontSize: Math.max(8, Math.round(cellPx * 0.26)), color: "#5a9c78", lineHeight: 1, fontFamily: "'IBM Plex Mono',monospace" }}>{cell.num}</span>}
                    {cell.sol}
                  </div>
                );
              }
              return (
                <div key={key} style={{ position: "relative", width: cellPx, height: cellPx }}>
                  {cell.num != null && <span style={{ position: "absolute", top: 1, left: 2, fontSize: Math.max(8, Math.round(cellPx * 0.26)), color: "var(--opd-muted)", lineHeight: 1, pointerEvents: "none", fontFamily: "'IBM Plex Mono',monospace" }}>{cell.num}</span>}
                  <input
                    ref={(el) => { inputs.current[key] = el; }}
                    value={values[key] || ""}
                    onChange={(e) => onChangeCell(key, e)}
                    onKeyDown={(e) => onKeyDownCell(key, e)}
                    onFocus={() => onFocusCell(key)}
                    onClick={() => onClickCell(key)}
                    inputMode="text"
                    autoCapitalize="characters"
                    aria-label={`cell ${r},${c}`}
                    style={{
                      width: cellPx, height: cellPx, textAlign: "center", textTransform: "uppercase",
                      fontSize: fontPx, fontWeight: 600, color: isWrong ? "var(--opd-danger-text)" : "var(--opd-ink)",
                      border: isWrong ? "2px solid #e0356b" : isCur ? "2px solid var(--opd-amber-d)" : inWord ? "1px solid var(--opd-purple-l)" : "1px solid #cfe0ef",
                      background: isWrong ? "var(--opd-danger-bg)" : isCur ? "#fff4dc" : inWord ? "#e3f1ff" : "#fff",
                      outline: "none", padding: 0, borderRadius: 3, caretColor: "var(--opd-amber-d)",
                      boxShadow: isCur ? "0 0 0 3px rgba(245,144,20,.25)" : "none",
                      ...(wave || {}),
                    }}
                    readOnly={celebrating}
                  />
                  {highlight && !values[key] && (
                    <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#bcd0e3", fontSize: fontPx, fontWeight: 600, pointerEvents: "none" }}>{cell.sol}</span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* words-solved progress */}
      <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, color: "var(--opd-purple-d)", background: "var(--opd-chip-bg)", border: "var(--opd-chip-border)", padding: "5px 14px", borderRadius: 999 }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--opd-success)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
        WORDS {solved.size}/{entries.length}
      </div>

      {/* clues — ACROSS (blue) / DOWN (coral); solved = green + check */}
      <div style={{ display: "flex", gap: 22, flexWrap: "wrap", justifyContent: "center", width: "100%", maxWidth: 720, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
        {[["ACROSS", across, "var(--opd-purple)", "#e7f1ff", "var(--opd-purple-d)"], ["DOWN", down, "var(--opd-coral)", "#fff0f4", "var(--opd-danger-text)"]].map(([label, list, accent, tint, ink]) => (
          <div key={label} style={{ flex: "1 1 260px", minWidth: 0 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 7, fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, letterSpacing: 1, color: "#fff", background: ink, padding: "4px 12px", borderRadius: "var(--opd-radius)", marginBottom: 9, boxShadow: `0 4px 10px ${accent === "var(--opd-coral)" ? "rgba(255,111,145,.4)" : "rgba(31,95,168,.3)"}` }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{label === "ACROSS" ? <path d="M5 12h14M13 6l6 6-6 6" /> : <path d="M12 5v14M6 13l6 6 6-6" />}</svg>
              {label}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {list.map((en) => {
                const isActive = en.id === activeEntryId;
                const isSolved = solved.has(en.id);
                const col = isSolved ? "var(--opd-success)" : accent;
                return (
                  <button key={en.id} onClick={() => selectEntry(en)} style={{ display: "flex", alignItems: "center", gap: 7, textAlign: "left", border: isActive ? `2px solid ${col}` : "1px solid var(--opd-line)", borderLeftWidth: 4, borderLeftColor: col, background: isSolved ? "var(--opd-success-bg)" : isActive ? tint : "#fff", borderRadius: 10, padding: "8px 11px", cursor: "pointer", fontSize: 15, lineHeight: 1.4, color: "var(--opd-ink)", boxShadow: isActive ? `0 4px 12px ${accent === "var(--opd-coral)" ? "rgba(255,111,145,.22)" : "rgba(31,95,168,.16)"}` : "none", transition: "background .12s, box-shadow .12s" }}>
                    {isSolved && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--opd-success)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}><path d="M20 6L9 17l-5-5" /></svg>}
                    <span className="opd-read" style={{ minWidth: 0 }}><b style={{ color: isSolved ? "var(--opd-success-text)" : ink }}>{en.num}.</b> {en.clue} <span style={{ color: "var(--opd-muted)" }}>({en.letters})</span></span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {highlight && (
        <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, color: "var(--opd-muted)" }}>
          Tip: tap a clue, type the answer — each word locks green on its own. You can solve a few now and finish the rest later!
        </div>
      )}
    </div>
  );
}

function buildModel(data) {
  const rows = data?.rows || 0;
  const cols = data?.cols || 0;
  const cellMap = {};
  const entryCells = {};
  const entries = (data?.entries || []).map((e, i) => ({
    ...e,
    id: i,
    answer: String(e.answer || "").toUpperCase(),
    letters: String(e.answer || "").replace(/[^A-Za-z]/g, "").length,
  }));
  entries.forEach((e) => {
    entryCells[e.id] = [];
    for (let k = 0; k < e.answer.length; k++) {
      const r = e.dir === "down" ? e.row + k : e.row;
      const c = e.dir === "across" ? e.col + k : e.col;
      const key = `${r},${c}`;
      const cell = cellMap[key] || { r, c, sol: e.answer[k] };
      cell.sol = e.answer[k];
      if (e.dir === "across") cell.acrossId = e.id; else cell.downId = e.id;
      if (k === 0) cell.num = e.num;
      cellMap[key] = cell;
      entryCells[e.id].push(key);
    }
  });
  const editableKeys = Object.keys(cellMap).filter((k) => isLetter(cellMap[k].sol));
  // pre-revealed (given) letter cells — shown filled & locked from the start
  const given = new Set((Array.isArray(data?.prefill) ? data.prefill : []).filter((k) => cellMap[k] && isLetter(cellMap[k].sol)));
  // crop to the bounding box of the used cells (canvas may be much larger, e.g. 24×24)
  const used = Object.values(cellMap);
  const rMin = used.length ? Math.min(...used.map((c) => c.r)) : 0;
  const rMax = used.length ? Math.max(...used.map((c) => c.r)) : 0;
  const cMin = used.length ? Math.min(...used.map((c) => c.c)) : 0;
  const cMax = used.length ? Math.max(...used.map((c) => c.c)) : 0;
  return { rows, cols, cellMap, entries, editableKeys, entryCells, rMin, rMax, cMin, cMax, given };
}
