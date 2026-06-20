"use client";

// Structured editor for a quiz array: [{ q, choices: string[], answer: number }]
export default function QuizEditor({ value = [], onChange, label }) {
  const items = Array.isArray(value) ? value : [];

  function update(next) { onChange(next); }
  function setQ(i, q) { update(items.map((it, k) => (k === i ? { ...it, q } : it))); }
  function setChoice(i, ci, text) {
    update(items.map((it, k) => (k === i ? { ...it, choices: it.choices.map((c, j) => (j === ci ? text : c)) } : it)));
  }
  function setAnswer(i, ci) { update(items.map((it, k) => (k === i ? { ...it, answer: ci } : it))); }
  function addChoice(i) { update(items.map((it, k) => (k === i ? { ...it, choices: [...(it.choices || []), ""] } : it))); }
  function removeChoice(i, ci) {
    update(items.map((it, k) => {
      if (k !== i) return it;
      const choices = it.choices.filter((_, j) => j !== ci);
      let answer = it.answer;
      if (ci === answer) answer = 0; else if (ci < answer) answer -= 1;
      return { ...it, choices, answer };
    }));
  }
  function addQuestion() { update([...items, { q: "", choices: ["", ""], answer: 0 }]); }
  function removeQuestion(i) { update(items.filter((_, k) => k !== i)); }

  const cell = { fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, padding: "9px 11px", borderRadius: 9, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", width: "100%", outline: "none" };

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
              <button type="button" onClick={() => removeQuestion(i)} title="Remove question" style={{ flex: "none", width: 32, borderRadius: 8, border: "2px solid #f6c9d6", background: "#fff", color: "#e0356b", cursor: "pointer" }}>×</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingLeft: 34 }}>
              {(it.choices || []).map((c, ci) => (
                <div key={ci} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="radio" name={`ans-${label}-${i}`} checked={it.answer === ci} onChange={() => setAnswer(i, ci)} title="Correct answer" style={{ flex: "none", width: 18, height: 18, accentColor: "#16a37b" }} />
                  <input style={{ ...cell, ...(it.answer === ci ? { borderColor: "#2bd67b", background: "#f0fcf6" } : {}) }} value={c} onChange={(e) => setChoice(i, ci, e.target.value)} placeholder={`Choice ${ci + 1}`} />
                  <button type="button" onClick={() => removeChoice(i, ci)} title="Remove choice" style={{ flex: "none", width: 28, borderRadius: 8, border: "2px solid var(--opd-line)", background: "#fff", color: "#8a98a8", cursor: "pointer" }}>−</button>
                </div>
              ))}
              <button type="button" onClick={() => addChoice(i)} style={{ alignSelf: "flex-start", fontSize: 13, color: "var(--opd-purple)", background: "none", border: "none", cursor: "pointer", padding: "2px 0" }}>+ add choice</button>
            </div>
          </div>
        ))}
        {items.length === 0 && <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#9a8aa6" }}>No questions. Click “+ Question”.</div>}
      </div>
    </div>
  );
}
