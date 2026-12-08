"use client";

import { supabase } from "@/lib/supabaseClient";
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

  const label = { fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-purple-d)", letterSpacing: 0.5, marginBottom: 6, textTransform: "uppercase" };
  const panel = { background: "#fff", borderRadius: 12, padding: "11px 14px", border: "1px solid var(--opd-line)", boxShadow: "0 3px 9px rgba(31,95,168,.08)" };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "relative", display: "flex", width: "min(95vw, 760px)", height: "min(440px, 86vh)",
        background: "linear-gradient(160deg,#d9eefc,#b6ddf6)", border: "3px solid #fff", borderRadius: 24,
        boxShadow: "0 24px 60px rgba(31,95,168,.4)", overflow: "hidden", ...cardStyle,
      }}
    >
      {/* LEFT — evidence photo taped to the board (detective style, slightly tilted) */}
      <div style={{ flex: "0 0 40%", minWidth: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ position: "relative", width: "88%", maxWidth: 240, transform: "rotate(-3deg)", background: "#fff", padding: "11px 11px 28px", borderRadius: 6, boxShadow: "0 14px 30px rgba(18,42,72,.32)" }}>
          {/* washi tape */}
          <div style={{ position: "absolute", top: -11, left: "50%", transform: "translateX(-50%) rotate(-5deg)", width: 86, height: 24, background: "rgba(150,200,235,.55)", border: "1px solid rgba(255,255,255,.6)", boxShadow: "0 2px 5px rgba(0,0,0,.12)" }} />
          <div style={{ position: "relative", aspectRatio: "4 / 5", borderRadius: 3, overflow: "hidden", background: "linear-gradient(180deg,#cfe6f7,#a9d0ee)" }}>
            {hasPatient(id) ? (
              <PatientBust id={id} mood="worried" />
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", padding: "24%", opacity: .9 }}><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg>
                <img src={photoUrl} alt="patient" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ position: "relative", width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              </>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT — info + history */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", padding: "18px 46px 18px 22px", overflowY: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-purple-d)", letterSpacing: 0.5 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>
            PATIENT RECORD
          </span>
          <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-purple)", background: "#fff", border: "1px solid var(--opd-line)", borderRadius: 20, padding: "2px 10px" }}>CASE #{id}</span>
        </div>

        <div style={{ fontSize: 22, color: "var(--opd-ink)", lineHeight: 1.2, marginBottom: 9, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{data.patient_name || "Unknown Patient"}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 16 }}>
          {age != null && age !== "" && <span style={{ fontSize: 13, color: "var(--opd-purple-d)", background: "#fff", border: "1px solid var(--opd-line)", borderRadius: 20, padding: "4px 12px", boxShadow: "0 2px 6px rgba(31,95,168,.1)" }}>Age {age}</span>}
          {gender != null && gender !== "" && <span style={{ fontSize: 13, color: "var(--opd-purple-d)", background: "#fff", border: "1px solid var(--opd-line)", borderRadius: 20, padding: "4px 12px", boxShadow: "0 2px 6px rgba(31,95,168,.1)" }}>{gender}</span>}
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={label}>Chief Complaint</div>
          <div style={{ ...panel, fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 15, lineHeight: 1.55, borderLeft: "4px solid var(--opd-purple-l)" }}>{data.chief_complaint || "—"}</div>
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

      {/* right-edge ▸ tab — blends into the board, go to the clinical exam */}
      {onNext && (
        <button onClick={onNext} title="Begin examination" aria-label="Begin examination" className={highlight ? "tut-glow" : undefined}
          style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", width: 42, height: 66, border: "none", borderRadius: "16px 0 0 16px", background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "-4px 0 14px rgba(31,95,168,.3)" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      )}

      {/* corner × — Patient File review */}
      {onClose && (
        <button onClick={onClose} aria-label="Close" style={{ position: "absolute", top: 12, right: 14, width: 30, height: 30, borderRadius: 9, border: "none", background: "rgba(255,255,255,.7)", color: "var(--opd-purple)", fontSize: 19, lineHeight: 1, cursor: "pointer", boxShadow: "0 2px 8px rgba(31,95,168,.2)" }}>×</button>
      )}
    </div>
  );
}
