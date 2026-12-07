"use client";

import { useState } from "react";
import CrosswordPuzzle from "./CrosswordPuzzle";
import GameIcon from "@/components/GameIcon";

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
          <button onClick={firstStep ? onContinue : onClose} title="Close" aria-label="Close" style={{ position: "absolute", top: 12, right: 14, width: 34, height: 34, borderRadius: 10, border: "var(--opd-border)", background: "#fff", color: "var(--opd-purple)", fontSize: 20, lineHeight: 1, cursor: "pointer", zIndex: 2 }}>×</button>
        )}

        <div style={{ textAlign: "center", marginBottom: 6 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10, color: "#fff", fontSize: 20, letterSpacing: 1.5, background: "var(--opd-accent-bar)", padding: "10px 24px", borderRadius: "var(--opd-radius)", boxShadow: "var(--opd-shadow-1)", border: "var(--opd-border)" }}>
            <GameIcon name="exam/crossword-grid" size="md" />
            DECODE THE SLIDE
          </span>
        </div>
        <p style={{ textAlign: "center", color: "var(--opd-muted)", fontSize: 14, marginBottom: 16, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{desc}</p>

        {allDone && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 9, background: "var(--opd-success-bg)", border: "2px solid #2bd67b", color: "var(--opd-success-text)", borderRadius: "var(--opd-radius)", padding: "10px 14px", marginBottom: 16, fontSize: 16, animation: "opd-pop .25s ease-out both" }}>
            <GameIcon name="feedback/check" size="md" />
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
