"use client";

import { useState } from "react";

// Visual crossword editor on a fixed 24×24 canvas.
// value = { rows, cols, enabled, entries:[{num,row,col,dir,answer,clue}] } | null
// Controlled: emits the whole object via onChange. Numbers are computed automatically.
const N = 24;
const clampN = (v) => Math.max(0, Math.min(N - 1, Number.isFinite(+v) ? Math.floor(+v) : 0));
const sanitize = (s) => String(s || "").toUpperCase().replace(/[^A-Z_]/g, "");

function withNumbers(entries) {
  const startKeys = [...new Set(entries.map((e) => `${e.row},${e.col}`))]
    .map((k) => k.split(",").map(Number))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const numBy = {};
  startKeys.forEach(([r, c], i) => { numBy[`${r},${c}`] = i + 1; });
  return entries.map((e) => ({
    num: numBy[`${e.row},${e.col}`],
    row: clampN(e.row), col: clampN(e.col),
    dir: e.dir === "down" ? "down" : "across",
    answer: sanitize(e.answer),
    clue: e.clue || "",
  }));
}

export default function CrosswordEditor({ value, onChange }) {
  const data = value && typeof value === "object" ? value : {};
  const entries = Array.isArray(data.entries) ? data.entries : [];
  const enabled = data.enabled !== false;
  const prefill = Array.isArray(data.prefill) ? data.prefill : [];
  const prefillSet = new Set(prefill);
  const [sel, setSel] = useState(null);   // index of the word being placed
  const [mode, setMode] = useState("place"); // "place" words | "reveal" letters

  // valid letter cells of a word list (for cleaning prefill keys that no longer exist)
  function letterKeysOf(list) {
    const ks = new Set();
    withNumbers(list).forEach((e) => {
      for (let k = 0; k < e.answer.length; k++) {
        if (!/[A-Z]/.test(e.answer[k])) continue;
        const r = e.dir === "down" ? e.row + k : e.row;
        const c = e.dir === "across" ? e.col + k : e.col;
        if (r < N && c < N) ks.add(`${r},${c}`);
      }
    });
    return ks;
  }
  const emit = (en, list, pf) => {
    const valid = letterKeysOf(list);
    const cleanPf = [...new Set(pf || [])].filter((k) => valid.has(k));
    onChange({ rows: N, cols: N, enabled: en, prefill: cleanPf, entries: withNumbers(list) });
  };
  const setEnabled = (b) => emit(b, entries, prefill);
  const addWord = () => { emit(enabled, [...entries, { answer: "", clue: "", dir: "across", row: 0, col: 0 }], prefill); setSel(entries.length); setMode("place"); };
  const updWord = (i, patch) => emit(enabled, entries.map((e, k) => (k === i ? { ...e, ...patch } : e)), prefill);
  const delWord = (i) => { emit(enabled, entries.filter((_, k) => k !== i), prefill); setSel(null); };
  const togglePrefill = (key) => emit(enabled, entries, prefillSet.has(key) ? prefill.filter((k) => k !== key) : [...prefill, key]);

  // build preview model
  const cellMap = {};
  const oob = new Set();
  entries.forEach((e, ei) => {
    const ans = sanitize(e.answer);
    for (let k = 0; k < ans.length; k++) {
      const r = e.dir === "down" ? clampN(e.row) + k : clampN(e.row);
      const c = e.dir === "across" ? clampN(e.col) + k : clampN(e.col);
      if (r >= N || c >= N) { oob.add(ei); continue; }
      const key = `${r},${c}`, ch = ans[k];
      if (cellMap[key]) { if (cellMap[key].ch !== ch) cellMap[key].conflict = true; }
      else cellMap[key] = { ch };
    }
  });
  const numbered = withNumbers(entries);
  const numBy = {};
  numbered.forEach((e) => { numBy[`${e.row},${e.col}`] = e.num; });
  const conflicts = Object.values(cellMap).filter((c) => c.conflict).length;

  // cells of the selected word (highlight)
  const selCells = new Set();
  if (sel != null && entries[sel]) {
    const e = entries[sel]; const ans = sanitize(e.answer);
    for (let k = 0; k < ans.length; k++) {
      const r = e.dir === "down" ? clampN(e.row) + k : clampN(e.row);
      const c = e.dir === "across" ? clampN(e.col) + k : clampN(e.col);
      selCells.add(`${r},${c}`);
    }
  }

  const cellPx = 22;
  const cell = { fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, padding: "7px 9px", borderRadius: 8, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", outline: "none" };

  return (
    <div>
      {/* show-in-game toggle */}
      <label style={{ display: "inline-flex", alignItems: "center", gap: 9, marginBottom: 12, cursor: "pointer", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, color: "var(--opd-ink)" }}>
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#16a37b" }} />
        Show this crossword in the game (locks the histology slide until solved)
      </label>

      {/* mode toggle: place words vs reveal starting letters */}
      <div style={{ display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" onClick={() => { setMode("place"); }} className="opd-btn btn-2" style={{ width: "auto", padding: "6px 14px", fontSize: 13, ...(mode === "place" ? { borderColor: "var(--opd-purple)", color: "var(--opd-purple)" } : {}) }}>✏ Place words</button>
        <button type="button" onClick={() => { setMode("reveal"); setSel(null); }} className="opd-btn btn-2" style={{ width: "auto", padding: "6px 14px", fontSize: 13, ...(mode === "reveal" ? { borderColor: "#16a37b", color: "#16a37b" } : {}) }}>★ Reveal letters</button>
        <span style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 12.5, color: "#8a98a8" }}>
          {mode === "reveal" ? "Click letters in the grid to show them pre-filled in the game (green)." : "Select a word → “Place on grid” → click a square to set its start."}
          {prefill.length > 0 && <span style={{ color: "#16a37b" }}> · {prefill.length} pre-shown</span>}
        </span>
      </div>

      <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
        {/* grid preview */}
        <div>
          <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, color: "var(--opd-purple)", marginBottom: 6 }}>
            GRID 24×24 · (0,0) = top-left
            {conflicts > 0 && <span style={{ color: "#e0356b" }}> · {conflicts} conflict{conflicts > 1 ? "s" : ""}</span>}
          </div>
          <div style={{ overflow: "auto", maxWidth: "100%", border: "1px solid var(--opd-line)", borderRadius: 8 }}>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${N}, ${cellPx}px)`, gridAutoRows: `${cellPx}px` }}>
              {Array.from({ length: N }).map((_, r) =>
                Array.from({ length: N }).map((__, c) => {
                  const key = `${r},${c}`;
                  const cm = cellMap[key];
                  const inSel = selCells.has(key);
                  const num = numBy[key];
                  const shown = prefillSet.has(key) && cm && cm.ch !== "_";
                  const clickable = mode === "reveal" ? !!(cm && cm.ch !== "_") : sel != null;
                  return (
                    <div
                      key={key}
                      onClick={() => {
                        if (mode === "reveal") { if (cm && cm.ch !== "_") togglePrefill(key); }
                        else if (sel != null) updWord(sel, { row: r, col: c });
                      }}
                      title={`${r},${c}`}
                      style={{
                        position: "relative", width: cellPx, height: cellPx, boxSizing: "border-box",
                        border: shown ? "1px solid #2bd67b" : "1px solid #e3edf5",
                        background: cm ? (cm.conflict ? "#fdeef2" : shown ? "#e9faf0" : inSel ? "#dbeeff" : "#fff") : (inSel ? "#eef6fb" : "#fafcff"),
                        color: cm?.conflict ? "#b91c4b" : shown ? "#15803d" : "var(--opd-ink)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 12, fontWeight: 600, cursor: clickable ? "pointer" : "default",
                      }}
                    >
                      {num != null && <span style={{ position: "absolute", top: 0, left: 1, fontSize: 7, color: "#8a98a8", lineHeight: 1, fontFamily: "'IBM Plex Mono',monospace" }}>{num}</span>}
                      {cm ? (cm.ch === "_" ? "·" : cm.ch) : ""}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* word list */}
        <div style={{ flex: "1 1 360px", minWidth: 300 }}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-purple)" }}>WORDS · {entries.length}</span>
            <button type="button" onClick={addWord} className="opd-btn btn-2" style={{ width: "auto", marginLeft: "auto", padding: "6px 14px", fontSize: 13 }}>+ Word</button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {entries.map((e, i) => {
              const isSel = sel === i;
              return (
                <div key={i} style={{ border: `2px solid ${isSel ? "var(--opd-purple)" : "var(--opd-line)"}`, borderRadius: 12, padding: 10, background: isSel ? "#f3f9ff" : "#f8fbff" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <span style={{ flex: "none", minWidth: 24, height: 24, padding: "0 6px", borderRadius: 8, background: "var(--opd-purple)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>#{numbered[i]?.num ?? "?"}</span>
                    <input style={{ ...cell, flex: 1, textTransform: "uppercase", letterSpacing: 1 }} value={e.answer || ""} onChange={(ev) => updWord(i, { answer: ev.target.value })} placeholder="ANSWER (use _ for space)" />
                    <button type="button" onClick={() => delWord(i)} title="Remove" style={{ flex: "none", width: 30, height: 30, borderRadius: 8, border: "2px solid #f6c9d6", background: "#fff", color: "#e0356b", cursor: "pointer" }}>×</button>
                  </div>
                  <input style={{ ...cell, width: "100%", marginBottom: 8 }} value={e.clue || ""} onChange={(ev) => updWord(i, { clue: ev.target.value })} placeholder="Clue / description" />
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <select style={{ ...cell, padding: "7px 8px" }} value={e.dir === "down" ? "down" : "across"} onChange={(ev) => updWord(i, { dir: ev.target.value })}>
                      <option value="across">Across →</option>
                      <option value="down">Down ↓</option>
                    </select>
                    <label style={{ fontSize: 12, color: "#6d6577" }}>Row<input type="number" min={0} max={N - 1} style={{ ...cell, width: 58, padding: "6px 8px", marginLeft: 4 }} value={e.row ?? 0} onChange={(ev) => updWord(i, { row: clampN(ev.target.value) })} /></label>
                    <label style={{ fontSize: 12, color: "#6d6577" }}>Col<input type="number" min={0} max={N - 1} style={{ ...cell, width: 58, padding: "6px 8px", marginLeft: 4 }} value={e.col ?? 0} onChange={(ev) => updWord(i, { col: clampN(ev.target.value) })} /></label>
                    <button type="button" onClick={() => { setMode("place"); setSel(isSel ? null : i); }} className="opd-btn btn-2" style={{ width: "auto", padding: "6px 12px", fontSize: 12, marginLeft: "auto", ...(isSel && mode === "place" ? { borderColor: "var(--opd-purple)", color: "var(--opd-purple)" } : {}) }}>
                      {isSel && mode === "place" ? "Placing… (click grid)" : "Place on grid"}
                    </button>
                  </div>
                  {oob.has(i) && <div style={{ color: "#e0356b", fontSize: 12, marginTop: 6 }}>⚠ This word runs off the 24×24 grid — move its start.</div>}
                </div>
              );
            })}
            {entries.length === 0 && <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#9a8aa6" }}>No words yet. Click “+ Word”, type the answer & clue, choose Across/Down, then “Place on grid”.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
