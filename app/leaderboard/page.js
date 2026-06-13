"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import LoadingScreen from "@/components/ui/LoadingScreen";

const PAGE = 10;

// vivid medal blocks for top 3
const MEDAL = {
  1: { bg: "linear-gradient(135deg,#f6c64b,#e08a00)", ring: "#e08a00", label: "GOLD" },
  2: { bg: "linear-gradient(135deg,#c2ccd6,#8a96a4)", ring: "#8a96a4", label: "SILVER" },
  3: { bg: "linear-gradient(135deg,#d68f54,#a85f25)", ring: "#a85f25", label: "BRONZE" },
};
const GOLD_TEXT = "#fff6d8";

export default function Leaderboard() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState(null);
  const [visible, setVisible] = useState(PAGE);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  const load = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    const [{ data: prog }, { data: profs }] = await Promise.all([
      supabase.from("student_progress").select("user_id, score"),
      supabase.from("profiles").select("id, display_name"),
    ]);

    const nameMap = {};
    (profs || []).forEach((p) => {
      nameMap[p.id] = p.display_name && p.display_name !== "-" ? p.display_name : null;
    });
    const agg = {};
    (prog || []).forEach((r) => {
      const a = agg[r.user_id] || { total: 0, count: 0 };
      a.total += Number(r.score) || 0;
      a.count += 1;
      agg[r.user_id] = a;
    });

    const emailPrefix = user.email ? user.email.split("@")[0] : null;
    const ids = new Set([...Object.keys(nameMap), ...Object.keys(agg)]);
    const list = [...ids].map((uid) => ({
      uid,
      total: agg[uid]?.total || 0,
      avg: agg[uid]?.count ? Math.round(agg[uid].total / agg[uid].count) : 0,
      name: nameMap[uid] || (uid === user.id && emailPrefix ? emailPrefix : "Player " + uid.slice(0, 4)),
    }));
    list.sort((x, y) => y.total - x.total || x.name.localeCompare(y.name));
    setRows(list);
    setRefreshing(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !user || rows === null) return <LoadingScreen />;

  const shown = rows.slice(0, visible);

  return (
    <main className="opd" style={{ minHeight: "100vh", position: "relative" }}>
      <div className="teeth-bg" />

      {/* top bar: Home (left) + Refresh (right) */}
      <div style={{ display: "flex", justifyContent: "space-between", padding: "22px 28px" }}>
        <Link href="/" title="Home" className="opd-card" style={{ width: 48, height: 48, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "var(--opd-purple)", textDecoration: "none" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" /></svg>
        </Link>
        <button onClick={load} title="Refresh" className="opd-card" style={{ width: 48, height: 48, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "var(--opd-purple)", cursor: "pointer", background: "#fff" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: refreshing ? "opd-spin 0.8s linear infinite" : "none" }}>
            <path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" />
          </svg>
        </button>
      </div>

      <h1 style={{ textAlign: "center", fontSize: 40, color: "var(--opd-purple)", margin: "6px 0 26px", textShadow: "0 3px 0 #e6d2f2" }}>LEADERBOARD</h1>

      <div style={{ maxWidth: 620, margin: "0 auto", padding: "0 20px" }}>
        {/* header bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "12px 18px", marginBottom: 12, borderRadius: 14, background: "#f1e0fb", color: "var(--opd-purple)", fontSize: 14, letterSpacing: 1.2 }}>
          <span style={{ width: 52 }}>RANK</span>
          <span style={{ flex: 1 }}>PLAYER</span>
          <span style={{ width: 90, textAlign: "right" }}>TOTAL</span>
          <span style={{ width: 90, textAlign: "right" }}>AVG</span>
        </div>

        {rows.length === 0 ? (
          <div className="opd-card" style={{ padding: 30, textAlign: "center", color: "#9a8aa6", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
            No players yet.
          </div>
        ) : (
          // scrollable list area
          <div style={{ maxHeight: "calc(100vh - 250px)", overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, paddingBottom: 6 }}>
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
                  <div style={{ width: 52 }}>
                    <span style={{ width: 38, height: 38, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, color: medal ? medal.ring : "var(--opd-purple)", background: medal ? "#fff" : "#f1e3fa" }}>{rank}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 17, color: txt, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {r.name} {isMe && <span style={{ fontSize: 13, color: medal ? GOLD_TEXT : "var(--opd-purple)" }}>(you)</span>}
                    </div>
                    {medal && <div style={{ fontSize: 11, color: GOLD_TEXT, letterSpacing: 1, opacity: 0.9 }}>{medal.label}</div>}
                  </div>
                  <span style={{ width: 90, textAlign: "right", fontSize: 20, color: medal ? GOLD_TEXT : "var(--opd-purple)" }}>{r.total.toLocaleString()}</span>
                  <span style={{ width: 90, textAlign: "right", fontSize: 16, color: medal ? GOLD_TEXT : "#8a7a98", opacity: medal ? 0.9 : 1 }}>{r.avg}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* show more */}
        {rows.length > visible && (
          <button
            onClick={() => setVisible((v) => v + PAGE)}
            style={{ display: "block", margin: "16px auto 50px", background: "#fff", border: "2px solid var(--opd-line)", color: "var(--opd-purple)", fontFamily: "inherit", fontSize: 15, padding: "11px 26px", borderRadius: 12, cursor: "pointer", boxShadow: "0 5px 14px rgba(113,1,147,.1)" }}
          >
            Show more ({rows.length - visible})
          </button>
        )}
      </div>
    </main>
  );
}
