"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import { trashProgress } from "@/lib/trash";
import Modal, { modalBtn } from "@/components/ui/Modal";

const fmtTime = (s) => (s == null ? "—" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);
const fmtDate = (s) => { if (!s) return "—"; try { return new Date(s).toLocaleDateString(undefined, { month: "short", day: "numeric" }); } catch { return "—"; } };

const card = { background: "#fff", border: "2px solid var(--opd-line)", borderRadius: 14, padding: "12px 16px" };
const th = { fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, letterSpacing: 0.4, color: "#8a98a8", textTransform: "uppercase", textAlign: "right", padding: "0 10px" };
const td = { fontSize: 14, color: "var(--opd-ink)", textAlign: "right", padding: "0 10px", fontVariantNumeric: "tabular-nums" };

export default function AdminStats() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);   // student_progress
  const [profiles, setProfiles] = useState({});
  const [cases, setCases] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [view, setView] = useState("stage"); // stage | student
  const [confirm, setConfirm] = useState(null); // { title, body, run }
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    const [{ data: pr }, { data: pf }, { data: cs }] = await Promise.all([
      supabase.from("student_progress").select("user_id, case_id, score, attempt, time, suspicious, updated_at"),
      supabase.from("profiles").select("id, display_name, role"),
      supabase.from("cases").select("id, name").order("id", { ascending: true }),
    ]);
    const pmap = {};
    (pf || []).forEach((p) => { pmap[p.id] = { name: p.display_name && p.display_name !== "-" ? p.display_name : "Player " + String(p.id).slice(0, 4), role: (p.role || "user").toLowerCase() }; });
    setProfiles(pmap); setCases(cs || []); setRows(pr || []);
  }
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle().then(({ data }) => setIsAdmin((data?.role || "").toLowerCase() === "admin"));
  }, [user]);

  // ---- per-stage stats ----
  const stageStats = useMemo(() => (cases || []).map((c) => {
    const rs = (rows || []).filter((r) => Number(r.case_id) === Number(c.id));
    const bestByU = {}, timeByU = {};
    let attempts = 0;
    rs.forEach((r) => {
      attempts += Number(r.attempt) || 0;
      const u = r.user_id, s = Number(r.score) || 0;
      if (bestByU[u] == null || s > bestByU[u]) bestByU[u] = s;
      if (r.time != null) timeByU[u] = r.time;
    });
    const scores = Object.values(bestByU);
    const players = scores.length;
    const times = Object.values(timeByU);
    return {
      id: c.id, name: c.name || `Case ${c.id}`, tutorial: Number(c.id) === 0,
      players, records: rs.length, attempts,
      avg: players ? Math.round(scores.reduce((a, b) => a + b, 0) / players) : 0,
      top: players ? Math.max(...scores) : 0,
      avgTime: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
      suspicious: rs.filter((r) => r.suspicious).length,
    };
  }), [rows, cases]);

  // ---- per-student stats ----
  const studentStats = useMemo(() => {
    const uids = [...new Set((rows || []).map((r) => r.user_id))];
    return uids.map((u) => {
      const rs = (rows || []).filter((r) => r.user_id === u);
      const bestByCase = {};
      rs.forEach((r) => { const c = Number(r.case_id), s = Number(r.score) || 0; if (bestByCase[c] == null || s > bestByCase[c]) bestByCase[c] = s; });
      const realCases = Object.keys(bestByCase).filter((c) => Number(c) > 0);
      const totalPts = realCases.reduce((a, c) => a + bestByCase[c], 0);
      const prof = profiles[u] || {};
      return {
        uid: u, name: prof.name || "Player " + String(u).slice(0, 4), role: prof.role || "user",
        totalPts, played: realCases.length,
        avg: realCases.length ? Math.round(totalPts / realCases.length) : 0,
        tutorial: bestByCase[0] != null,
        suspicious: rs.filter((r) => r.suspicious).length,
        last: rs.reduce((m, r) => (r.updated_at && r.updated_at > m ? r.updated_at : m), ""),
      };
    }).sort((a, b) => b.totalPts - a.totalPts || a.name.localeCompare(b.name));
  }, [rows, profiles]);

  // ---- summary ----
  const summary = useMemo(() => {
    const players = new Set((rows || []).map((r) => r.user_id)).size;
    const records = (rows || []).length;
    const suspicious = (rows || []).filter((r) => r.suspicious).length;
    const allBest = [];
    stageStats.forEach((s) => { if (!s.tutorial && s.players) allBest.push(s.avg); });
    const avg = allBest.length ? Math.round(allBest.reduce((a, b) => a + b, 0) / allBest.length) : 0;
    return { players, records, suspicious, avg };
  }, [rows, stageStats]);

  async function del(subset, label) {
    setBusy(true); setMsg("");
    const actor = { id: user?.id, name: user?.email ? user.email.split("@")[0] : null };
    const { error } = await trashProgress(subset, label, actor);
    setBusy(false); setConfirm(null);
    if (error) { setMsg("✗ " + error.message); return; }
    setMsg("✓ Moved to Trash — restore it from the Trash tab if needed."); load();
  }

  if (rows === null) return <div style={{ color: "#9a8aa6", padding: 20 }}>Loading…</div>;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: 28, color: "var(--opd-purple)" }}>Statistics</h1>
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "#6d6577", fontSize: 14 }}>Play data from <b>student_progress</b> — by stage and by student.</p>
        </div>
        <button onClick={load} className="opd-btn btn-2" style={{ width: "auto", marginLeft: "auto", padding: "9px 16px", fontSize: 14 }}>↻ Refresh</button>
        {isAdmin && rows.length > 0 && (
          <button onClick={() => setConfirm({ title: "Move ALL progress to Trash?", body: <>Move <b>every</b> player record ({rows.length} rows) across all stages to Trash — handy for clearing test data. You can restore it from the Trash tab.</>, run: () => del(rows, `All progress (${rows.length} records)`) })}
            style={{ width: "auto", padding: "9px 16px", fontSize: 14, borderRadius: 12, border: "2px solid #f6c9d6", background: "#fff", color: "#e0356b", cursor: "pointer" }}>
            Reset all progress
          </button>
        )}
      </div>

      {msg && <div style={{ background: msg[0] === "✓" ? "#eafaf0" : "#fdeef2", border: `1px solid ${msg[0] === "✓" ? "#bfe8cf" : "#f6c9d6"}`, color: msg[0] === "✓" ? "#15803d" : "#b91c4b", borderRadius: 12, padding: "10px 14px", marginBottom: 14, fontSize: 14 }}>{msg}</div>}

      {/* summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12, marginBottom: 18 }}>
        {[["Players", summary.players, "var(--opd-purple)"], ["Records", summary.records, "var(--opd-purple)"], ["Avg score", summary.avg, "var(--opd-amber-d)"], ["Suspicious", summary.suspicious, "#e0356b"]].map(([k, v, col]) => (
          <div key={k} style={card}>
            <div style={{ fontSize: 28, color: col, fontVariantNumeric: "tabular-nums" }}>{v}</div>
            <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, letterSpacing: 1, color: "#9fb3c7", textTransform: "uppercase" }}>{k}</div>
          </div>
        ))}
      </div>

      {/* view toggle */}
      <div style={{ display: "inline-flex", gap: 6, marginBottom: 14, background: "#eef6fb", padding: 4, borderRadius: 12 }}>
        {[["stage", "By stage"], ["student", "By student"]].map(([v, label]) => (
          <button key={v} onClick={() => setView(v)} style={{ padding: "8px 18px", borderRadius: 9, border: "none", cursor: "pointer", fontSize: 14, fontFamily: "inherit", background: view === v ? "var(--opd-purple)" : "transparent", color: view === v ? "#fff" : "var(--opd-ink)" }}>{label}</button>
        ))}
      </div>

      {/* ---- BY STAGE ---- */}
      {view === "stage" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", padding: "0 6px 4px" }}>
            <span style={{ flex: 1, ...th, textAlign: "left" }}>Stage</span>
            <span style={{ width: 70, ...th }}>Players</span>
            <span style={{ width: 70, ...th }}>Attempts</span>
            <span style={{ width: 60, ...th }}>Avg</span>
            <span style={{ width: 50, ...th }}>Top</span>
            <span style={{ width: 64, ...th }}>Time</span>
            <span style={{ width: 64, ...th }}>Susp.</span>
            <span style={{ width: 44 }} />
          </div>
          {stageStats.map((s) => (
            <div key={s.id} style={{ ...card, display: "flex", alignItems: "center", padding: "12px 12px" }}>
              <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ width: 34, height: 34, flex: "none", borderRadius: 9, background: s.tutorial ? "linear-gradient(180deg,var(--opd-amber),var(--opd-amber-d))" : "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15 }}>{s.id}</span>
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 15 }}>{s.name}{s.tutorial && <span style={{ fontSize: 11, color: "#8a98a8" }}> · tutorial</span>}</span>
              </span>
              <span style={{ width: 70, ...td }}>{s.players}</span>
              <span style={{ width: 70, ...td }}>{s.attempts}</span>
              <span style={{ width: 60, ...td, color: "var(--opd-purple)" }}>{s.avg}</span>
              <span style={{ width: 50, ...td }}>{s.top}</span>
              <span style={{ width: 64, ...td }}>{fmtTime(s.avgTime)}</span>
              <span style={{ width: 64, ...td, color: s.suspicious ? "#e0356b" : "#c3d2df" }}>{s.suspicious}</span>
              <span style={{ width: 44, textAlign: "right" }}>
                {isAdmin && s.records > 0 && (
                  <button title="Clear this stage's history" onClick={() => setConfirm({ title: "Move stage history to Trash?", body: <>Move all <b>{s.records}</b> record(s) for <b>{s.name}</b> to Trash? Restorable from the Trash tab.</>, run: () => del(rows.filter((r) => Number(r.case_id) === Number(s.id)), `${s.name} progress (${s.records} records)`) })}
                    style={{ width: 32, height: 32, borderRadius: 9, border: "2px solid #f6c9d6", background: "#fff", color: "#e0356b", cursor: "pointer" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "middle" }}><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* ---- BY STUDENT ---- */}
      {view === "student" && (
        studentStats.length === 0 ? (
          <div className="opd-card" style={{ padding: 24, textAlign: "center", color: "#6d6577" }}>No player records yet.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", padding: "0 6px 4px" }}>
              <span style={{ flex: 1, ...th, textAlign: "left" }}>Student</span>
              <span style={{ width: 80, ...th }}>Points</span>
              <span style={{ width: 70, ...th }}>Played</span>
              <span style={{ width: 56, ...th }}>Avg</span>
              <span style={{ width: 64, ...th }}>Susp.</span>
              <span style={{ width: 64, ...th }}>Last</span>
              <span style={{ width: 44 }} />
            </div>
            {studentStats.map((s) => (
              <div key={s.uid} style={{ ...card, display: "flex", alignItems: "center", padding: "12px 12px" }}>
                <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 15 }}>{s.name}</span>
                  {s.role !== "user" && <span style={{ flex: "none", fontSize: 10, letterSpacing: 0.5, textTransform: "uppercase", color: "#fff", background: "#8a98a8", padding: "1px 7px", borderRadius: 20 }}>{s.role}</span>}
                  {s.tutorial && <span style={{ flex: "none", fontSize: 10, color: "var(--opd-amber-d)" }}>✓ tut</span>}
                </span>
                <span style={{ width: 80, ...td, color: "var(--opd-amber-d)" }}>{s.totalPts.toLocaleString()}</span>
                <span style={{ width: 70, ...td }}>{s.played}</span>
                <span style={{ width: 56, ...td, color: "var(--opd-purple)" }}>{s.avg}</span>
                <span style={{ width: 64, ...td, color: s.suspicious ? "#e0356b" : "#c3d2df" }}>{s.suspicious}</span>
                <span style={{ width: 64, ...td, fontSize: 12, color: "#8a98a8" }}>{fmtDate(s.last)}</span>
                <span style={{ width: 44, textAlign: "right" }}>
                  {isAdmin && (
                    <button title="Clear this student's history" onClick={() => setConfirm({ title: "Move student history to Trash?", body: <>Move all progress for <b>{s.name}</b> to Trash? Restorable from the Trash tab.</>, run: () => del(rows.filter((r) => r.user_id === s.uid), `${s.name}'s progress`) })}
                      style={{ width: 32, height: 32, borderRadius: 9, border: "2px solid #f6c9d6", background: "#fff", color: "#e0356b", cursor: "pointer" }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "middle" }}><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
                    </button>
                  )}
                </span>
              </div>
            ))}
          </div>
        )
      )}

      {!isAdmin && <div style={{ marginTop: 14, fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#9a8aa6" }}>Only admins can delete history.</div>}

      {/* confirm — always shown before any delete */}
      <Modal open={!!confirm} onClose={() => !busy && setConfirm(null)} size="sm" title={confirm?.title || "Delete?"}
        icon={<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#e0356b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg>}
        footer={<>
          <button style={modalBtn.ghost} onClick={() => setConfirm(null)} disabled={busy}>Cancel</button>
          <button style={{ ...modalBtn.primary, background: "#e0356b", boxShadow: "0 6px 16px rgba(224,53,107,.35)" }} onClick={() => confirm?.run()} disabled={busy}>{busy ? "Moving…" : "Move to Trash"}</button>
        </>}>
        <span style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{confirm?.body}</span>
      </Modal>
    </div>
  );
}
