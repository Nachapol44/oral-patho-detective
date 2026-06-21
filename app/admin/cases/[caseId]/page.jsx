"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import { logAudit } from "@/lib/audit";
import QuizEditor from "@/components/admin/QuizEditor";
import CrosswordEditor from "@/components/admin/CrosswordEditor";
import CasePreview from "@/components/admin/CasePreview";

const IMAGES = [
  { folder: "clinical", suffix: "_clinical", label: "Clinical photo" },
  { folder: "xray", suffix: "_xray", label: "X-ray film" },
  { folder: "histo", suffix: "_histo", label: "Histology slide" },
  { folder: "patient", suffix: "_patient", label: "Patient photo" },
  { folder: "background", suffix: "_clinic_room", label: "Dental room background" },
  { folder: "background", suffix: "_xray_room", label: "X-ray room background" },
];

const blank = {
  id: "", name: "", patient_name: "", patient_age: "", patient_gender: "",
  chief_complaint: "", history: "", clinical_desc: "", histo_desc: "",
  correct_diagnosis: "", xray_quiz: [], histo_quiz: [], treatment_quiz: [], histo_crossword: null,
  sort_order: "", published: true,
};

function ImageSlot({ id, folder, suffix, label }) {
  const path = `${folder}/${id}${suffix}.png`;
  const base = `${id}${suffix}__`; // prefix of trashed versions
  const [bust, setBust] = useState(0);
  const [status, setStatus] = useState("");
  const [versions, setVersions] = useState(null); // null = hidden, [] = loaded
  const url = supabase.storage.from("image").getPublicUrl(path).data.publicUrl + (bust ? `?t=${bust}` : "");

  async function onPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus("Uploading…");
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
      <div style={{ height: 96, borderRadius: 8, background: "#eef6fb", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
        <img src={url} alt={label} onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
      </div>
      <input type="file" accept="image/*" onChange={onPick} style={{ fontSize: 12, width: "100%" }} />
      <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 10, color: "#8a98a8", marginTop: 4, wordBreak: "break-all" }}>{path}</div>
      {status && <div style={{ fontSize: 12, color: status[0] === "✓" ? "#16a37b" : "#e0356b", marginTop: 2 }}>{status}</div>}
      <button type="button" onClick={() => { if (versions === null) loadVersions(); else setVersions(null); }} style={{ marginTop: 6, fontSize: 12, color: "var(--opd-purple)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
        {versions === null ? "↺ Previous versions" : "Hide versions"}
      </button>
      {versions !== null && (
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
      histo_desc: form.histo_desc || null,
      correct_diagnosis: form.correct_diagnosis || null,
      xray_quiz: form.xray_quiz || [],
      histo_quiz: form.histo_quiz || [],
      treatment_quiz: form.treatment_quiz || [],
      histo_crossword: form.histo_crossword || null,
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
        <label style={lbl}>Histopathology description</label>
        <textarea style={{ ...field, minHeight: 60, resize: "vertical", marginBottom: 12 }} value={form.histo_desc} onChange={set("histo_desc")} />
        <label style={lbl}>Correct diagnosis</label>
        <input style={field} value={form.correct_diagnosis} onChange={set("correct_diagnosis")} placeholder="e.g. Ossifying fibroma" />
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

      <div className="opd-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 12 }}>X-ray quiz</div>
        <QuizEditor label="X-RAY" value={form.xray_quiz} onChange={(v) => setVal("xray_quiz", v)} />
      </div>
      <div className="opd-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 12 }}>Histology quiz</div>
        <QuizEditor label="HISTO" value={form.histo_quiz} onChange={(v) => setVal("histo_quiz", v)} />
      </div>
      <div className="opd-card" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 4 }}>Histology crossword</div>
        <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#8a98a8", marginBottom: 12 }}>Players must solve this to unlock the histology slide. Leave empty (or untick “Show in game”) to skip it.</div>
        <CrosswordEditor value={form.histo_crossword} onChange={(v) => setVal("histo_crossword", v)} />
      </div>
      <div className="opd-card" style={{ padding: 16, marginBottom: 24 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 12 }}>Treatment quiz</div>
        <QuizEditor label="TREATMENT" value={form.treatment_quiz} onChange={(v) => setVal("treatment_quiz", v)} />
      </div>

      <button onClick={save} disabled={saving} className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 18 }}>{saving ? "Saving…" : "Save Case"}</button>
    </div>
  );
}
