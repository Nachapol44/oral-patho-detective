"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import LoadingScreen from "@/components/ui/LoadingScreen";
import { starsFor } from "@/lib/score";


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

// short, spoiler-free teaser under each case number: "F, 34 · swelling of the lower lip"
function teaser(c) {
  const g = String(c.patient_gender || "").trim();
  const who = [g ? g[0].toUpperCase() : "", c.patient_age != null && c.patient_age !== "" ? String(c.patient_age) : ""].filter(Boolean).join(", ");
  let cc = String(c.chief_complaint || "").trim().replace(/\s+/g, " ");
  if (cc.length > 46) cc = cc.slice(0, 44).replace(/\s+\S*$/, "") + "…";
  return [who, cc].filter(Boolean).join(" · ");
}

function LockIcon() {
  return (
    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#8a9bb0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export default function Stages() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [cases, setCases] = useState(null);
  const [cfg, setCfg] = useState(null);     // scoring config (star thresholds) — same stars as the result screen
  const [scores, setScores] = useState({}); // { case_id: bestScore }
  const [ranks, setRanks] = useState({});   // { case_id: myRankForThatCase }
  const [played, setPlayed] = useState(new Set()); // case_ids with a progress record
  const [tutorialDone, setTutorialDone] = useState(false); // finished the tutorial (case 0)

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (loading || !user) return;
    let alive = true;

    (async () => {
      supabase.from("game_config").select("*").eq("id", 1).maybeSingle().then(({ data }) => { if (alive && data) setCfg(data); });
      const { data: caseRows } = await supabase
        .from("cases")
        .select("id, name, sort_order, published, xray_quiz, histo_quiz, treatment_quiz, histo_match, histo_crossword, patient_age, patient_gender, chief_complaint")
        .gt("id", 0)
        .eq("published", true)
        .order("sort_order", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true });

      // every player's rows (real cases only) → my best score + my rank per case,
      // plus whether *I* have finished the tutorial (a case-0 progress row exists)
      const [{ data: progRows }, { data: profRows }, { data: tutRow }] = await Promise.all([
        supabase.from("student_progress").select("case_id, user_id, score").gt("case_id", 0),
        supabase.from("profiles").select("id, role"),
        supabase.from("student_progress").select("id").eq("user_id", user.id).eq("case_id", 0).limit(1),
      ]);

      if (!alive) return;
      // staff (admin/editor) skip the tutorial gate so they can test any case
      const meIsStaff = (profRows || []).some((p) => p.id === user.id && ["admin", "editor"].includes((p.role || "").toLowerCase()));
      setTutorialDone(!!(tutRow && tutRow.length) || meIsStaff);

      // ranks count only students (role "User") — exclude admins / editors
      const blocked = new Set();
      (profRows || []).forEach((p) => { if (["admin", "editor"].includes((p.role || "").toLowerCase())) blocked.add(p.id); });

      // best score per (case, user)
      const bestByCase = {}; // { case_id: { user_id: bestScore } }
      (progRows || []).forEach((p) => {
        if (blocked.has(p.user_id) && p.user_id !== user.id) return; // keep my own row so I still see my record
        const c = (bestByCase[p.case_id] ||= {});
        const s = Number(p.score) || 0;
        if (c[p.user_id] == null || s > c[p.user_id]) c[p.user_id] = s;
      });

      const map = {};
      const rankMap = {};
      const playedSet = new Set();
      (caseRows || []).forEach((c) => {
        const per = bestByCase[c.id] || {};
        if (per[user.id] != null) {
          playedSet.add(c.id);
          const mine = per[user.id];
          map[c.id] = mine;
          rankMap[c.id] = Object.values(per).filter((v) => v > mine).length + 1;
        }
      });

      setScores(map);
      setRanks(rankMap);
      setPlayed(playedSet);
      setCases(caseRows || []);
    })();

    return () => {
      alive = false;
    };
  }, [user, loading]);

  if (loading || !user || cases === null) return <LoadingScreen />;

  // the stage to play next = first unlocked case not yet played (only once the tutorial is done)
  let currentId = null;
  if (tutorialDone) {
    for (let i = 0; i < cases.length; i++) {
      const unlocked = i === 0 || played.has(cases[i - 1].id);
      if (unlocked && !played.has(cases[i].id)) {
        currentId = cases[i].id;
        break;
      }
    }
  }

  return (
    <main className="opd" style={{ minHeight: "100vh", position: "relative" }}>
      <div className="teeth-bg" />
      <StarDefs />

      {/* top bar — Home */}
      <div style={{ padding: "22px 28px" }}>
        <Link href="/" title="Home" aria-label="Home" className="opd-card" style={{ width: 48, height: 48, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "var(--opd-purple)", textDecoration: "none" }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></svg>
        </Link>
      </div>

      {/* title */}
      <h1
        style={{
          textAlign: "center",
          fontSize: 40,
          color: "var(--opd-purple-d)",
          margin: "6px 0 36px",
          textShadow: "0 3px 0 #d3e7f6",
        }}
      >
        SELECT CASE
      </h1>

      {/* tutorial gate — must complete the tutorial (case 0) before any real case unlocks */}
      {!tutorialDone && (
        <div className="opd-card" style={{ maxWidth: 540, margin: "0 auto 34px", padding: "24px 26px", textAlign: "center", border: "3px solid var(--opd-line)" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
            <span style={{ width: 66, height: 66, borderRadius: 18, background: "linear-gradient(180deg,#5fb0ee,#2f86d6)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 20px rgba(47,134,214,.4)" }}>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M7 9v5c0 1.5 2.2 3 5 3s5-1.5 5-3V9" /></svg>
            </span>
          </div>
          <h2 style={{ fontSize: 23, color: "var(--opd-purple)", marginBottom: 6 }}>Start with the Tutorial</h2>
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-muted)", fontSize: 15, lineHeight: 1.5, marginBottom: 18 }}>
            Play the tutorial once to learn the tools — then every case unlocks. It's quick and nothing is graded.
          </p>
          <Link href="/play/0" className="opd-btn btn-play tut-glow" style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "0 auto", display: "inline-flex" }}>
            <svg className="ic" viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z" fill="currentColor" /></svg>
            Play Tutorial
          </Link>
        </div>
      )}

      {cases.length === 0 ? (
        <p style={{ textAlign: "center", color: "var(--opd-muted)", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
          No cases yet — check back soon.
        </p>
      ) : (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 34,
            justifyContent: "center",
            padding: "0 28px 60px",
            maxWidth: 940,
            margin: "0 auto",
          }}
          className="stage-grid"
        >
          {cases.map((c, i) => {
            // locked until the tutorial is done; then: first case OR previous case played
            const unlocked = tutorialDone && (i === 0 || played.has(cases[i - 1].id));

            const tz = teaser(c);
            const node = (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, width: 150 }}>
                <div className={"opd-stage" + (!unlocked ? " locked" : c.id === currentId ? " current" : "")}>
                  {unlocked ? c.id : <LockIcon />}
                </div>
                {unlocked && tz && <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, lineHeight: 1.35, color: "var(--opd-ink)", textAlign: "center", minHeight: 36 }}>{tz}</div>}
                <Stars n={unlocked ? starsFor(scores[c.id], cfg, c) : 0} />
                {played.has(c.id) ? (
                  /* completed → best record chip (same look as the result screen): #rank · pts */
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 9, padding: "6px 14px", borderRadius: 20, background: "#fff", border: "1px solid var(--opd-line)", boxShadow: "0 4px 10px rgba(31,95,168,.12)" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--opd-purple)", fontSize: 14 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M9 18h6M10 20h4M12 13v5" /></svg>
                      #{ranks[c.id] ?? "—"}
                    </span>
                    <span style={{ width: 1, height: 14, background: "var(--opd-line)" }} />
                    <span style={{ color: "var(--opd-amber-text)", fontSize: 14 }}>{(scores[c.id] || 0).toLocaleString()} pts</span>
                  </div>
                ) : c.id === currentId ? (
                  /* the case to play next */
                  <div className="stage-cur">
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                    PLAY NOW
                  </div>
                ) : !unlocked ? (
                  /* locked → keep the word, as before */
                  <div style={{ minHeight: 30, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 13, fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-muted)" }}>
                    {!tutorialDone ? "Locked · finish the Tutorial" : `Locked · finish Case ${cases[i - 1]?.id}`}
                  </div>
                ) : (
                  <div style={{ height: 30 }} />
                )}
              </div>
            );

            return (
              <div key={c.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                {unlocked ? (
                  <Link href={`/play/${c.id}`} aria-label={`Play case ${c.id}${tz ? `: ${tz}` : ""}`} style={{ textDecoration: "none" }}>{node}</Link>
                ) : (
                  <div style={{ cursor: "not-allowed" }} aria-disabled="true">{node}</div>
                )}
                {unlocked && (
                  <Link href={`/leaderboard?case=${c.id}`} title="Case leaderboard" aria-label={`Case ${c.id} ranking`}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44, textDecoration: "none", fontSize: 14, color: "var(--opd-purple-d)", background: "#fff", border: "2px solid var(--opd-line)", borderRadius: 22, padding: "0 16px", boxShadow: "0 3px 8px rgba(31,95,168,.12)" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M9 18h6M10 20h4M12 13v5" /></svg>
                    Ranking
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
