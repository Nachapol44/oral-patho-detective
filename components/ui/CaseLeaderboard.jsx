"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import Avatar from "@/components/ui/Avatar";
import MyRankBar from "@/components/ui/MyRankBar";

const MEDAL = {
  1: { bg: "linear-gradient(135deg,#f6c64b,#e08a00)", ring: "#e08a00" },
  2: { bg: "linear-gradient(135deg,#c2ccd6,#8a96a4)", ring: "#8a96a4" },
  3: { bg: "linear-gradient(135deg,#d68f54,#a85f25)", ring: "#a85f25" },
};

// Per-case ranking list (used inside the report popup).
export default function CaseLeaderboard({ caseId, meId, meEmailPrefix }) {
  const [rows, setRows] = useState(null);
  const [me, setMe] = useState(null); // my pinned row: { rank|null, score, name, avatar, staff }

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
      // my own best (staff included), placed against the students on the board
      let myBest = null;
      (prog || []).forEach((r) => { if (r.user_id === meId) myBest = Math.max(myBest ?? 0, Number(r.score) || 0); });
      const mine = {
        rank: myBest == null ? null : list.filter((r) => r.score > myBest).length + 1,
        score: myBest,
        name: nameMap[meId] || meEmailPrefix || "You",
        avatar: avatarMap[meId] || null,
        staff: blocked.has(meId),
      };
      if (alive) { setRows(list); setMe(mine); }
    })();
    return () => { alive = false; };
  }, [caseId, meId, meEmailPrefix]);

  if (rows === null) return <div style={{ padding: 24, textAlign: "center", color: "#9a8aa6" }}>Loading…</div>;
  const pinned = me && <MyRankBar compact rank={me.rank} name={me.name} avatar={me.avatar} value={me.score} staff={me.staff} />;
  if (rows.length === 0) return <div><div style={{ padding: 24, textAlign: "center", color: "#6d6577" }}>No scores for this case yet.</div>{pinned}</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
    <div style={{ display: "flex", flexDirection: "column", gap: 9, maxHeight: "46vh", overflowY: "auto", padding: "2px" }}>
      {rows.map((r, i) => {
        const rank = i + 1;
        const medal = MEDAL[rank];
        const me = r.uid === meId;
        return (
          <div key={r.uid} style={{ display: "flex", alignItems: "center", gap: 11, padding: "10px 14px", borderRadius: 14, background: medal ? medal.bg : "#fff", border: me ? "2px solid var(--opd-purple)" : medal ? "none" : "2px solid var(--opd-line)", boxShadow: medal ? `0 6px 16px ${medal.ring}55` : "0 3px 9px rgba(31,95,168,.08)" }}>
            <span style={{ width: 30, textAlign: "center", fontSize: 16, color: medal ? "#fff6d8" : "var(--opd-purple)" }}>{rank}</span>
            <Avatar src={r.avatar} size={34} ring={false} />
            <div style={{ flex: 1, minWidth: 0, fontSize: 15, color: medal ? "#fff6d8" : "var(--opd-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {r.name} {me && <span style={{ fontSize: 12, opacity: 0.85 }}>(you)</span>}
            </div>
            <span style={{ fontSize: 18, color: medal ? "#fff6d8" : "var(--opd-purple)" }}>{r.score.toLocaleString()}</span>
          </div>
        );
      })}
    </div>
    {pinned}
    </div>
  );
}
