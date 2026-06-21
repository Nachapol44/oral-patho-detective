"use client";

import { useState } from "react";
import CrosswordPuzzle from "./CrosswordPuzzle";

// Shared crossword popup (room + diagnosis). +10 per word, +20 when all solved.
// Progress (solved word indexes) persists in sessionStorage → resumable.
//   firstStep : opened as the step before the histo quiz (Skip → quiz)
//   allowSkip : false in the tutorial → must solve all words to continue
//   onContinue: proceed to the quiz (first-step only); onClose: just close (later opens)
export default function CrosswordOverlay({ open, onClose, onContinue, id, data, isTutorial = false, firstStep = false, allowSkip = true, wordPts = 0, onPoints, onChange }) {
  const [allDone, setAllDone] = useState(false);
  if (!open || !data || !Array.isArray(data.entries) || !data.entries.length) return null;

  const gated = firstStep && !allowSkip;   // tutorial: no skipping
  const per = wordPts || (15 / data.entries.length); // points per word
  const initSolved = (() => { try { return JSON.parse(sessionStorage.getItem(`opd:${id}:cwsolved`) || "[]"); } catch { return []; } })();

  function addPoints(n) {
    try { const v = (Number(sessionStorage.getItem(`opd:${id}:points`)) || 0) + n; sessionStorage.setItem(`opd:${id}:points`, String(v)); if (onPoints) onPoints(v); } catch {}
  }
  function handleWord(arr) {
    try { sessionStorage.setItem(`opd:${id}:cwsolved`, JSON.stringify(arr)); } catch {}
    addPoints(per);
    if (onChange) onChange();
  }
  function handleAll() {
    setAllDone(true); if (onChange) onChange();
    if (firstStep && onContinue) setTimeout(() => onContinue(), 1700); // celebrate, then into the quiz
  }

  const desc = gated
    ? "Let's learn the crossword — solve every word to continue. (In real cases you can Skip this and come back from Quests.)"
    : firstStep
      ? "Solve words for points, or Skip straight to the quiz. You can finish it later from Quests."
      : "Bonus puzzle — solve words for points. Finish it anytime; close when you're done.";

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(8,28,52,.62)", backdropFilter: "blur(3px)", overflowY: "auto", display: "flex", padding: "24px 12px", animation: "opd-fade .25s ease both" }}>
      <div className="opd-card" style={{ position: "relative", maxWidth: 900, width: "100%", margin: "auto", padding: "22px 20px 26px", background: "linear-gradient(180deg,#ffffff 0%,#f4f9ff 100%)", animation: "pop-in-lg .4s cubic-bezier(.34,1.56,.64,1) both" }}>
        {!gated && (
          <button onClick={firstStep ? onContinue : onClose} title="Close" aria-label="Close" style={{ position: "absolute", top: 12, right: 14, width: 34, height: 34, borderRadius: 10, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-purple)", fontSize: 20, lineHeight: 1, cursor: "pointer", zIndex: 2 }}>×</button>
        )}

        <div style={{ textAlign: "center", marginBottom: 6 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10, color: "#fff", fontSize: 20, letterSpacing: 1.5, background: "linear-gradient(135deg,#5fb0ee 0%,#2f86d6 55%,#7a5cf0 100%)", padding: "10px 24px", borderRadius: 24, boxShadow: "0 8px 22px rgba(47,134,214,.4)", border: "2px solid #fff" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 3v18" /></svg>
            DECODE THE SLIDE
          </span>
        </div>
        <p style={{ textAlign: "center", color: "#6d6577", fontSize: 14, marginBottom: 16, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{desc}</p>

        {allDone && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 9, background: "#e9faf0", border: "2px solid #2bd67b", color: "#15803d", borderRadius: 12, padding: "10px 14px", marginBottom: 16, fontSize: 16, animation: "opd-pop .25s ease-out both" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
            <b>All words solved!</b>
          </div>
        )}

        <CrosswordPuzzle data={data} solvedInit={initSolved} onWordSolved={handleWord} onAllSolved={handleAll} highlight={isTutorial} />

        <div style={{ textAlign: "center", marginTop: 18 }}>
          {firstStep ? (
            <button onClick={onContinue} disabled={gated && !allDone}
              className={"opd-btn " + (allDone ? "btn-play" : "btn-2")}
              style={{ width: "auto", padding: "12px 30px", fontSize: 16, margin: "0 auto", opacity: gated && !allDone ? 0.5 : 1, cursor: gated && !allDone ? "not-allowed" : "pointer" }}>
              {allDone ? "Continue to quiz ▸" : gated ? "Solve all words to continue" : "Skip to quiz ▸"}
            </button>
          ) : (
            <button onClick={onClose} className="opd-btn btn-2" style={{ width: "auto", padding: "11px 28px", fontSize: 16, margin: "0 auto" }}>Done ▸</button>
          )}
        </div>
      </div>
    </div>
  );
}
