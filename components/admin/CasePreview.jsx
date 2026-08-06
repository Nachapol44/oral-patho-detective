"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import HistoViewer from "@/components/game/HistoViewer";
import CrosswordPuzzle from "@/components/game/CrosswordPuzzle";

// Quick in-admin preview to spot broken/missing images & a malformed crossword
// before publishing. Uses the real game components so it matches what players see.
function imgUrl(folder, id, suffix) {
  return supabase.storage.from("image").getPublicUrl(`${folder}/${id}${suffix}.png`).data.publicUrl;
}

function Shot({ url, alt, frame }) {
  const [ok, setOk] = useState(true);
  return (
    <div style={{ ...frame, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      {ok ? (
        <img src={url} alt={alt} onError={() => setOk(false)} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block" }} />
      ) : (
        <div style={{ textAlign: "center", color: "#e0356b", fontSize: 13, fontFamily: "'IBM Plex Sans Thai',sans-serif", padding: 12 }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 6 }}><circle cx="12" cy="12" r="9" /><path d="M15 9l-6 6M9 9l6 6" /></svg>
          <div>No image uploaded</div>
        </div>
      )}
    </div>
  );
}

const sectionCap = { display: "inline-flex", alignItems: "center", gap: 8, fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, letterSpacing: 1, color: "var(--opd-purple)", marginBottom: 10 };

export default function CasePreview({ id, form, onClose }) {
  const match = form?.histo_match && Array.isArray(form.histo_match.boxes) && form.histo_match.boxes.length ? form.histo_match : null;
  const crossword = !match && form?.histo_crossword && Array.isArray(form.histo_crossword.entries) && form.histo_crossword.entries.length ? form.histo_crossword : null;
  const xN = (form?.xray_quiz || []).length, hN = (form?.histo_quiz || []).length, tN = (form?.treatment_quiz || []).length;

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 1300, background: "rgba(8,28,52,.55)", backdropFilter: "blur(3px)", overflowY: "auto", display: "flex", padding: "24px 12px" }}>
      <div onClick={(e) => e.stopPropagation()} className="opd-card" style={{ position: "relative", maxWidth: 920, width: "100%", margin: "auto", padding: "22px 22px 28px", background: "#fff" }}>
        <button onClick={onClose} aria-label="Close" style={{ position: "absolute", top: 12, right: 14, width: 34, height: 34, borderRadius: 10, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-purple)", fontSize: 20, cursor: "pointer", zIndex: 2 }}>×</button>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <h2 style={{ fontSize: 22, color: "var(--opd-purple)" }}>Preview — Case {id}</h2>
        </div>
        <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#8a98a8", marginBottom: 18 }}>
          How the assets look in-game. Save first if you just uploaded images. Quizzes: X-ray {xN} · Histo {hN} · Treatment {tN}.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 18, marginBottom: 18 }}>
          <div>
            <span style={sectionCap}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 3v18M16 3v18M4 9h16M4 15h16" /></svg> RADIOGRAPH</span>
            <Shot url={imgUrl("xray", id, "_xray")} alt="x-ray" frame={{ aspectRatio: "4/5", maxWidth: 220, margin: "0 auto", borderRadius: 12, background: "#0c1c34", border: "5px solid #fff", boxShadow: "0 10px 26px rgba(15,55,110,.4)" }} />
          </div>
          <div>
            <span style={sectionCap}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h4M11 3v5M11 8l-3 6a4 4 0 0 0 8 0l-3-6M5 21h14" /></svg> HISTOLOGY (drag to pan)</span>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <HistoViewer imgUrl={imgUrl("histo", id, "_histo")} size={240} gray />
            </div>
          </div>
          <div>
            <span style={sectionCap}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h4M11 3v5M11 8l-3 6a4 4 0 0 0 8 0l-3-6M5 21h14" /></svg> CLINICAL</span>
            <Shot url={imgUrl("clinical", id, "_clinical")} alt="clinical" frame={{ aspectRatio: "4/3", maxWidth: 260, margin: "0 auto", borderRadius: 12, background: "#eef6fb", border: "2px solid var(--opd-line)" }} />
          </div>
        </div>

        {match && (
          <div style={{ borderTop: "1px solid var(--opd-line)", paddingTop: 16, marginBottom: 18 }}>
            <span style={sectionCap}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" /></svg> LABELING GAME ({match.boxes.length} box{match.boxes.length === 1 ? "" : "es"} · answers shown)</span>
            <div style={{ position: "relative", width: "100%", aspectRatio: "16/9", borderRadius: 12, overflow: "hidden", border: "2px solid var(--opd-line)", background: "#0d0f14" }}>
              <Shot url={imgUrl("histo", id, "_histo")} alt="histology" frame={{ position: "absolute", inset: 0 }} />
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}>
                {match.boxes.map((b, i) => { const ax = b.ax != null ? b.ax : b.x || 0, ay = b.ay != null ? b.ay : b.y || 0, bx = b.bx != null ? b.bx : b.x || 0, by = b.by != null ? b.by : b.y || 0; return <line key={i} x1={ax} y1={ay} x2={bx} y2={by} stroke="#21b378" style={{ strokeWidth: 2 }} vectorEffect="non-scaling-stroke" />; })}
              </svg>
              {match.boxes.map((b, i) => { const ax = b.ax != null ? b.ax : b.x || 0, ay = b.ay != null ? b.ay : b.y || 0; return <span key={"a" + i} style={{ position: "absolute", left: `${ax}%`, top: `${ay}%`, transform: "translate(-50%,-50%)", width: 11, height: 11, borderRadius: "50%", background: "#21b378", border: "2px solid #0f7a52", zIndex: 2 }} />; })}
              {match.boxes.map((b, i) => { const bx = b.bx != null ? b.bx : b.x || 0, by = b.by != null ? b.by : b.y || 0; return <div key={i} style={{ position: "absolute", left: `${bx}%`, top: `${by}%`, transform: "translate(-50%,-50%)", padding: "5px 10px", borderRadius: 10, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", border: "2px solid #21b378", background: "rgba(233,250,240,.95)", color: "#15803d", boxShadow: "0 4px 10px rgba(0,0,0,.3)", zIndex: 3 }}>{b.answer || "—"}</div>; })}
            </div>
            {(match.distractors || []).length > 0 && <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 12.5, color: "#8a98a8", marginTop: 8 }}>Distractors: {match.distractors.join(", ")}</div>}
          </div>
        )}

        {crossword && (
          <div style={{ borderTop: "1px solid var(--opd-line)", paddingTop: 16 }}>
            <span style={sectionCap}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 3v18" /></svg> CROSSWORD (answers shown faintly to check layout)</span>
            <CrosswordPuzzle data={crossword} highlight />
          </div>
        )}
      </div>
    </div>
  );
}
