"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import { trashCase } from "@/lib/trash";
import Modal, { modalBtn } from "@/components/ui/Modal";

export default function AdminCases() {
  const { user } = useAuth();
  const [cases, setCases] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(null); // { id, name }

  async function load() {
    const { data, error } = await supabase
      .from("cases")
      .select("id, name, patient_name, correct_diagnosis, sort_order, published")
      .gt("id", 0)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("id", { ascending: true });
    if (error) setErr(error.message);
    setCases(data || []);
  }
  useEffect(() => { load(); }, []);

  async function move(i, dir) {
    const j = i + dir;
    if (!cases || j < 0 || j >= cases.length) return;
    const a = cases[i], b = cases[j];
    setBusy(true); setErr("");
    await supabase.from("cases").update({ sort_order: b.sort_order ?? b.id }).eq("id", a.id);
    await supabase.from("cases").update({ sort_order: a.sort_order ?? a.id }).eq("id", b.id);
    setBusy(false); load();
  }
  async function togglePub(c) {
    setBusy(true); setErr("");
    const { error } = await supabase.from("cases").update({ published: !c.published }).eq("id", c.id);
    setBusy(false);
    if (error) { setErr(error.message); return; }
    load();
  }

  async function doRemove() {
    if (!confirmDel) return;
    const { id } = confirmDel;
    setBusy(true); setErr("");
    const { data: row } = await supabase.from("cases").select("*").eq("id", id).maybeSingle();
    const actor = { id: user?.id, name: user?.email ? user.email.split("@")[0] : null };
    const { error } = await trashCase(row || { id }, actor);
    setBusy(false); setConfirmDel(null);
    if (error) { setErr(error.message); return; }
    load();
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 28, color: "var(--opd-purple)" }}>Cases</h1>
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "#6d6577", fontSize: 14 }}>Manage all investigation cases.</p>
        </div>
        <Link href="/admin/cases/new" className="opd-btn btn-play" style={{ width: "auto", marginLeft: "auto", padding: "12px 24px", fontSize: 17 }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          New Case
        </Link>
      </div>

      {err && <div style={{ background: "#fdeef2", border: "1px solid #f6c9d6", color: "#b91c4b", borderRadius: 12, padding: "10px 14px", marginBottom: 14, fontSize: 14 }}>⚠ {err}</div>}

      {/* tutorial / teaching case (id 0) — configurable like any case */}
      <Link href="/admin/cases/0" className="opd-card opd-press" style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 18px", marginBottom: 18, textDecoration: "none", background: "linear-gradient(180deg,#fff,#f3f9ff)", border: "2px dashed var(--opd-purple-l)" }}>
        <span style={{ width: 46, height: 46, flex: "none", borderRadius: 12, background: "linear-gradient(180deg,var(--opd-amber),var(--opd-amber-d))", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 5px 12px rgba(245,144,20,.35)" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M7 9v5c0 1.5 2.2 3 5 3s5-1.5 5-3V9" /></svg>
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 17, color: "var(--opd-ink)" }}>Tutorial / Teaching case <span style={{ fontSize: 13, color: "#8a98a8" }}>(Case 0)</span></div>
          <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#8a98a8" }}>Configure the teaching case — images, quizzes & the crossword players learn on.</div>
        </div>
        <span className="opd-btn btn-2" style={{ width: "auto", padding: "9px 18px", fontSize: 15 }}>Edit tutorial</span>
      </Link>

      {cases === null ? (
        <div style={{ color: "#9a8aa6", padding: 20 }}>Loading…</div>
      ) : cases.length === 0 ? (
        <div className="opd-card" style={{ padding: 28, textAlign: "center", color: "#6d6577" }}>No cases yet. Click “New Case” to add one.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {cases.map((c, i) => (
            <div key={c.id} className="opd-card" style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px", opacity: c.published === false ? 0.62 : 1 }}>
              {/* reorder */}
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <button onClick={() => move(i, -1)} disabled={busy || i === 0} title="Move up" style={{ width: 26, height: 22, borderRadius: 6, border: "1px solid var(--opd-line)", background: "#fff", color: "var(--opd-purple)", cursor: i === 0 ? "default" : "pointer", opacity: i === 0 ? 0.4 : 1, lineHeight: 1 }}>▲</button>
                <button onClick={() => move(i, 1)} disabled={busy || i === cases.length - 1} title="Move down" style={{ width: 26, height: 22, borderRadius: 6, border: "1px solid var(--opd-line)", background: "#fff", color: "var(--opd-purple)", cursor: i === cases.length - 1 ? "default" : "pointer", opacity: i === cases.length - 1 ? 0.4 : 1, lineHeight: 1 }}>▼</button>
              </div>
              <span style={{ width: 46, height: 46, flex: "none", borderRadius: 12, background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, boxShadow: "0 5px 12px rgba(31,95,168,.3)" }}>{c.id}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 17, color: "var(--opd-ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name || `Case ${c.id}`}</div>
                <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#8a98a8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {c.patient_name || "—"} · Dx: {c.correct_diagnosis || "—"}
                </div>
              </div>
              <button onClick={() => togglePub(c)} disabled={busy} title="Toggle visibility in game" style={{ flex: "none", fontSize: 12, padding: "5px 12px", borderRadius: 20, cursor: "pointer", border: "1px solid " + (c.published === false ? "#f6c9d6" : "#bfe8cf"), background: c.published === false ? "#fdeef2" : "#eafaf0", color: c.published === false ? "#b91c4b" : "#15803d" }}>
                {c.published === false ? "Hidden" : "Published"}
              </button>
              <Link href={`/admin/cases/${c.id}`} className="opd-btn btn-2" style={{ width: "auto", padding: "9px 18px", fontSize: 15 }}>Edit</Link>
              <button onClick={() => setConfirmDel({ id: c.id, name: c.name })} disabled={busy} title="Delete" style={{ width: 40, height: 40, borderRadius: 11, border: "2px solid #f6c9d6", background: "#fff", color: "#e0356b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" /></svg>
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!confirmDel} onClose={() => !busy && setConfirmDel(null)} size="sm" title="Move case to Trash?"
        icon={<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#e0356b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>}
        footer={<>
          <button style={modalBtn.ghost} onClick={() => setConfirmDel(null)} disabled={busy}>Cancel</button>
          <button style={{ ...modalBtn.primary, background: "#e0356b", boxShadow: "0 6px 16px rgba(224,53,107,.35)" }} onClick={doRemove} disabled={busy}>{busy ? "Moving…" : "Move to Trash"}</button>
        </>}>
        Move <b style={{ color: "var(--opd-ink)" }}>#{confirmDel?.id} {confirmDel?.name || ""}</b> to Trash? You can restore it anytime from the <b>Trash</b> tab. (Uploaded images are kept.)
      </Modal>
    </div>
  );
}
