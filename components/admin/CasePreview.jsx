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
  const crossword = form?.histo_crossword && Array.isArray(form.histo_crossword.entries) && form.histo_crossword.entries.length ? form.histo_crossword : null;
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
