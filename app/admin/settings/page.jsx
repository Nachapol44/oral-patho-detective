"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import { logAudit } from "@/lib/audit";

const lbl = { fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, letterSpacing: 0.4, color: "var(--opd-purple)", marginBottom: 6, display: "block", textTransform: "uppercase" };
const field = { fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 15, padding: "10px 12px", borderRadius: 10, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", width: "100%", outline: "none" };

const FIELDS = [
  ["dx_with_tx", "Diagnosis pts (with treatment quiz)", 50],
  ["dx_no_tx", "Diagnosis pts (no treatment quiz)", 70],
  ["tx_max", "Treatment quiz max pts", 30],
  ["time_with_tx", "Time bonus cap (with treatment)", 20],
  ["time_no_tx", "Time bonus cap (no treatment)", 30],
  ["star1", "★ 1 star ≥ score", 40],
  ["star2", "★★ 2 stars ≥ score", 60],
  ["star3", "★★★ 3 stars ≥ score", 80],
];

const fmtWhen = (s) => { try { return new Date(s).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch { return "—"; } };

export default function AdminSettings() {
  const { user } = useAuth();
  const [form, setForm] = useState(null);
  const [audit, setAudit] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    const [{ data: cfg }, { data: log }] = await Promise.all([
      supabase.from("game_config").select("*").eq("id", 1).maybeSingle(),
      supabase.from("admin_audit").select("*").order("at", { ascending: false }).limit(40),
    ]);
    const base = {}; FIELDS.forEach(([k, , def]) => { base[k] = (cfg && cfg[k] != null) ? cfg[k] : def; });
    setForm(base);
    setAudit(log || []);
  }
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    setSaving(true); setMsg("");
    const row = { id: 1, updated_at: new Date().toISOString() };
    FIELDS.forEach(([k]) => { row[k] = Number(form[k]) || 0; });
    const { error } = await supabase.from("game_config").upsert(row, { onConflict: "id" });
    setSaving(false);
    if (error) { setMsg("✗ " + error.message); return; }
    logAudit("config.save", "Scoring config", null, { id: user?.id, name: user?.email ? user.email.split("@")[0] : null });
    setMsg("✓ Saved — new cases will use these weights."); load();
  }

  if (!form) return <div style={{ color: "#9a8aa6", padding: 20 }}>Loading…</div>;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: 28, color: "var(--opd-purple)" }}>Settings</h1>
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "#6d6577", fontSize: 14 }}>Scoring weights &amp; the admin action log.</p>
        </div>
        <button onClick={save} disabled={saving} className="opd-btn btn-play" style={{ width: "auto", marginLeft: "auto", padding: "11px 26px", fontSize: 16 }}>{saving ? "Saving…" : "Save"}</button>
      </div>

      {msg && <div style={{ background: msg[0] === "✓" ? "#eafaf0" : "#fdeef2", border: `1px solid ${msg[0] === "✓" ? "#bfe8cf" : "#f6c9d6"}`, color: msg[0] === "✓" ? "#15803d" : "#b91c4b", borderRadius: 12, padding: "10px 14px", marginBottom: 16, fontSize: 14 }}>{msg}</div>}

      <div className="opd-card" style={{ padding: 18, marginBottom: 18 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 4 }}>Scoring</div>
        <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#8a98a8", marginBottom: 14 }}>Final score = Diagnosis + Treatment + Time bonus (capped at 100). Quiz / crossword coins are display-only and don't affect the saved score.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 14 }}>
          {FIELDS.map(([k, label]) => (
            <div key={k}>
              <label style={lbl}>{label}</label>
              <input style={field} value={form[k]} onChange={set(k)} inputMode="numeric" />
            </div>
          ))}
        </div>
      </div>

      <div className="opd-card" style={{ padding: 18 }}>
        <div style={{ fontSize: 16, color: "var(--opd-ink)", marginBottom: 12 }}>Recent admin activity</div>
        {audit.length === 0 ? (
          <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#9a8aa6" }}>No activity logged yet.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {audit.map((a) => (
              <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 10, background: "#f8fbff", border: "1px solid var(--opd-line)", fontSize: 13 }}>
                <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, color: "#fff", background: a.action.includes("trash") || a.action.includes("purge") ? "#e0356b" : a.action.includes("restore") ? "#16a37b" : "var(--opd-purple)", padding: "2px 9px", borderRadius: 20, flex: "none" }}>{a.action}</span>
                <span style={{ flex: 1, minWidth: 0, color: "var(--opd-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{a.target || "—"}</span>
                <span style={{ fontSize: 12, color: "#8a98a8", flex: "none" }}>{a.actor_name || "—"}</span>
                <span style={{ fontSize: 12, color: "#9fb3c7", flex: "none" }}>{fmtWhen(a.at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
