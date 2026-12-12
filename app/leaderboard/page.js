"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import LoadingScreen from "@/components/ui/LoadingScreen";
import Avatar from "@/components/ui/Avatar";
import MyRankBar from "@/components/ui/MyRankBar";

const PAGE = 10;

// vivid medal blocks for top 3
const MEDAL = {
  1: { bg: "linear-gradient(135deg,#f6c64b,#e08a00)", ring: "#e08a00", label: "GOLD" },
  2: { bg: "linear-gradient(135deg,#c2ccd6,#8a96a4)", ring: "#8a96a4", label: "SILVER" },
  3: { bg: "linear-gradient(135deg,#d68f54,#a85f25)", ring: "#a85f25", label: "BRONZE" },
};
const GOLD_TEXT = "#fff6d8";
const fmtT = (s) => (s == null ? "—" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);

function LeaderboardInner() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const caseId = params.get("case");
  const [rows, setRows] = useState(null);
  const [me, setMe] = useState(null); // my pinned row under the list
  const [caseName, setCaseName] = useState("");
  const [visible, setVisible] = useState(PAGE);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  const load = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    if (caseId) {
      supabase.from("cases").select("name").eq("id", caseId).maybeSingle().then(({ data }) => setCaseName(data?.name || `Case ${caseId}`));
    }
    const progQ = caseId
      ? supabase.from("student_progress").select("user_id, score, time").eq("case_id", caseId)
      : supabase.from("student_progress").select("user_id, score, time").gt("case_id", 0); // exclude tutorial
    const [{ data: prog }, { data: profs }] = await Promise.all([
      progQ,
      supabase.from("profiles").select("id, display_name, role"),
    ]);

    // only students (role "User") count on the board — exclude admins / editors
    const blocked = new Set();
    (profs || []).forEach((p) => { if (["admin", "editor"].includes((p.role || "").toLowerCase())) blocked.add(p.id); });

    // avatars fetched separately so a missing column never breaks the board
    const avatarMap = {};
    try {
      const { data: avs } = await supabase.from("profiles").select("id, avatar");
      (avs || []).forEach((p) => { if (p.avatar) avatarMap[p.id] = p.avatar; });
    } catch {}

    const nameMap = {};
    (profs || []).forEach((p) => {
      nameMap[p.id] = p.display_name && p.display_name !== "-" ? p.display_name : null;
    });
    const agg = {};
    (prog || []).forEach((r) => {
      const a = agg[r.user_id] || { total: 0, count: 0, time: 0, bestScore: -1, bestTime: null };
      const sc = Number(r.score) || 0;
      a.total += sc;
      a.count += 1;
      a.time += Number(r.time) || 0;                       // total time across cases (global view)
      if (sc > a.bestScore) { a.bestScore = sc; a.bestTime = r.time != null ? Number(r.time) : null; } // time of best run (per-case view)
      agg[r.user_id] = a;
    });

    const emailPrefix = user.email ? user.email.split("@")[0] : null;
    const ids = [...new Set([...Object.keys(nameMap), ...Object.keys(agg)])].filter((uid) => !blocked.has(uid));
    const list = ids.map((uid) => ({
      uid,
      total: agg[uid]?.total || 0,
      avg: agg[uid]?.count ? Math.round(agg[uid].total / agg[uid].count) : 0,
      time: caseId ? (agg[uid]?.bestTime ?? null) : (agg[uid]?.time || null),
      name: nameMap[uid] || (uid === user.id && emailPrefix ? emailPrefix : "Player " + uid.slice(0, 4)),
      avatar: avatarMap[uid] || null,
    }));
    list.sort((x, y) => y.total - x.total || x.name.localeCompare(y.name));
    // pinned "your rank": my place on the board, or (staff / not listed) where my score would land
    const a = agg[user.id];
    const idx = list.findIndex((r) => r.uid === user.id);
    const myTotal = a?.total || 0;
    setMe({
      rank: !a ? null : idx >= 0 ? idx + 1 : list.filter((r) => r.total > myTotal).length + 1,
      total: myTotal,
      avg: a?.count ? Math.round(a.total / a.count) : 0,
      time: caseId ? (a?.bestTime ?? null) : (a?.time || null),
      name: nameMap[user.id] || emailPrefix || "You",
      avatar: avatarMap[user.id] || null,
      staff: blocked.has(user.id),
    });
    setRows(list);
    setRefreshing(false);
  }, [user, caseId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !user || rows === null) return <LoadingScreen />;

  const shown = rows.slice(0, visible);

  return (
    <main className="opd" style={{ minHeight: "100vh", position: "relative" }}>
      <div className="teeth-bg" />

      {/* top bar: Back (left) */}
      <div style={{ padding: "22px 28px" }}>
        <button onClick={() => router.back()} title="Back" className="opd-card" style={{ width: 48, height: 48, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "var(--opd-purple)", cursor: "pointer", background: "#fff" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
      </div>

      <h1 style={{ textAlign: "center", fontSize: 40, color: "var(--opd-purple)", margin: "6px 0 4px", textShadow: "0 3px 0 #e6d2f2" }}>LEADERBOARD</h1>
      {caseId && <div style={{ textAlign: "center", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 16, color: "#6d6577", marginBottom: 22 }}>{caseName}</div>}
      {!caseId && <div style={{ height: 22 }} />}

      <div style={{ maxWidth: 620, margin: "0 auto", padding: "0 20px" }}>
        {/* header bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "12px 18px", marginBottom: 12, borderRadius: 14, background: "#fff", border: "2px solid var(--opd-line)", color: "var(--opd-purple)", fontSize: 14, letterSpacing: 1.2 }}>
          <span style={{ width: 48 }}>RANK</span>
          <span style={{ flex: 1 }}>PLAYER</span>
          <span style={{ width: 78, textAlign: "right" }}>{caseId ? "SCORE" : "TOTAL"}</span>
          {!caseId && <span style={{ width: 56, textAlign: "right" }}>AVG</span>}
          <span style={{ width: 64, textAlign: "right" }}>TIME</span>
        </div>

        {rows.length === 0 ? (
          <div className="opd-card" style={{ padding: 30, textAlign: "center", color: "#9a8aa6", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
            No players yet.
          </div>
        ) : (
          // scrollable list area
          <div style={{ maxHeight: "calc(100vh - 360px)", overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, paddingBottom: 6 }}>
            {shown.map((r, i) => {
              const rank = i + 1;
              const medal = MEDAL[rank];
              const isMe = r.uid === user.id;
              const txt = medal ? GOLD_TEXT : "var(--opd-ink)";
              return (
                <div
                  key={r.uid}
                  style={{
                    display: "flex", alignItems: "center", gap: 6, padding: "14px 18px", borderRadius: 18,
                    background: medal ? medal.bg : "#fff",
                    border: isMe ? "2px solid var(--opd-purple)" : medal ? "none" : "2px solid var(--opd-line)",
                    boxShadow: medal ? `0 8px 22px ${medal.ring}66` : "0 4px 12px rgba(113,1,147,.08)",
                  }}
                >
                  <div style={{ width: 48 }}>
                    <span style={{ width: 38, height: 38, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, color: medal ? medal.ring : "var(--opd-purple)", background: "#fff", border: medal ? "none" : "2px solid var(--opd-line)" }}>{rank}</span>
                  </div>
                  <Avatar src={r.avatar} size={40} ring={false} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 17, color: txt, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {r.name} {isMe && <span style={{ fontSize: 13, color: medal ? GOLD_TEXT : "var(--opd-purple)" }}>(you)</span>}
                    </div>
                    {medal && <div style={{ fontSize: 11, color: GOLD_TEXT, letterSpacing: 1, opacity: 0.9 }}>{medal.label}</div>}
                  </div>
                  <span style={{ width: 78, textAlign: "right", fontSize: 20, color: medal ? GOLD_TEXT : "var(--opd-purple)" }}>{r.total.toLocaleString()}</span>
                  {!caseId && <span style={{ width: 56, textAlign: "right", fontSize: 16, color: medal ? GOLD_TEXT : "#8a7a98", opacity: medal ? 0.9 : 1 }}>{r.avg}</span>}
                  <span style={{ width: 64, textAlign: "right", fontSize: 15, fontVariantNumeric: "tabular-nums", color: medal ? GOLD_TEXT : "#8a7a98", opacity: medal ? 0.9 : 1 }}>{fmtT(r.time)}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* pinned "your rank" bar — always visible under the list */}
        {me && (
          <MyRankBar rank={me.rank} name={me.name} avatar={me.avatar} value={me.total} staff={me.staff}
            extra={[...(!caseId ? [{ width: 56, text: String(me.avg), size: 16 }] : []), { width: 64, text: fmtT(me.time) }]} />
        )}

        {/* footer: show more + a centered refresh button (kept clear of the rows) */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, margin: "18px 0 50px" }}>
          {rows.length > visible && (
            <button
              onClick={() => setVisible((v) => v + PAGE)}
              style={{ background: "#fff", border: "2px solid var(--opd-line)", color: "var(--opd-purple)", fontFamily: "inherit", fontSize: 15, padding: "11px 26px", borderRadius: 12, cursor: "pointer", boxShadow: "0 5px 14px rgba(31,95,168,.1)" }}
            >
              Show more ({rows.length - visible})
            </button>
          )}
          <button onClick={load} title="Refresh" style={{ display: "inline-flex", alignItems: "center", gap: 9, background: "#fff", border: "2px solid var(--opd-line)", color: "var(--opd-purple)", fontFamily: "inherit", fontSize: 15, padding: "11px 24px", borderRadius: 12, cursor: "pointer", boxShadow: "0 5px 14px rgba(31,95,168,.12)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: refreshing ? "opd-spin 0.8s linear infinite" : "none" }}>
              <path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" />
            </svg>
            Refresh
          </button>
        </div>
      </div>
    </main>
  );
}

export default function Leaderboard() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <LeaderboardInner />
    </Suspense>
  );
}
