"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import LoadingScreen from "@/components/ui/LoadingScreen";

// score → stars
function starsFromScore(score) {
  if (score == null) return 0;
  if (score >= 80) return 3;
  if (score >= 60) return 2;
  if (score >= 40) return 1;
  return 0;
}

// shared gold gradient (defined once)
function StarDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <linearGradient id="opdStarGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe48f" />
          <stop offset="0.55" stopColor="#ffc24d" />
          <stop offset="1" stopColor="#f0930e" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Star({ filled, size = 30 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{ filter: filled ? "drop-shadow(0 2px 3px rgba(240,147,14,.4))" : "none" }}
    >
      <path
        d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"
        fill={filled ? "url(#opdStarGold)" : "#ece3f2"}
        stroke={filled ? "#e0860a" : "#dccdea"}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Stars({ n }) {
  return (
    <div style={{ display: "flex", gap: 5, height: 30, alignItems: "center" }}>
      {[1, 2, 3].map((i) => (
        <Star key={i} filled={i <= n} />
      ))}
    </div>
  );
}

function LockIcon() {
  return (
    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#b9a6c7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export default function Stages() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [cases, setCases] = useState(null);
  const [scores, setScores] = useState({}); // { case_id: bestScore }
  const [played, setPlayed] = useState(new Set()); // case_ids with a progress record
  const [mode, setMode] = useState("a"); // a = with quizzes, b = paper-only

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (loading || !user) return;
    let alive = true;

    (async () => {
      const { data: caseRows } = await supabase
        .from("cases")
        .select("id, name")
        .order("id", { ascending: true });

      const { data: progRows } = await supabase
        .from("student_progress")
        .select("case_id, score")
        .eq("user_id", user.id);

      if (!alive) return;

      const map = {};
      const playedSet = new Set();
      (progRows || []).forEach((p) => {
        playedSet.add(p.case_id);
        const prev = map[p.case_id];
        if (prev == null || p.score > prev) map[p.case_id] = p.score;
      });

      setScores(map);
      setPlayed(playedSet);
      setCases(caseRows || []);
    })();

    return () => {
      alive = false;
    };
  }, [user, loading]);

  if (loading || !user || cases === null) return <LoadingScreen />;

  // the stage to play next = first unlocked case not yet played
  let currentId = null;
  for (let i = 0; i < cases.length; i++) {
    const unlocked = i === 0 || played.has(cases[i - 1].id);
    if (unlocked && !played.has(cases[i].id)) {
      currentId = cases[i].id;
      break;
    }
  }

  return (
    <main className="opd" style={{ minHeight: "100vh", position: "relative" }}>
      <StarDefs />

      {/* top bar — Home + mode toggle */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 28px" }}>
        <Link href="/" title="Home" className="opd-card" style={{ width: 48, height: 48, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "var(--opd-purple)", textDecoration: "none" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></svg>
        </Link>
        <div className="opd-card" style={{ display: "flex", padding: 5, gap: 5 }}>
          {[["a", "Mode A"], ["b", "Mode B"]].map(([m, label]) => (
            <button key={m} onClick={() => setMode(m)}
              style={{ fontFamily: "inherit", fontSize: 14, padding: "8px 14px", borderRadius: 9, border: "none", cursor: "pointer", background: mode === m ? "var(--opd-purple)" : "transparent", color: mode === m ? "#fff" : "var(--opd-purple)" }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* title */}
      <h1
        style={{
          textAlign: "center",
          fontSize: 40,
          color: "var(--opd-purple)",
          margin: "6px 0 36px",
          textShadow: "0 3px 0 #e6d2f2",
        }}
      >
        SELECT CASE
      </h1>

      {cases.length === 0 ? (
        <p style={{ textAlign: "center", color: "#9a8aa6", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
          No cases found in the database.
        </p>
      ) : (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 34,
            justifyContent: "center",
            padding: "0 28px 60px",
            maxWidth: 880,
            margin: "0 auto",
          }}
        >
          {cases.map((c, i) => {
            // unlocked if first case OR previous case was played
            const unlocked = i === 0 || played.has(cases[i - 1].id);

            const node = (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, width: 130 }}>
                <div className={"opd-stage" + (!unlocked ? " locked" : c.id === currentId ? " current" : "")}>
                  {unlocked ? c.id : <LockIcon />}
                </div>
                <Stars n={unlocked ? starsFromScore(scores[c.id]) : 0} />
                <div
                  style={{
                    fontSize: 14,
                    fontFamily: "'IBM Plex Sans Thai',sans-serif",
                    color: unlocked ? "#6d6577" : "#b9a6c7",
                    textAlign: "center",
                  }}
                >
                  {unlocked ? c.name || `Case ${c.id}` : "Locked"}
                </div>
              </div>
            );

            return unlocked ? (
              <Link key={c.id} href={`/play/${c.id}?mode=${mode}`} style={{ textDecoration: "none" }}>
                {node}
              </Link>
            ) : (
              <div key={c.id} style={{ cursor: "not-allowed" }}>
                {node}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
