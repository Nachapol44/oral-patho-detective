"use client";

import { supabase } from "@/lib/supabaseClient";
import { PatientBust, hasPatient } from "@/components/game/PatientBust";
import { CloseButton } from "@/components/ui/Overlay";

// Wide "blue board" patient card — photo on the left, info + history on the right.
// Under 640px it stacks: small photo on top, text below (see .rec-board in globals.css).
// Patient photo: the animated 2D patient when the case has one (lib/characters.js), otherwise
// image/patient/{id}_patient.png (falls back to a silhouette if missing).
// onNext  -> labelled primary button "Begin exam" (intro: go to the clinical exam)
// onClose -> close button in the corner (Patient File review)
export default function PatientRecord({ id, data, history = [], onNext, onClose, cardStyle, highlight, nextLabel = "Begin exam", note }) {
  const photoUrl = supabase.storage.from("image").getPublicUrl(`patient/${id}_patient.png`).data.publicUrl;
  const age = data.patient_age;
  const gender = data.patient_gender;

  // history may be a jsonb array, an array of {question,answer}, or a plain text blob
  const items = Array.isArray(data.history)
    ? data.history.map((h) => (typeof h === "string" ? h : h.answer || h.question || "")).filter(Boolean)
    : typeof data.history === "string"
      ? data.history.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
      : (history || []).map((h) => (typeof h === "string" ? h : h.answer || h.question || "")).filter(Boolean);

  const label = { fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-purple-d)", letterSpacing: 0.5, marginBottom: 6, textTransform: "uppercase" };
  const panel = { background: "#fff", borderRadius: 12, padding: "11px 14px", border: "1px solid var(--opd-line)", boxShadow: "0 3px 9px rgba(31,95,168,.08)" };
  const chip = { fontSize: 13, color: "var(--opd-purple-d)", background: "#fff", border: "1px solid var(--opd-line)", borderRadius: 20, padding: "4px 12px" };

  return (
    <div className="rec-board" onClick={(e) => e.stopPropagation()} style={cardStyle}>
      {/* photo — evidence photo taped to the board */}
      <div className="rec-photo">
        <div style={{ position: "relative", width: "88%", maxWidth: 240, transform: "rotate(-3deg)", background: "#fff", padding: "11px 11px 28px", borderRadius: 6, boxShadow: "0 14px 30px rgba(18,42,72,.32)" }}>
          <div style={{ position: "absolute", top: -11, left: "50%", transform: "translateX(-50%) rotate(-5deg)", width: 86, height: 24, background: "rgba(150,200,235,.55)", border: "1px solid rgba(255,255,255,.6)", boxShadow: "0 2px 5px rgba(0,0,0,.12)" }} />
          <div style={{ position: "relative", aspectRatio: "4 / 5", borderRadius: 3, overflow: "hidden", background: "linear-gradient(180deg,#cfe6f7,#a9d0ee)" }}>
            {!hasPatient(id) && <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", padding: "24%", opacity: .9 }}><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg>}
            {hasPatient(id) ? (
              <PatientBust id={id} mood="worried" />
            ) : (
              <img src={photoUrl} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ position: "relative", width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            )}
          </div>
        </div>
      </div>

      {/* info + history (only this part scrolls; the action stays visible) */}
      <div className="rec-body">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10, paddingRight: onClose ? 46 : 0 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-purple-d)", letterSpacing: 0.5 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>
            PATIENT RECORD
          </span>
          <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-purple-d)", background: "#fff", border: "1px solid var(--opd-line)", borderRadius: 20, padding: "2px 10px" }}>CASE #{id}</span>
        </div>

        <div className="rec-scroll">
          <h2 style={{ fontSize: 22, color: "var(--opd-ink)", lineHeight: 1.2, marginBottom: 9, fontFamily: "'IBM Plex Sans Thai',sans-serif", fontWeight: 600 }}>{data.patient_name || "Unknown Patient"}</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 16 }}>
            {age != null && age !== "" && <span style={chip}>Age {age}</span>}
            {gender != null && gender !== "" && <span style={chip}>{gender}</span>}
          </div>

          <div style={{ marginBottom: 14 }}>
            <div style={label}>Chief Complaint</div>
            <div style={{ ...panel, fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 15, lineHeight: 1.6, borderLeft: "4px solid var(--opd-purple-l)" }}>{data.chief_complaint || "—"}</div>
          </div>

          {items.length > 0 && (
            <div>
              <div style={label}>History</div>
              <ul style={{ ...panel, margin: 0, paddingLeft: 32, fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 15, lineHeight: 1.6, listStyle: "disc" }}>
                {items.map((t, i) => <li key={i} style={{ marginBottom: 4 }}>{t}</li>)}
              </ul>
            </div>
          )}
        </div>

        {onNext && (
          <div className="rec-foot" style={{ alignItems: "center", justifyContent: note ? "space-between" : "flex-end", flexWrap: "wrap" }}>
            {note && <span style={{ fontSize: 13, color: "var(--opd-muted)", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{note}</span>}
            <button type="button" onClick={onNext} className={"opd-btn btn-play" + (highlight ? " tut-glow" : "")}
              style={{ width: "auto", fontSize: 18, padding: "11px 26px", margin: 0 }}>
              {nextLabel}
              <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            </button>
          </div>
        )}
      </div>

      {onClose && <CloseButton onClick={onClose} />}
    </div>
  );
}
