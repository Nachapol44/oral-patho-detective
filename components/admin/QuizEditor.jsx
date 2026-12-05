"use client";

import { useState } from "react";
import Modal, { modalBtn } from "@/components/ui/Modal";

// Structured editor for a quiz array: [{ q, choices: string[], answer: number, explain?: string }]
// explain = shown to the player after they answer (why the right choice is right).
export default function QuizEditor({ value = [], onChange, label }) {
  const items = Array.isArray(value) ? value : [];
  const [confirmDelQ, setConfirmDelQ] = useState(null); // question index pending delete

  function update(next) { onChange(next); }
  function setQ(i, q) { update(items.map((it, k) => (k === i ? { ...it, q } : it))); }
  function setExplain(i, explain) { update(items.map((it, k) => (k === i ? { ...it, explain } : it))); }
  function setChoice(i, ci, text) {
    update(items.map((it, k) => (k === i ? { ...it, choices: it.choices.map((c, j) => (j === ci ? text : c)) } : it)));
  }
  function setAnswer(i, ci) { update(items.map((it, k) => (k === i ? { ...it, answer: ci } : it))); }
  function addChoice(i) { update(items.map((it, k) => (k === i ? { ...it, choices: [...(it.choices || []), ""] } : it))); }
  // move a choice up/down; keep the correct-answer pointer on the same choice
  function moveChoice(i, ci, dir) {
    const cj = ci + dir;
    update(items.map((it, k) => {
      if (k !== i) return it;
      const choices = [...(it.choices || [])];
      if (cj < 0 || cj >= choices.length) return it;
      [choices[ci], choices[cj]] = [choices[cj], choices[ci]];
      let answer = it.answer;
      if (answer === ci) answer = cj; else if (answer === cj) answer = ci;
      return { ...it, choices, answer };
    }));
  }
  function removeChoice(i, ci) {
    if (typeof window !== "undefined" && !window.confirm("Remove this choice?")) return;
    update(items.map((it, k) => {
      if (k !== i) return it;
      const choices = it.choices.filter((_, j) => j !== ci);
      let answer = it.answer;
      if (ci === answer) answer = 0; else if (ci < answer) answer -= 1;
      return { ...it, choices, answer };
    }));
  }
  function addQuestion() { update([...items, { q: "", choices: ["", ""], answer: 0 }]); }
  function doRemoveQuestion() {
    if (confirmDelQ == null) return;
    update(items.filter((_, k) => k !== confirmDelQ));
    setConfirmDelQ(null);
  }

  const cell = { fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, padding: "9px 11px", borderRadius: 9, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", width: "100%", outline: "none" };
  const arrow = (on) => ({ flex: "none", width: 24, height: 18, borderRadius: 5, border: "1px solid var(--opd-line)", background: "#fff", color: "var(--opd-purple)", cursor: on ? "pointer" : "default", opacity: on ? 1 : 0.35, lineHeight: 1, fontSize: 10, padding: 0 });

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, letterSpacing: 0.5, color: "var(--opd-purple)" }}>{label} · {items.length} Q</span>
        <button type="button" onClick={addQuestion} className="opd-btn btn-2" style={{ width: "auto", marginLeft: "auto", padding: "6px 14px", fontSize: 13 }}>+ Question</button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((it, i) => (
          <div key={i} style={{ border: "2px solid var(--opd-line)", borderRadius: 12, padding: 12, background: "#f8fbff" }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <span style={{ flex: "none", width: 26, height: 26, borderRadius: 8, background: "var(--opd-purple)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>{i + 1}</span>
              <input style={cell} value={it.q || ""} onChange={(e) => setQ(i, e.target.value)} placeholder="Question text" />
              <button type="button" onClick={() => setConfirmDelQ(i)} title="Remove question" style={{ flex: "none", width: 32, borderRadius: 8, border: "2px solid #f6c9d6", background: "#fff", color: "#e0356b", cursor: "pointer" }}>×</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingLeft: 34 }}>
              {(it.choices || []).map((c, ci) => (
                <div key={ci} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="radio" name={`ans-${label}-${i}`} checked={it.answer === ci} onChange={() => setAnswer(i, ci)} title="Correct answer" style={{ flex: "none", width: 18, height: 18, accentColor: "#16a37b" }} />
                  <input style={{ ...cell, ...(it.answer === ci ? { borderColor: "#2bd67b", background: "#f0fcf6" } : {}) }} value={c} onChange={(e) => setChoice(i, ci, e.target.value)} placeholder={`Choice ${ci + 1}`} />
                  {/* reorder choice */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 2, flex: "none" }}>
                    <button type="button" onClick={() => moveChoice(i, ci, -1)} disabled={ci === 0} title="Move up" style={arrow(ci !== 0)}>▲</button>
                    <button type="button" onClick={() => moveChoice(i, ci, 1)} disabled={ci === it.choices.length - 1} title="Move down" style={arrow(ci !== it.choices.length - 1)}>▼</button>
                  </div>
                  <button type="button" onClick={() => removeChoice(i, ci)} title="Remove choice" style={{ flex: "none", width: 28, borderRadius: 8, border: "2px solid var(--opd-line)", background: "#fff", color: "#8a98a8", cursor: "pointer" }}>−</button>
                </div>
              ))}
              <button type="button" onClick={() => addChoice(i)} style={{ alignSelf: "flex-start", fontSize: 13, color: "var(--opd-purple)", background: "none", border: "none", cursor: "pointer", padding: "2px 0" }}>+ add choice</button>
              <textarea style={{ ...cell, minHeight: 52, resize: "vertical", marginTop: 4 }} value={it.explain || ""} onChange={(e) => setExplain(i, e.target.value)}
                placeholder="Explanation (optional) — shown after the player answers: why this choice is right / the others are wrong" />
            </div>
          </div>
        ))}
        {items.length === 0 && <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#9a8aa6" }}>No questions. Click “+ Question”.</div>}
      </div>

      <Modal open={confirmDelQ != null} onClose={() => setConfirmDelQ(null)} size="sm" title="Remove question?"
        icon={<svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#e0356b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg>}
        footer={<>
          <button style={modalBtn.ghost} onClick={() => setConfirmDelQ(null)}>Cancel</button>
          <button style={{ ...modalBtn.primary, background: "#e0356b", boxShadow: "0 6px 16px rgba(224,53,107,.35)" }} onClick={doRemoveQuestion}>Remove</button>
        </>}>
        Remove question {confirmDelQ != null ? confirmDelQ + 1 : ""}{items[confirmDelQ]?.q ? ` — “${items[confirmDelQ].q}”` : ""}? This can't be undone (until you leave without saving).
      </Modal>
    </div>
  );
}
