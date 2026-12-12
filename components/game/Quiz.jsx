"use client";

import { useEffect, useMemo, useState } from "react";

// random display order for each question's choices (Fisher–Yates on the indexes).
// The answer stays an index into the ORIGINAL choices, so scoring is unchanged.
function shuffledOrder(n) {
  const a = Array.from({ length: n }, (_, k) => k);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// MCQ card. questions: [{ q, choices[], answer }]
// inline=false → centered overlay (home bg). inline=true → just the card (embed in a page).
// onAnswer(isCorrect) fires on every confirm (onCorrect only on right answers), e.g. the patient reacts.
export default function Quiz({ questions, onDone, onProgress, onCorrect, onAnswer, inline = false, title = "LAB INTERPRETATION", highlight = false, compact = false, lockConfirm = false, lockHint = "" }) {
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [correct, setCorrect] = useState(0);

  const q = questions[qi];
  const isLast = qi >= questions.length - 1;

  // shuffle once per quiz (keyed on the content, so a re-render never reshuffles mid-question)
  const sig = JSON.stringify(questions.map((x) => x.choices?.length || 0));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const orders = useMemo(() => questions.map((x) => shuffledOrder(x.choices?.length || 0)), [sig]);
  const order = orders[qi] || (q?.choices || []).map((_, k) => k);

  // report live progress (answered/correct/total) to the quest tracker
  useEffect(() => {
    if (!onProgress) return;
    onProgress({ correct, answered: qi + (confirmed ? 1 : 0), total: questions.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [correct, qi, confirmed, questions.length]);

  // after confirming, auto-advance — or finish automatically on the last question
  useEffect(() => {
    if (!confirmed) return;
    const t = setTimeout(() => {
      if (isLast) onDone(correct);
      else { setQi((n) => n + 1); setPicked(null); setConfirmed(false); }
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed, isLast]);

  function pick(i) {
    if (confirmed) return;
    setPicked(i);
  }
  function confirm() {
    if (picked == null || confirmed) return;
    setConfirmed(true);
    if (picked === q.answer) { setCorrect((c) => c + 1); onCorrect && onCorrect(); }
    onAnswer && onAnswer(picked === q.answer);
  }

  const card = (
    <div className="opd-card" style={{ position: "relative", width: inline ? "100%" : "92%", maxWidth: compact ? 420 : 480, padding: 0, overflow: "hidden", border: "3px solid var(--opd-line)", maxHeight: inline ? "none" : "88vh", display: "flex", flexDirection: "column" }}>
      <div style={{ background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", padding: compact ? "11px 16px" : "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ letterSpacing: 1, fontSize: compact ? 15 : 16, display: "inline-flex", alignItems: "center", gap: 8 }}>
          <svg width={compact ? 16 : 18} height={compact ? 16 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 3v5l-4 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-4-9V3" /></svg>
          {title}
        </span>
        <span style={{ fontSize: 14, opacity: 0.85 }}>Q{qi + 1}/{questions.length}</span>
      </div>
      <div style={{ padding: compact ? 15 : 20, overflowY: "auto" }}>
        <div key={qi} style={{ animation: "quiz-in .3s cubic-bezier(.22,1,.36,1) both" }}>
          <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: compact ? 16.5 : 18, color: "var(--opd-ink)", marginBottom: compact ? 13 : 18, lineHeight: 1.45 }}>{q.q}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: compact ? 8 : 10 }}>
            {order.map((i, pos) => {
              const c = q.choices[i];
              let st = {};
              if (confirmed) {
                if (i === q.answer) st = { background: "#e9faf0", borderColor: "#2bd67b", color: "#15803d" };
                else if (i === picked) st = { background: "#fdeef2", borderColor: "#e0356b", color: "#b91c4b" };
                else st = { opacity: 0.55 };
              } else if (i === picked) {
                st = { background: "#eaf4ff", borderColor: "var(--opd-purple)", color: "var(--opd-purple-d)" };
              }
              // tutorial: hint the correct choice (pulsing green) before confirming
              const hint = highlight && !confirmed && i === q.answer && picked == null;
              if (hint) st = { ...st, borderColor: "#2bd67b", borderStyle: "dashed", background: "#f0fcf6", animation: "tut-pulse 1.2s ease-out infinite" };
              return (
                <button key={i} onClick={() => pick(i)} disabled={confirmed}
                  style={{ position: "relative", textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: compact ? 15 : 16, padding: compact ? "9px 12px" : "12px 14px", borderRadius: compact ? 10 : 12, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", cursor: confirmed ? "default" : "pointer", transition: "background .15s, border-color .15s, color .15s, transform .1s", animation: `quiz-choice-in .28s ease both`, animationDelay: `${0.04 * pos}s`, ...st }}>
                  {c}{confirmed && i === q.answer ? "  ✓" : confirmed && i === picked ? "  ✗" : ""}
                  {hint && <span style={{ position: "absolute", top: "50%", right: 10, transform: "translateY(-50%)", fontSize: 12.5, letterSpacing: 0.5, color: "#fff", background: "#2bd67b", padding: "2px 8px", borderRadius: 20 }}>answer</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ marginTop: compact ? 13 : 18, minHeight: compact ? 40 : 44, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          {!confirmed && lockConfirm && lockHint
            ? <span style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, color: "#a85a00" }}>{lockHint}</span>
            : <span />}
          {!confirmed ? (
            <button className={"opd-btn btn-play" + (highlight && picked != null && !lockConfirm ? " tut-glow" : "")} style={{ width: "auto", padding: compact ? "9px 24px" : "11px 28px", fontSize: compact ? 16 : 17, margin: 0, opacity: (picked == null || lockConfirm) ? 0.5 : 1, cursor: (picked == null || lockConfirm) ? "not-allowed" : "pointer" }} onClick={confirm} disabled={picked == null || lockConfirm}>
              Confirm
            </button>
          ) : (
            <span style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, color: "var(--opd-muted)" }}>{isLast ? "Finishing…" : "Next question…"}</span>
          )}
        </div>
      </div>
    </div>
  );

  if (inline) return card;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div className="teeth-bg" />
      {card}
    </div>
  );
}
