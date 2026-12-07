"use client";

// Reusable NPC dialogue box (visual-novel style, bottom of screen).
// <DialogueBox speaker="MR. Petro · 45 · Male" actions={...}>line text</DialogueBox>
const TONES = {
  purple: { grad: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", border: "var(--opd-line)" },
  blue: { grad: "linear-gradient(180deg,#5b9bf0,#2563eb)", border: "#cfe0fb" },
};

export default function DialogueBox({ speaker, children, actions, tone = "purple" }) {
  const t = TONES[tone] || TONES.purple;
  return (
    <div
      style={{
        position: "fixed",
        left: "50%",
        bottom: "4vh",
        transform: "translateX(-50%)",
        width: "min(92vw, 780px)",
        zIndex: 30,
      }}
    >
      {speaker && (
        <div
          style={{
            display: "inline-block",
            marginLeft: 14,
            marginBottom: -14,
            position: "relative",
            zIndex: 1,
            background: t.grad,
            color: "#fff",
            padding: "6px 18px",
            borderRadius: "var(--opd-radius)",
            fontSize: 16,
            boxShadow: "var(--opd-shadow-1)",
          }}
        >
          {speaker}
        </div>
      )}
      <div
        className="opd-card"
        style={{ padding: "26px 26px 22px", borderRadius: "var(--opd-radius)", border: `3px solid ${t.border}`, boxShadow: "var(--opd-shadow-1)" }}
      >
        <div
          style={{
            fontSize: 20,
            color: "#3b2a44",
            minHeight: 54,
            lineHeight: 1.5,
            letterSpacing: 0.4,
          }}
        >
          {children}
        </div>
        {actions && (
          <div style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "flex-end" }}>
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
