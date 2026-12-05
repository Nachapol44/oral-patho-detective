"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import { logAudit } from "@/lib/audit";
import QuizEditor from "@/components/admin/QuizEditor";
import CrosswordEditor from "@/components/admin/CrosswordEditor";
import HistoMatchEditor from "@/components/admin/HistoMatchEditor";
import CasePreview from "@/components/admin/CasePreview";
import { compressImage, IMAGE_PRESETS } from "@/lib/compressImage";

const IMAGES = [
  { folder: "clinical", suffix: "_clinical", label: "Clinical photo" },
  { folder: "xray", suffix: "_xray", label: "X-ray film" },
  { folder: "histo", suffix: "_histo", label: "Histology slide" },
  { folder: "patient", suffix: "_patient", label: "Patient photo" },
  { folder: "background", suffix: "_clinic_room", label: "Dental room background" },
  { folder: "background", suffix: "_xray_room", label: "X-ray room background" },
  { folder: "background", suffix: "_histo_room", label: "Microscope lab background" },
  { folder: "background", suffix: "_diag_room", label: "Diagnosis room background" },
];

// case-0 room backgrounds — used as the fallback for every stage that has none of its own
const BACKUP_BG = [
  { folder: "background", suffix: "_clinic_room", label: "Dental room (default)" },
  { folder: "background", suffix: "_xray_room", label: "X-ray room (default)" },
  { folder: "background", suffix: "_histo_room", label: "Microscope lab (default)" },
  { folder: "background", suffix: "_diag_room", label: "Diagnosis room (default)" },
];

const blank = {
  id: "", name: "", patient_name: "", patient_age: "", patient_gender: "",
  chief_complaint: "", history: "", clinical_desc: "", xray_desc: "", histo_desc: "",
  correct_diagnosis: "", description: "", xray_quiz: [], histo_quiz: [], treatment_quiz: [], histo_crossword: null, histo_match: null,
  sort_order: "", published: true,
};

