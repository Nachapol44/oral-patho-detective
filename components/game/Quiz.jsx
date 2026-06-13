"use client";

import { useState } from "react";
import DialogueBox from "@/components/ui/DialogueBox";
import ToothMascot from "@/components/ui/ToothMascot";

// Ms. Prae asks MCQ questions. questions: [{ q, choices[], answer(index) }]
export default function Quiz({ questions, onDone }) {
  const [intro, setIntro] = useState(true);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState(null);
  const [correct, setCorrect] = useState(0);

  const q = questions[qi];
  const answered = picked != null;

  // intro pop-up announcing the quiz
  if (intro) {
    return (
      <div style={{ position: "fixed", inset: 0, zIndex: 70, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(28,24,55,.55)", backdropFilter: "blur(3px)", padding: 16 }}>
        <div style={{ background: "linear-gradient(160deg,#5b9bf0,#2563eb)", border: "6px solid #fff", borderRadius: 28, boxShadow: "0 22px 55px rgba(15,40,90,.5)", padding: "28px 30px", maxWidth: 420, width: "90%", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, animation: "opd-pop .25s ease-out both" }}>
          <ToothMascot type="premolar" ears="cat" color="#2563eb" size={120} />
          <div style={{ fontSize: 30, color: "#fff", letterSpacing: 1, textShadow: "0 2px 4px rgba(0,0,0,.3)" }}>POP QUIZ!</div>
          <div style={{ color: "#eaf2ff", fontSize: 15, fontFamily: "'IBM Plex Sans Thai',sans-serif", marginBottom: 16 }}>
            Hi doctor! I&apos;m <b>Ms. Prae</b> — I have {questions.length} quick questions for you.
          </div>
          <button onClick={() => setIntro(false)} style={{ fontFamily: "inherit", fontSize: 19, padding: "13px 36px", borderRadius: 13, border: "none", background: "#fff", color: "#2563eb", cursor: "pointer", boxShadow: "0 6px 16px rgba(0,0,0,.25)" }}>
            Start ▸
          </button>
        </div>
      </div>
    );
  }

  function pick(idx) {
    if (answered) return;
    setPicked(idx);
    if (idx === q.answer) setCorrect((c) => c + 1);
  }
  function next() {
    if (qi < questions.length - 1) { setQi(qi + 1); setPicked(null); }
    else onDone(correct);
  }

  return (
    <>
      <div className="patient-enter" style={{ position: "fixed", bottom: "24vh", left: "50%", zIndex: 25 }}>
        <ToothMascot type="premolar" ears="cat" color="#3f7be0" size={160} />
      </div>

      <DialogueBox speaker={`Ms. Prae · Q${qi + 1}/${questions.length}`} tone="blue">
        {!answered ? q.q : picked === q.answer ? "Correct — nicely done!" : `Not quite. The answer is "${q.choices[q.answer]}".`}
      </DialogueBox>

      <div className="qpanel" style={{ maxHeight: "80vh", overflowY: "auto" }}>
        {!answered
          ? q.choices.map((c, idx) => (
              <button key={idx} className="qbar" onClick={() => pick(idx)}><span className="qtext">{c}</span></button>
            ))
          : (
            <>
              {q.choices.map((c, idx) => {
                const isAns = idx === q.answer;
                const isPicked = idx === picked;
                const st = isAns
                  ? { background: "#e9faf0", borderColor: "#2bd67b", color: "#15803d" }
                  : isPicked
                  ? { background: "#fdeef2", borderColor: "#e0356b", color: "#b91c4b" }
                  : { opacity: 0.6 };
                return (
                  <button key={idx} className="qbar" style={st} disabled>
                    <span className="qtext">{c}</span>{isAns ? " ✓" : isPicked ? " ✗" : ""}
                  </button>
                );
              })}
              <button className="qbar begin" onClick={next}>{qi < questions.length - 1 ? "Next ▸" : "Finish ▸"}</button>
            </>
          )}
      </div>
    </>
  );
}
