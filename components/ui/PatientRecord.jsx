"use client";

import { supabase } from "@/lib/supabaseClient";
import GameIcon from "@/components/GameIcon";
import { PatientBust, hasPatient } from "@/components/game/PatientBust";

// Wide "blue board" patient card — big photo on the left, info + history on the right.
// Patient photo: image/patient/{id}_patient.png (falls back to a silhouette if missing).
// onNext  -> shows the ▸ button on the right edge (intro: go to clinical exam)
// onClose -> shows the × in the corner (Patient File review)
export default function PatientRecord({ id, data, history = [], onNext, onClose, cardStyle, highlight }) {
  const photoUrl = supabase.storage.from("image").getPublicUrl(`patient/${id}_patient.png`).data.publicUrl;
  const age = data.patient_age;
  const gender = data.patient_gender;

  // history may be a jsonb array, an array of {question,answer}, or a plain text blob
  const items = Array.isArray(data.history)
    ? data.history.map((h) => (typeof h === "string" ? h : h.answer || h.question || "")).filter(Boolean)
    : typeof data.history === "string"
      ? data.history.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
      : (history || []).map((h) => (typeof h === "string" ? h : h.answer || h.question || "")).filter(Boolean);

  const label = { fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, color: "var(--opd-purple-d)", letterSpacing: 0.5, marginBottom: 6, textTransform: "uppercase" };
  const panel = { background: "var(--opd-surface)", borderRadius: "var(--opd-radius)", padding: "11px 14px", border: "2px solid var(--opd-line)" }; // inner box: flat, so the outer card stays the focal frame

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="pr-board"
      style={{
        position: "relative", display: "flex", width: "min(95vw, 760px)", minHeight: "min(440px, 86vh)", maxHeight: "86vh",
        background: "linear-gradient(160deg,#d9eefc,#b6ddf6)", border: "var(--opd-border)", borderRadius: "var(--opd-radius)",
        boxShadow: "var(--opd-shadow-panel)", overflow: "hidden", ...cardStyle,
      }}
    >
      {/* LEFT — evidence photo taped to the board (detective style, slightly tilted) */}
      <div className="pr-photo" style={{ flex: "0 0 40%", minWidth: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ position: "relative", width: "88%", maxWidth: 240, transform: "rotate(-3deg)", background: "#fff", border: "var(--opd-border)", padding: "11px 11px 28px", borderRadius: 6, boxShadow: "var(--opd-shadow-panel)" }}>
          {/* washi tape */}
          <div style={{ position: "absolute", top: -11, left: "50%", transform: "translateX(-50%) rotate(-5deg)", width: 86, height: 24, background: "rgba(150,200,235,.55)", border: "1px solid rgba(255,255,255,.6)", boxShadow: "none" }} />
          <div style={{ position: "relative", aspectRatio: "4 / 5", borderRadius: 3, overflow: "hidden", background: "linear-gradient(180deg,#cfe6f7,#a9d0ee)" }}>
            {hasPatient(id) ? (
              <PatientBust id={id} mood="worried" />
            ) : (
              <>
                <GameIcon name="exam/patient-avatar" size="hero" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", padding: "24%", opacity: .9 }} />
                <img src={photoUrl} alt="patient" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ position: "relative", width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              </>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT — info + history */}
      <div className="pr-info" style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", padding: "18px 46px 18px 22px", overflowY: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, paddingRight: onClose ? 30 : 0 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, color: "var(--opd-purple-d)", letterSpacing: 0.5 }}>
            <GameIcon name="hud/patient-file" size="sm" />
            PATIENT RECORD
          </span>
          <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, color: "var(--opd-accent-text)", background: "var(--opd-readout-bg)", border: "var(--opd-chip-border)", borderRadius: 999, padding: "2px 10px" }}>CASE #{id}</span>
        </div>

        <div style={{ fontSize: 22, color: "var(--opd-ink)", lineHeight: 1.2, marginBottom: 9 }}>{data.patient_name || "Unknown Patient"}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 16 }}>
          {age != null && age !== "" && <span className="opd-chip" style={{ fontSize: 14, color: "var(--opd-purple-d)", background: "var(--opd-readout-bg)", padding: "3px 12px" }}>Age {age}</span>}
          {gender != null && gender !== "" && <span className="opd-chip" style={{ fontSize: 14, color: "var(--opd-purple-d)", background: "var(--opd-readout-bg)", padding: "3px 12px" }}>{gender}</span>}
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={label}>Chief Complaint</div>
          <div style={{ ...panel, fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 16.5, lineHeight: 1.55, borderLeft: "4px solid var(--opd-purple-l)" }}>{data.chief_complaint || "—"}</div>
        </div>

        {items.length > 0 && (
          <div>
            <div style={label}>History</div>
            <ul style={{ ...panel, margin: 0, paddingLeft: 32, fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 16.5, lineHeight: 1.6, listStyle: "disc" }}>
              {items.map((t, i) => <li key={i} style={{ marginBottom: 4 }}>{t}</li>)}
            </ul>
          </div>
        )}
      </div>

      {/* right-edge ▸ tab — blends into the board, go to the clinical exam */}
      {onNext && (
        <button onClick={onNext} title="Begin examination" aria-label="Begin examination" className={highlight ? "tut-glow" : undefined}
          style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", width: 44, height: 66, borderRadius: "16px 0 0 16px", borderRight: "none", background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", border: "var(--opd-border)", boxShadow: "var(--opd-shadow-1)" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      )}

      {/* corner × — Patient File review */}
      {onClose && (
        <button onClick={onClose} aria-label="Close" className="opd-close" style={{ position: "absolute", top: 10, right: 12 }}>×</button>
      )}
    </div>
  );
}
