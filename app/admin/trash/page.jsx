"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import { restoreTrash, purgeTrash } from "@/lib/trash";
import Modal, { modalBtn } from "@/components/ui/Modal";

const fmtWhen = (s) => { try { return new Date(s).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch { return "—"; } };

export default function AdminTrash() {
  const { user } = useAuth();
  const actor = { id: user?.id, name: user?.email ? user.email.split("@")[0] : null };
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [purge, setPurge] = useState(null); // entry pending permanent delete

  async function load() {
    const { data, error } = await supabase.from("trash").select("*").order("deleted_at", { ascending: false });
    if (error) setMsg("✗ " + error.message);
    setItems(data || []);
  }
  useEffect(() => { load(); }, []);

  async function doRestore(entry) {
    setBusy(entry.id); setMsg("");
    const { error } = await restoreTrash(entry, actor);
    setBusy("");
    if (error) { setMsg("✗ " + error.message); return; }
    setMsg("✓ Restored."); load();
  }
  async function doPurge() {
    if (!purge) return;
    setBusy(purge.id); setMsg("");
    const { error } = await purgeTrash(purge, actor);
    setBusy(""); setPurge(null);
    if (error) { setMsg("✗ " + error.message); return; }
    setMsg("✓ Permanently deleted."); load();
  }

  const count = (e) => (e.kind === "progress" && Array.isArray(e.payload) ? `${e.payload.length} record(s)` : e.kind === "case" ? "case" : "");

  if (items === null) return <div style={{ color: "#9a8aa6", padding: 20 }}>Loading…</div>;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ fontSize: 28, color: "var(--opd-purple)" }}>Trash</h1>
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "#6d6577", fontSize: 14 }}>Deleted cases &amp; progress — restore them, or remove permanently.</p>
        </div>
        <button onClick={load} className="opd-btn btn-2" style={{ width: "auto", marginLeft: "auto", padding: "9px 16px", fontSize: 14 }}>↻ Refresh</button>
      </div>

      {msg && <div style={{ background: msg[0] === "✓" ? "#eafaf0" : "#fdeef2", border: `1px solid ${msg[0] === "✓" ? "#bfe8cf" : "#f6c9d6"}`, color: msg[0] === "✓" ? "#15803d" : "#b91c4b", borderRadius: 12, padding: "10px 14px", marginBottom: 14, fontSize: 14 }}>{msg}</div>}

      {items.length === 0 ? (
        <div className="opd-card" style={{ padding: 28, textAlign: "center", color: "#6d6577" }}>Trash is empty.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {items.map((e) => (
            <div key={e.id} className="opd-card" style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px" }}>
              <span style={{ width: 42, height: 42, flex: "none", borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", background: e.kind === "case" ? "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))" : "linear-gradient(180deg,#9aa7b4,#6d7c8a)" }}>
                {e.kind === "case"
                  ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
                  : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>}
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 16, color: "var(--opd-ink)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.label || e.kind}</div>
                <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 12.5, color: "#8a98a8" }}>
                  <span style={{ textTransform: "uppercase", letterSpacing: 0.5, color: "var(--opd-purple)" }}>{e.kind}</span> · {count(e)} · deleted {fmtWhen(e.deleted_at)}
                </div>
              </div>
              <button onClick={() => doRestore(e)} disabled={busy === e.id} className="opd-btn btn-2" style={{ width: "auto", padding: "9px 16px", fontSize: 14, display: "inline-flex", alignItems: "center", gap: 7 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
                {busy === e.id ? "…" : "Restore"}
              </button>
              <button onClick={() => setPurge(e)} disabled={busy === e.id} title="Delete permanently" style={{ width: 40, height: 40, flex: "none", borderRadius: 11, border: "2px solid #f6c9d6", background: "#fff", color: "#e0356b", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" /></svg>
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!purge} onClose={() => !busy && setPurge(null)} size="sm" title="Delete permanently?"
        icon={<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#e0356b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg>}
        footer={<>
          <button style={modalBtn.ghost} onClick={() => setPurge(null)} disabled={!!busy}>Cancel</button>
          <button style={{ ...modalBtn.primary, background: "#e0356b", boxShadow: "0 6px 16px rgba(224,53,107,.35)" }} onClick={doPurge} disabled={!!busy}>{busy ? "Deleting…" : "Delete forever"}</button>
        </>}>
        Permanently remove <b style={{ color: "var(--opd-ink)" }}>{purge?.label || purge?.kind}</b> from Trash? This <b>cannot</b> be undone.
      </Modal>
    </div>
  );
}
