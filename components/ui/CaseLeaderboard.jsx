"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import Avatar from "@/components/ui/Avatar";

const MEDAL = {
  1: { bg: "linear-gradient(135deg,#f8d06a,#eea21f)", ring: "#e08a00" },
  2: { bg: "linear-gradient(135deg,#d3dbe3,#a3aebb)", ring: "#8a96a4" },
  3: { bg: "linear-gradient(135deg,#e7a874,#c47a3e)", ring: "#a85f25" },
};

// Per-case ranking list (used inside the report popup).
export default function CaseLeaderboard({ caseId, meId, meEmailPrefix }) {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [{ data: prog }, { data: profs }] = await Promise.all([
        supabase.from("student_progress").select("user_id, score").eq("case_id", caseId),
        supabase.from("profiles").select("id, display_name, role"),
      ]);
      const avatarMap = {};
      try { const { data: avs } = await supabase.from("profiles").select("id, avatar"); (avs || []).forEach((p) => { if (p.avatar) avatarMap[p.id] = p.avatar; }); } catch {}
      const nameMap = {};
      const blocked = new Set();
      (profs || []).forEach((p) => {
        nameMap[p.id] = p.display_name && p.display_name !== "-" ? p.display_name : null;
        if (["admin", "editor"].includes((p.role || "").toLowerCase())) blocked.add(p.id);
      });
      const best = {};
      (prog || []).forEach((r) => { if (!blocked.has(r.user_id)) best[r.user_id] = Math.max(best[r.user_id] || 0, Number(r.score) || 0); });
      const list = Object.entries(best).map(([uid, score]) => ({
        uid, score,
        name: nameMap[uid] || (uid === meId && meEmailPrefix ? meEmailPrefix : "Player " + uid.slice(0, 4)),
        avatar: avatarMap[uid] || null,
      }));
      list.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
      if (alive) setRows(list);
    })();
    return () => { alive = false; };
  }, [caseId, meId, meEmailPrefix]);

  if (rows === null) return <div style={{ padding: 24, textAlign: "center", color: "var(--opd-muted)" }}>Loading…</div>;
  if (rows.length === 0) return <div style={{ padding: 24, textAlign: "center", color: "var(--opd-muted)" }}>No scores for this case yet.</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 9, maxHeight: "58vh", overflowY: "auto", padding: "2px" }}>
      {rows.map((r, i) => {
        const rank = i + 1;
        const medal = MEDAL[rank];
        const me = r.uid === meId;
        return (
          <div key={r.uid} style={{ display: "flex", alignItems: "center", gap: 11, padding: "10px 14px", borderRadius: "var(--opd-radius)", background: medal ? medal.bg : "#fff", border: me ? "2px solid var(--opd-purple)" : medal ? "none" : "2px solid var(--opd-line)", boxShadow: medal ? `0 6px 16px ${medal.ring}55` : "0 3px 9px rgba(31,95,168,.08)" }}>
            <span style={{ width: 30, textAlign: "center", fontSize: 16, color: medal ? "var(--opd-outline)" : "var(--opd-accent-text)" }}>{rank}</span>
            <Avatar src={r.avatar} size={34} ring={false} />
            <div style={{ flex: 1, minWidth: 0, fontSize: 15, color: medal ? "var(--opd-outline)" : "var(--opd-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {r.name} {me && <span style={{ fontSize: 14, opacity: 0.85 }}>(you)</span>}
            </div>
            <span style={{ fontSize: 18, color: medal ? "var(--opd-outline)" : "var(--opd-accent-text)" }}>{r.score.toLocaleString()}</span>
          </div>
        );
      })}
    </div>
  );
}
