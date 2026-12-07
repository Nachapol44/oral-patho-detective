"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import GameIcon from "@/components/GameIcon";

// Reusable Evidence Log popup — reads collected data from sessionStorage.
export default function EvidenceLog({ id, open, onClose }) {
  const [asked, setAsked] = useState([]);
  const [findings, setFindings] = useState([]);

  useEffect(() => {
    if (!open) return;
    try {
      setAsked(JSON.parse(sessionStorage.getItem(`opd:${id}:asked`) || "[]"));
      setFindings(JSON.parse(sessionStorage.getItem(`opd:${id}:findings`) || "[]"));
    } catch {}
  }, [open, id]);

  return (
    <Modal open={open} onClose={onClose} title="Evidence Log" size="md">
      {asked.length === 0 && findings.length === 0 ? (
        <div style={{ color: "var(--opd-muted)", padding: "6px 0" }}>No evidence yet — talk to the patient and run examinations.</div>
      ) : (
        <div style={{ textAlign: "left", display: "flex", flexDirection: "column", gap: 12 }}>
          {findings.map((f, i) => (
            <div key={"f" + i} style={{ position: "relative", background: "#fff", border: "var(--opd-border)", borderRadius: "var(--opd-radius)", padding: "14px 14px 14px 18px", boxShadow: "var(--opd-shadow-1)", overflow: "hidden" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: "linear-gradient(180deg,#f5b748,#e08a00)" }} />
              <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 9 }}>
                <span style={{ fontSize: 11, letterSpacing: 1, color: "#c97f1a", background: "#fdf0d8", padding: "3px 9px", borderRadius: "var(--opd-radius)" }}>FINDING</span>
                <span style={{ color: "var(--opd-ink)", fontSize: 14 }}>{f.label}</span>
              </div>
              {f.img && <img src={f.img} alt={f.label} onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ width: "100%", borderRadius: 10, marginBottom: 9, border: "var(--opd-border)" }} />}
              <div style={{ color: "var(--opd-muted)", fontSize: 14, lineHeight: 1.5 }}>{f.text}</div>
            </div>
          ))}

          {asked.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--opd-accent-bar)", color: "#fff", borderRadius: "var(--opd-radius)", padding: "10px 16px", boxShadow: "var(--opd-shadow-1)" }}>
              <GameIcon name="hud/magnifier" size="md" />
              <span style={{ flex: 1, letterSpacing: 1, fontSize: 14 }}>HISTORY CLUES</span>
              <span style={{ fontSize: 22 }}>{asked.length}</span>
            </div>
          )}

          {asked.map((a, i) => (
            <div key={a.question} style={{ position: "relative", background: "#fff", border: "var(--opd-border)", borderRadius: "var(--opd-radius)", padding: "14px 14px 14px 18px", boxShadow: "var(--opd-shadow-1)", overflow: "hidden" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))" }} />
              <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 9 }}>
                <span style={{ width: 26, height: 26, borderRadius: 8, background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flex: "none", boxShadow: "var(--opd-shadow-1)" }}>{i + 1}</span>
                <span style={{ fontSize: 11, letterSpacing: 1, color: "var(--opd-accent-text)", background: "#f1e3fa", padding: "3px 9px", borderRadius: "var(--opd-radius)" }}>HISTORY</span>
              </div>
              <div style={{ color: "var(--opd-ink)", fontSize: 15, marginBottom: 9 }}>{a.question}</div>
              <div style={{ background: "#eef6fb", borderRadius: 10, padding: "8px 12px", color: "#4a5d72", fontSize: 14, lineHeight: 1.45 }}>{a.answer}</div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
