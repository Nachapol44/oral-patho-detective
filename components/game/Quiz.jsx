"use client";

import { useState } from "react";

// Plain "Lab Interpretation" MCQ card (no NPC). questions: [{ q, choices[], answer }]
export default function Quiz({ questions, onDone }) {
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState(null);
  const [correct, setCorrect] = useState(0);

  const q = questions[qi];
  const answered = picked != null;

  function pick(i) {
    if (answered) return;
    setPicked(i);
    if (i === q.answer) setCorrect((c) => c + 1);
  }
  function next() {
    if (qi < questions.length - 1) { setQi(qi + 1); setPicked(null); }
    else onDone(correct);
  }

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(40,28,55,.55)", backdropFilter: "blur(3px)", padding: 16 }}>
      <div className="opd-card" style={{ maxWidth: 480, width: "92%", padding: 0, overflow: "hidden", border: "3px solid var(--opd-line)", maxHeight: "88vh", display: "flex", flexDirection: "column" }}>
        <div style={{ background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ letterSpacing: 1, fontSize: 16, display: "inline-flex", alignItems: "center", gap: 8 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 3v5l-4 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-4-9V3" /></svg>
            LAB INTERPRETATION
          </span>
          <span style={{ fontSize: 14, opacity: 0.85 }}>Q{qi + 1}/{questions.length}</span>
        </div>
        <div style={{ padding: 20, overflowY: "auto" }}>
          <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 17, color: "var(--opd-ink)", marginBottom: 18, lineHeight: 1.5 }}>{q.q}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {q.choices.map((c, i) => {
              let st = {};
              if (answered) {
                if (i === q.answer) st = { background: "#e9faf0", borderColor: "#2bd67b", color: "#15803d" };
                else if (i === picked) st = { background: "#fdeef2", borderColor: "#e0356b", color: "#b91c4b" };
                else st = { opacity: 0.55 };
              }
              return (
                <button key={i} onClick={() => pick(i)} disabled={answered}
                  style={{ textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 15, padding: "12px 14px", borderRadius: 12, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", cursor: answered ? "default" : "pointer", transition: "0.12s", ...st }}>
                  {c}{answered && i === q.answer ? "  ✓" : answered && i === picked ? "  ✗" : ""}
                </button>
              );
            })}
          </div>
          {answered && (
            <div style={{ marginTop: 18, textAlign: "right" }}>
              <button className="opd-btn btn-play" style={{ width: "auto", padding: "11px 28px", fontSize: 17, margin: 0 }} onClick={next}>
                {qi < questions.length - 1 ? "Next ▸" : "Finish ▸"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
