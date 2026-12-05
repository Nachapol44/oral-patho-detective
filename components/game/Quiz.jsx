"use client";

import { useEffect, useMemo, useState } from "react";

// MCQ card. questions: [{ q, choices[], answer, explain? }]
// Choices are shuffled every time the quiz opens and labelled A, B, C… in display order.
// After Confirm the right/wrong state is shown (colour + icon + word) and the player
// moves on with Next — never automatically, so there is always time to read.
// inline=false → centered overlay (home bg). inline=true → just the card (embed in a page).
// onAnswer(isCorrect) fires on every confirm (onCorrect(questionIndex) only on right answers).
// reviewKey: sessionStorage key — each answered question is saved there for the Case review.
const LETTERS = "ABCDEFGH";

const IconCheck = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>;
const IconCross = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>;

export default function Quiz({ questions, onDone, onProgress, onCorrect, onAnswer, inline = false, title = "LAB INTERPRETATION", highlight = false, compact = false, lockConfirm = false, lockHint = "", reviewKey }) {
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [correct, setCorrect] = useState(0);

  const q = questions[qi];
  const isLast = qi >= questions.length - 1;
  // display order of each question's choices (indices into q.choices), shuffled per opening
  const orders = useMemo(() => questions.map((it) => {
    const o = (it.choices || []).map((_, i) => i);
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    return o;
  }), [questions]);
  const explain = (q?.explain || "").trim();
  const next = () => {
    if (isLast) onDone(correct);
    else { setQi((n) => n + 1); setPicked(null); setConfirmed(false); }
  };

  // report live progress (answered/correct/total) to the quest tracker
  useEffect(() => {
    if (!onProgress) return;
    onProgress({ correct, answered: qi + (confirmed ? 1 : 0), total: questions.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [correct, qi, confirmed, questions.length]);

  function pick(i) {
    if (confirmed) return;
    setPicked(i);
  }
  function confirm() {
    if (picked == null || confirmed) return;
    setConfirmed(true);
    const ok = picked === q.answer;
    if (ok) { setCorrect((c) => c + 1); onCorrect && onCorrect(qi); }
    onAnswer && onAnswer(ok); // e.g. the patient reacts
    if (reviewKey) {
      try {
        const arr = JSON.parse(sessionStorage.getItem(reviewKey) || "[]");
        arr[qi] = { q: q.q, choices: q.choices, picked, answer: q.answer, explain };
        sessionStorage.setItem(reviewKey, JSON.stringify(arr));
      } catch {}
    }
  }

  const right = confirmed && picked === q.answer;
  const order = orders[qi] || q.choices.map((_, i) => i);

  const card = (
    <div className="opd-card" style={{ position: "relative", width: inline ? "100%" : "92%", maxWidth: compact ? 420 : 480, padding: 0, overflow: "hidden", border: "3px solid var(--opd-line)", maxHeight: inline ? "none" : "88vh", display: "flex", flexDirection: "column" }}>
      <div style={{ background: "var(--opd-purple-d)", color: "#fff", padding: compact ? "11px 16px" : "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ letterSpacing: 1, fontSize: compact ? 15 : 16, display: "inline-flex", alignItems: "center", gap: 8 }}>
          <svg width={compact ? 16 : 18} height={compact ? 16 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v5l-4 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-4-9V3" /></svg>
          {title}
        </span>
        <span style={{ fontSize: compact ? 13 : 14 }}>Question {qi + 1} of {questions.length}</span>
      </div>
      <div style={{ padding: compact ? 15 : 20, overflowY: "auto" }}>
        <div key={qi} style={{ animation: "quiz-in .3s ease-out both" }}>
          <div id={`qz-${qi}`} style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: compact ? 15.5 : 17, color: "var(--opd-ink)", marginBottom: compact ? 13 : 18, lineHeight: 1.45 }}>{q.q}</div>
          <div role="radiogroup" aria-labelledby={`qz-${qi}`} style={{ display: "flex", flexDirection: "column", gap: compact ? 8 : 10 }}>
            {order.map((i, pos) => {
              const c = q.choices[i];
              const isAns = i === q.answer, isPick = i === picked;
              let st = {}, badge = { background: "var(--opd-sky)", color: "var(--opd-purple-d)", border: "1px solid var(--opd-line)" };
              let mark = null;
              if (confirmed) {
                if (isAns) { st = { background: "#e9faf0", borderColor: "var(--opd-ok)", color: "var(--opd-ok)" }; badge = { background: "var(--opd-ok)", color: "#fff", border: "none" }; mark = <IconCheck />; }
                else if (isPick) { st = { background: "#fdeef2", borderColor: "var(--opd-bad)", color: "var(--opd-bad)" }; badge = { background: "var(--opd-bad)", color: "#fff", border: "none" }; mark = <IconCross />; }
                else st = { opacity: 0.6 };
              } else if (isPick) {
                st = { background: "#eaf4ff", borderColor: "var(--opd-purple-d)", color: "var(--opd-purple-d)" };
                badge = { background: "var(--opd-purple-d)", color: "#fff", border: "none" };
              }
              // tutorial: hint the correct choice before confirming
              const hint = highlight && !confirmed && isAns && picked == null;
              if (hint) st = { ...st, borderColor: "var(--opd-ok)", borderStyle: "dashed", background: "#f0fcf6", animation: "tut-pulse 1.2s ease-out infinite" };
              return (
                <button key={i} type="button" role="radio" aria-checked={isPick} onClick={() => pick(i)} disabled={confirmed}
                  style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, minHeight: 44, textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: compact ? 14 : 15, padding: compact ? "8px 12px" : "10px 14px", borderRadius: compact ? 10 : 12, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", cursor: confirmed ? "default" : "pointer", transition: "background .15s, border-color .15s, color .15s", animation: `quiz-choice-in .28s ease both`, animationDelay: `${0.04 * pos}s`, ...st }}>
                  <span aria-hidden="true" style={{ flex: "none", width: 26, height: 26, borderRadius: 8, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontFamily: "'IBM Plex Mono',monospace", ...badge }}>{LETTERS[pos]}</span>
                  <span style={{ flex: 1 }}>{c}</span>
                  {mark && <span style={{ flex: "none", display: "inline-flex" }}>{mark}<span className="sr-only">{isAns ? " correct answer" : " your answer, wrong"}</span></span>}
                  {hint && <span style={{ flex: "none", fontSize: 11, letterSpacing: 0.5, color: "#fff", background: "var(--opd-ok)", padding: "2px 8px", borderRadius: 20 }}>answer</span>}
                </button>
              );
            })}
          </div>
          {confirmed && (
            <div role="status" style={{ marginTop: compact ? 12 : 14, padding: "11px 14px", borderRadius: 12, background: right ? "#effbf4" : "#fff5f7", border: `2px solid ${right ? "#9fe3bd" : "#f6c9d6"}`, fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: compact ? 14 : 15, lineHeight: 1.5, color: "var(--opd-ink)", animation: "opd-pop .25s ease-out both" }}>
              <b style={{ display: "inline-flex", alignItems: "center", gap: 5, color: right ? "var(--opd-ok)" : "var(--opd-bad)", verticalAlign: "-3px" }}>{right ? <IconCheck /> : <IconCross />}{right ? "Correct." : "Not quite."}</b>{" "}
              {explain || (right ? "" : <>The answer is <b>{LETTERS[order.indexOf(q.answer)]}</b>: {q.choices[q.answer]}</>)}
            </div>
          )}
        </div>

        <div style={{ marginTop: compact ? 13 : 18, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          {!confirmed && lockConfirm && lockHint
            ? <span style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "var(--opd-amber-text)" }}>{lockHint}</span>
            : <span />}
          {!confirmed ? (
            <button className={"opd-btn btn-play" + (highlight && picked != null && !lockConfirm ? " tut-glow" : "")} style={{ width: "auto", padding: compact ? "9px 24px" : "11px 28px", fontSize: compact ? 16 : 17, margin: 0, opacity: (picked == null || lockConfirm) ? 0.5 : 1, cursor: (picked == null || lockConfirm) ? "not-allowed" : "pointer" }} onClick={confirm} disabled={picked == null || lockConfirm}>
              Confirm
            </button>
          ) : (
            <button className="opd-btn btn-play" style={{ width: "auto", padding: compact ? "9px 24px" : "11px 28px", fontSize: compact ? 16 : 17, margin: 0 }} onClick={next} autoFocus>
              {isLast ? "Finish ▸" : "Next ▸"}
            </button>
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