function ImageSlot({ id, folder, suffix, label, readOnly = false }) {
  const path = `${folder}/${id}${suffix}.png`;
  const base = `${id}${suffix}__`; // prefix of trashed versions
  const [bust, setBust] = useState(0);
  const [status, setStatus] = useState("");
  const [versions, setVersions] = useState(null); // null = hidden, [] = loaded
  const [zoom, setZoom] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const url = supabase.storage.from("image").getPublicUrl(path).data.publicUrl + (bust ? `?t=${bust}` : "");

  async function download() {
    try {
      const res = await fetch(url); const blob = await res.blob();
      const u = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = u; a.download = `${id}${suffix}.png`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(u);
    } catch { window.open(url, "_blank", "noopener"); }
  }

  async function onPick(e) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setStatus("Optimizing…");
    const file = await compressImage(picked, IMAGE_PRESETS[folder] || IMAGE_PRESETS.background); // → WebP, same storage path
    setStatus(`Uploading… (${Math.round(picked.size / 1024)} KB → ${Math.round(file.size / 1024)} KB)`);
    // keep a recoverable copy of whatever is there now (no-op if nothing exists)
    try { await supabase.storage.from("image").copy(path, `trash/${folder}/${base}${Date.now()}.png`); } catch {}
    const { error } = await supabase.storage.from("image").upload(path, file, { upsert: true, contentType: file.type });
    setStatus(error ? `✗ ${error.message}` : "✓ Uploaded (previous version saved)");
    if (!error) { setBust(Date.now()); if (versions) loadVersions(); }
  }

  async function loadVersions() {
    const { data } = await supabase.storage.from("image").list(`trash/${folder}`, { limit: 100, search: base });
    const list = (data || []).filter((f) => f.name.startsWith(base)).sort((a, b) => b.name.localeCompare(a.name));
    setVersions(list);
  }
  async function restore(name) {
    setStatus("Restoring…");
    const { error } = await supabase.storage.from("image").copy(`trash/${folder}/${name}`, path);
    setStatus(error ? `✗ ${error.message}` : "✓ Restored");
    if (!error) setBust(Date.now());
  }
  const verUrl = (name) => supabase.storage.from("image").getPublicUrl(`trash/${folder}/${name}`).data.publicUrl;
  const verWhen = (name) => { const m = name.match(/__(\d+)\.png$/); return m ? new Date(Number(m[1])).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : ""; };

  return (
    <div style={{ border: "2px solid var(--opd-line)", borderRadius: 12, padding: 10, background: "#fff" }}>
      <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, color: "var(--opd-purple)", marginBottom: 6 }}>{label}</div>
      <div onClick={() => imgOk && setZoom(true)} title={imgOk ? "Click to view / save" : ""} style={{ position: "relative", height: 96, borderRadius: 8, background: "#eef6fb", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 8, cursor: imgOk ? "zoom-in" : "default" }}>
        <img src={url} alt={label} onError={(e) => { e.currentTarget.style.display = "none"; setImgOk(false); }} onLoad={(e) => { e.currentTarget.style.display = "block"; setImgOk(true); }} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
        {imgOk && <span style={{ position: "absolute", bottom: 4, right: 4, background: "rgba(0,0,0,.5)", color: "#fff", borderRadius: 6, padding: "2px 6px", fontSize: 10, pointerEvents: "none" }}>view</span>}
      </div>

      {zoom && (
        <div onClick={() => setZoom(false)} style={{ position: "fixed", inset: 0, zIndex: 1400, background: "rgba(8,28,52,.82)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
          <img src={url} alt={label} onClick={(e) => e.stopPropagation()} style={{ maxWidth: "92vw", maxHeight: "76vh", objectFit: "contain", borderRadius: 12, background: "#fff", boxShadow: "0 20px 50px rgba(0,0,0,.5)" }} />
          <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <button type="button" onClick={download} className="opd-btn btn-play" style={{ width: "auto", padding: "10px 22px", fontSize: 15, display: "inline-flex", alignItems: "center", gap: 8 }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
              Download
            </button>
            <a href={url} target="_blank" rel="noopener noreferrer" className="opd-btn btn-2" style={{ width: "auto", padding: "10px 22px", fontSize: 15 }}>Open in new tab</a>
            <button type="button" onClick={() => setZoom(false)} className="opd-btn btn-2" style={{ width: "auto", padding: "10px 22px", fontSize: 15 }}>Close</button>
          </div>
          <div style={{ color: "#cfe0ef", fontSize: 11, fontFamily: "'IBM Plex Mono',monospace" }}>{path}</div>
        </div>
      )}
      {!readOnly && <input type="file" accept="image/*" onChange={onPick} style={{ fontSize: 12, width: "100%" }} />}
      <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 10, color: "#8a98a8", marginTop: 4, wordBreak: "break-all" }}>{path}</div>
      {status && <div style={{ fontSize: 12, color: status[0] === "✓" ? "#16a37b" : "#e0356b", marginTop: 2 }}>{status}</div>}
      {!readOnly && (
      <button type="button" onClick={() => { if (versions === null) loadVersions(); else setVersions(null); }} style={{ marginTop: 6, fontSize: 12, color: "var(--opd-purple)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
        {versions === null ? "↺ Previous versions" : "Hide versions"}
      </button>
      )}
      {!readOnly && versions !== null && (
        <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 6 }}>
          {versions.length === 0 ? (
            <div style={{ fontSize: 12, color: "#9a8aa6" }}>No saved versions yet.</div>
          ) : versions.map((v) => (
            <div key={v.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <img src={verUrl(v.name)} alt="" style={{ width: 34, height: 34, objectFit: "cover", borderRadius: 6, border: "1px solid var(--opd-line)", flex: "none" }} />
              <span style={{ flex: 1, fontSize: 11, color: "#8a98a8" }}>{verWhen(v.name)}</span>
              <button type="button" onClick={() => restore(v.name)} style={{ fontSize: 12, color: "var(--opd-purple)", background: "#eef6fb", border: "1px solid var(--opd-line)", borderRadius: 8, padding: "4px 10px", cursor: "pointer" }}>Restore</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const lbl = { fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, letterSpacing: 0.4, color: "var(--opd-purple)", marginBottom: 6, display: "block", textTransform: "uppercase" };
const field = { fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 15, padding: "10px 12px", borderRadius: 10, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", width: "100%", outline: "none" };

export default function CaseEditor() {
  const router = useRouter();
  const { caseId } = useParams();
  const isNew = caseId === "new";

  const { user } = useAuth();
  const [form, setForm] = useState(blank);
  const [preview, setPreview] = useState(false);
  const [loaded, setLoaded] = useState(isNew);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (isNew) return;
    supabase.from("cases").select("*").eq("id", caseId).maybeSingle().then(({ data, error }) => {
      if (error) { setMsg(error.message); setLoaded(true); return; }
      if (!data) { setForm({ ...blank, id: caseId }); setLoaded(true); return; } // e.g. tutorial case 0 not created yet
      setForm({
        ...blank, ...data,
        id: data.id,
        xray_quiz: Array.isArray(data.xray_quiz) ? data.xray_quiz : [],
        histo_quiz: Array.isArray(data.histo_quiz) ? data.histo_quiz : [],
        treatment_quiz: Array.isArray(data.treatment_quiz) ? data.treatment_quiz : [],
        histo_crossword: data.histo_crossword && typeof data.histo_crossword === "object" ? data.histo_crossword : null,
        histo_match: data.histo_match && typeof data.histo_match === "object" ? data.histo_match : null,
        description: data.description || "",
        sort_order: data.sort_order ?? "",
        published: data.published !== false,
      });
      setLoaded(true);
    });
  }, [caseId, isNew]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setVal = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const effId = isNew ? form.id : caseId;

  async function save() {
    setMsg("");
    if (isNew && String(form.id).trim() === "") { setMsg("Case ID is required."); return; }
    setSaving(true);
    const row = {
      id: isNew ? Number(form.id) : Number(caseId),
      name: form.name || null,
      patient_name: form.patient_name || null,
      patient_age: form.patient_age === "" ? null : form.patient_age,
      patient_gender: form.patient_gender || null,
      chief_complaint: form.chief_complaint || null,
      history: form.history || null,
      clinical_desc: form.clinical_desc || null,
      xray_desc: form.xray_desc || null,
      histo_desc: form.histo_desc || null,
      correct_diagnosis: form.correct_diagnosis || null,
      description: form.description || null,
      xray_quiz: form.xray_quiz || [],
      histo_quiz: form.histo_quiz || [],
      treatment_quiz: form.treatment_quiz || [],
      histo_crossword: form.histo_crossword || null,
      histo_match: form.histo_match || null,
      sort_order: form.sort_order === "" || form.sort_order == null ? (isNew ? Number(form.id) : Number(caseId)) : Number(form.sort_order),
      published: form.published !== false,
    };
    const { error } = await supabase.from("cases").upsert(row, { onConflict: "id" });
    setSaving(false);
    if (error) { setMsg("✗ " + error.message); return; }
    logAudit("case.save", `Case ${row.id}${row.name ? " · " + row.name : ""}`, null, { id: user?.id, name: user?.email ? user.email.split("@")[0] : null });
    setMsg("✓ Saved");
    if (isNew) router.replace(`/admin/cases/${row.id}`);
  }

  if (!loaded) return <div style={{ color: "#9a8aa6", padding: 20 }}>Loading…</div>;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
        <Link href="/admin" style={{ textDecoration: "none", color: "var(--opd-purple)", fontSize: 15 }}>← Cases</Link>
        <h1 style={{ fontSize: 26, color: "var(--opd-purple)" }}>{isNew ? "New Case" : `Edit Case #${caseId}`}</h1>
        {effId !== "" && effId != null && (
          <button onClick={() => setPreview(true)} className="opd-btn btn-2" style={{ width: "auto", marginLeft: "auto", padding: "11px 20px", fontSize: 15, display: "inline-flex", alignItems: "center", gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
            Preview
          </button>
        )}
        <button onClick={save} disabled={saving} className="opd-btn btn-play" style={{ width: "auto", marginLeft: effId !== "" && effId != null ? 0 : "auto", padding: "11px 26px", fontSize: 16 }}>{saving ? "Saving…" : "Save"}</button>
      </div>
      {preview && <CasePreview id={effId} form={form} onClose={() => setPreview(false)} />}
      {msg && <div style={{ background: msg[0] === "✓" ? "#eafaf0" : "#fdeef2", border: `1px solid ${msg[0] === "✓" ? "#bfe8cf" : "#f6c9d6"}`, color: msg[0] === "✓" ? "#15803d" : "#b91c4b", borderRadius: 12, padding: "10px 14px", marginBottom: 16, fontSize: 14 }}>{msg}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>
        <div>
          <label style={lbl}>Case ID {isNew && "(number, required)"}</label>
          <input style={{ ...field, opacity: isNew ? 1 : 0.6 }} value={isNew ? form.id : caseId} onChange={isNew ? set("id") : undefined} disabled={!isNew} inputMode="numeric" />
        </div>
        <div>
          <label style={lbl}>Case name</label>
          <input style={field} value={form.name} onChange={set("name")} placeholder="e.g. Case 1: Palatal swelling" />
        </div>
        <div>
          <label style={lbl}>Sort order (play sequence)</label>
          <input style={field} value={form.sort_order} onChange={set("sort_order")} inputMode="numeric" placeholder="lower = earlier" />
        </div>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 9, fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, color: "var(--opd-ink)", cursor: "pointer", padding: "10px 0" }}>
            <input type="checkbox" checked={form.published !== false} onChange={(e) => setVal("published", e.target.checked)} style={{ width: 18, height: 18, accentColor: "#16a37b" }} />
            Published (visible & playable in game)
          </label>
        </div>
      </div>

      <div className="opd-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 12 }}>Patient</div>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
          <div><label style={lbl}>Name</label><input style={field} value={form.patient_name} onChange={set("patient_name")} /></div>
          <div><label style={lbl}>Age</label><input style={field} value={form.patient_age} onChange={set("patient_age")} /></div>
          <div><label style={lbl}>Gender</label><input style={field} value={form.patient_gender} onChange={set("patient_gender")} /></div>
        </div>
        <label style={lbl}>Chief complaint</label>
        <textarea style={{ ...field, minHeight: 60, resize: "vertical", marginBottom: 12 }} value={form.chief_complaint} onChange={set("chief_complaint")} />
        <label style={lbl}>History (one statement per line)</label>
        <textarea style={{ ...field, minHeight: 96, resize: "vertical" }} value={form.history} onChange={set("history")} placeholder={"The swelling has been present for about a year.\nIt is not painful or tender."} />
      </div>

      <div className="opd-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 12 }}>Findings & Diagnosis</div>
        <label style={lbl}>Clinical description</label>
        <textarea style={{ ...field, minHeight: 60, resize: "vertical", marginBottom: 12 }} value={form.clinical_desc} onChange={set("clinical_desc")} />
        <label style={lbl}>Radiograph interpretation <span style={{ textTransform: "none", color: "#8a98a8", letterSpacing: 0 }}>— shown in the Evidence Log only AFTER the X-ray quiz</span></label>
        <textarea style={{ ...field, minHeight: 60, resize: "vertical", marginBottom: 12 }} value={form.xray_desc} onChange={set("xray_desc")} placeholder="e.g. Well-defined radiolucency with a corticated border…" />
        <label style={lbl}>Histopathology description <span style={{ textTransform: "none", color: "#8a98a8", letterSpacing: 0 }}>— shown in the Evidence Log only AFTER the histology quiz</span></label>
        <textarea style={{ ...field, minHeight: 60, resize: "vertical", marginBottom: 12 }} value={form.histo_desc} onChange={set("histo_desc")} />
        <label style={lbl}>Correct diagnosis <span style={{ textTransform: "none", color: "#8a98a8", letterSpacing: 0 }}>— extra accepted names after "|" (the first is shown to players); small typos are forgiven</span></label>
        <input style={{ ...field, marginBottom: 12 }} value={form.correct_diagnosis} onChange={set("correct_diagnosis")} placeholder="e.g. Medication-related osteonecrosis of the jaw | MRONJ" />
        <label style={lbl}>Teaching point <span style={{ textTransform: "none", color: "#8a98a8", letterSpacing: 0 }}>— shown on the result screen after the case (key features, why this diagnosis)</span></label>
        <textarea style={{ ...field, minHeight: 80, resize: "vertical" }} value={form.description} onChange={set("description")} placeholder="e.g. Ossifying fibroma: well-defined, expansile, mixed radiolucent–radiopaque lesion of the mandible in young adults; cellular fibrous stroma with bone/cementum-like calcifications…" />
      </div>

      <div className="opd-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 6 }}>Images</div>
        {effId === "" || effId == null ? (
          <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#9a8aa6" }}>Enter a Case ID first to enable uploads.</div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 12 }}>
            {IMAGES.map((im) => <ImageSlot key={im.suffix} id={effId} {...im} />)}
          </div>
        )}
      </div>

      {/* shared fallback backgrounds (from the Tutorial case 0) — view/save only */}
      {String(effId) !== "0" && (
        <div className="opd-card" style={{ padding: 16, marginBottom: 16, background: "linear-gradient(180deg,#fff,#f6faff)" }}>
          <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 4, display: "flex", alignItems: "center", gap: 8 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--opd-amber-d)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
            Default backgrounds (fallback)
          </div>
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#8a98a8", marginBottom: 12 }}>
            These come from the <b>Tutorial case (0)</b> and are used automatically for any room where this case has no background of its own. View / save only — edit them in the Tutorial case.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 12 }}>
            {BACKUP_BG.map((im) => <ImageSlot key={im.suffix} id="0" {...im} readOnly />)}
          </div>
        </div>
      )}

      <div className="opd-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 12 }}>X-ray quiz</div>
        <QuizEditor label="X-RAY" value={form.xray_quiz} onChange={(v) => setVal("xray_quiz", v)} />
      </div>
      <div className="opd-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 12 }}>Histology quiz</div>
        <QuizEditor label="HISTO" value={form.histo_quiz} onChange={(v) => setVal("histo_quiz", v)} />
      </div>
      <div className="opd-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 4, display: "flex", alignItems: "center", gap: 8 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--opd-purple)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
          Histology labeling game
        </div>
        <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#8a98a8", marginBottom: 12 }}>Players drag each term onto its box on the slide before the histology quiz. Scores from the “Histo labeling game” weight in Settings. Leave empty (or untick “Show in game”) to skip it.</div>
        <HistoMatchEditor id={effId} value={form.histo_match} onChange={(v) => setVal("histo_match", v)} />
      </div>
      <details className="opd-card" style={{ padding: "12px 16px", marginBottom: 16 }}>
        <summary style={{ fontSize: 14, color: "#8a98a8", cursor: "pointer", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>Legacy: Histology crossword (hidden — used only if no labeling game is set)</summary>
        <div style={{ marginTop: 12 }}>
          <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#8a98a8", marginBottom: 12 }}>Kept for reference. If the labeling game above has boxes, the crossword is ignored in the game.</div>
          <CrosswordEditor value={form.histo_crossword} onChange={(v) => setVal("histo_crossword", v)} />
        </div>
      </details>
      <div className="opd-card" style={{ padding: 16, marginBottom: 24 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 12 }}>Treatment quiz</div>
        <QuizEditor label="TREATMENT" value={form.treatment_quiz} onChange={(v) => setVal("treatment_quiz", v)} />
      </div>

      <button onClick={save} disabled={saving} className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 18 }}>{saving ? "Saving…" : "Save Case"}</button>
    </div>
  );
}
