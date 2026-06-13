"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import ToothMascot from "@/components/ui/ToothMascot";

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
        <div style={{ color: "#9a8aa6", padding: "6px 0" }}>No evidence yet — talk to the patient and run examinations.</div>
      ) : (
        <div style={{ textAlign: "left", display: "flex", flexDirection: "column", gap: 12 }}>
          {findings.map((f, i) => (
            <div key={"f" + i} style={{ position: "relative", background: "#fff", border: "2px solid var(--opd-line)", borderRadius: 16, padding: "14px 14px 14px 18px", boxShadow: "0 5px 14px rgba(113,1,147,.1)", overflow: "hidden" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: "linear-gradient(180deg,#f5b748,#e08a00)" }} />
              <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 9 }}>
                <span style={{ fontSize: 11, letterSpacing: 1, color: "#c97f1a", background: "#fdf0d8", padding: "3px 9px", borderRadius: 20 }}>FINDING</span>
                <span style={{ color: "var(--opd-ink)", fontSize: 14 }}>{f.label}</span>
              </div>
              {f.img && <img src={f.img} alt={f.label} onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ width: "100%", borderRadius: 10, marginBottom: 9, border: "1px solid var(--opd-line)" }} />}
              <div style={{ color: "#5a4a66", fontSize: 14, lineHeight: 1.5 }}>{f.text}</div>
            </div>
          ))}

          {asked.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", borderRadius: 12, padding: "10px 16px", boxShadow: "0 6px 16px rgba(113,1,147,.3)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
              <span style={{ flex: 1, letterSpacing: 1, fontSize: 14 }}>HISTORY CLUES</span>
              <span style={{ fontSize: 22 }}>{asked.length}</span>
            </div>
          )}

          {asked.map((a, i) => (
            <div key={a.question} style={{ position: "relative", background: "#fff", border: "2px solid var(--opd-line)", borderRadius: 16, padding: "14px 14px 14px 18px", boxShadow: "0 5px 14px rgba(113,1,147,.1)", overflow: "hidden" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))" }} />
              <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 9 }}>
                <span style={{ width: 26, height: 26, borderRadius: 8, background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flex: "none", boxShadow: "0 3px 8px rgba(113,1,147,.3)" }}>{i + 1}</span>
                <span style={{ fontSize: 11, letterSpacing: 1, color: "var(--opd-purple)", background: "#f1e3fa", padding: "3px 9px", borderRadius: 20 }}>HISTORY</span>
              </div>
              <div style={{ color: "var(--opd-ink)", fontSize: 15, marginBottom: 9 }}>{a.question}</div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 9 }}>
                <ToothMascot type="incisor" size={30} />
                <div style={{ background: "#f4ecfa", borderRadius: "4px 14px 14px 14px", padding: "8px 12px", color: "#5a4a66", fontSize: 14, lineHeight: 1.45, flex: 1 }}>{a.answer}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
