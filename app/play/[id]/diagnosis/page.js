"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { clearRun } from "@/lib/run";
import { useAuth } from "@/context/AuthContext";
import LoadingScreen from "@/components/ui/LoadingScreen";
import PatientRecord from "@/components/ui/PatientRecord";
import EvidenceLog from "@/components/ui/EvidenceLog";
import CaseLeaderboard from "@/components/ui/CaseLeaderboard";
import ModalUI, { modalBtn as mBtn } from "@/components/ui/Modal";
import GameTimer from "@/components/ui/GameTimer";
import Quiz from "@/components/game/Quiz";
import AwayWatch from "@/components/game/AwayWatch";
import BlockBack from "@/components/game/BlockBack";
import QuestPanel from "@/components/game/QuestPanel";
import CrosswordOverlay from "@/components/game/CrosswordOverlay";
import CoinCounter from "@/components/game/CoinCounter";
import { PatientBust, PatientReaction, hasPatient, useReaction } from "@/components/game/PatientBust";
import { cfgWith, addPoints, getPoints, timeBonus as calcTimeBonus, starsFor, CASE_SECONDS } from "@/lib/score";
import Overlay, { CloseButton } from "@/components/ui/Overlay";
import { useFirstImage } from "@/lib/firstImage";
import { dxLabel, dxMatches } from "@/lib/diagnosis";

const TOTAL_SEC = CASE_SECONDS;

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

export default function Diagnosis() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [phase, setPhase] = useState("dx"); // dx | report
  const [answer, setAnswer] = useState("");
  const [dxChecked, setDxChecked] = useState(false);
  const [dxCorrect, setDxCorrect] = useState(false);
  const [txCorrect, setTxCorrect] = useState(0);
  const [result, setResult] = useState(null); // { score, dxPts, txPts, timeBonus, stars }
  const [shownScore, setShownScore] = useState(0); // animated count-up
  const [modal, setModal] = useState(null);   // "case" | null
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [showLb, setShowLb] = useState(false); // case leaderboard popup
  const [leaveOpen, setLeaveOpen] = useState(false); // confirm before leaving the case
  const [caseRank, setCaseRank] = useState(null); // own rank for this case
  const [caseScore, setCaseScore] = useState(0);
  const [cut, setCut] = useState(false); // reveal-shutter when cutting into the report
  const [showTx, setShowTx] = useState(false); // treatment plan replaces the diagnosis box
  const [fileDot, setFileDot] = useState(true); // remind to review the patient file (until opened here)
  const [evDot, setEvDot] = useState(true);     // remind to review the evidence log (until opened here)
  const [questOpen, setQuestOpen] = useState(false);
  const [questTick, setQuestTick] = useState(0);
  const [cwOpen, setCwOpen] = useState(false);
  const [evidence, setEvidence] = useState([]);   // findings filed in the rooms (shown on the evidence board)
  const [evView, setEvView] = useState(null);     // finding opened in the lightbox
  const bumpQuest = () => setQuestTick((t) => t + 1);
  const txLiveRef = useRef(0);     // current treatment correct count (for time-up finish)
  const finishedRef = useRef(false);
  const [cfg, setCfg] = useState(null); // admin-configurable scoring weights
  const [points, setPoints] = useState(0); // running coin (carried over from the rooms)
  const award = (amt, step) => { const v = addPoints(id, amt, step); setPoints(v); }; // each step pays once per run
  const [nextId, setNextId] = useState(null); // the next published case in stage order
  // diagnosis-room background: this case's image → tutorial (0_diag_room); only one is downloaded
  const diagUrl = useFirstImage([
    supabase.storage.from("image").getPublicUrl(`background/${id}_diag_room.png`).data.publicUrl,
    supabase.storage.from("image").getPublicUrl(`background/0_diag_room.png`).data.publicUrl,
  ]);
  const savedRef = useRef(false);
  // the case patient (cases with a 2D patient): worried until diagnosed, reacts to every answer
  const [reaction, react] = useReaction(dxChecked && dxCorrect ? "calm" : "worried");

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  // can't open the diagnosis directly — must have finished the investigation (histology)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const d = JSON.parse(sessionStorage.getItem(`opd:${id}:done`) || "{}");
      const timeup = sessionStorage.getItem(`opd:${id}:timeup`) === "1";
      if (!d.histo && !timeup) router.replace(`/play/${id}`);
    } catch { router.replace(`/play/${id}`); }
  }, [id, router]);

  useEffect(() => {
    if (!user) return;
    supabase.from("cases").select("name, description, correct_diagnosis, treatment_quiz, xray_quiz, histo_quiz, histo_crossword, histo_match, patient_name, patient_age, patient_gender, chief_complaint, history").eq("id", id).single().then(({ data, error }) => { if (error) console.error("cases fetch:", error.message); setData(data || {}); });
  }, [user, id]);

  useEffect(() => {
    supabase.from("game_config").select("*").eq("id", 1).maybeSingle().then(({ data }) => { if (data) setCfg(data); });
    setPoints(getPoints(id)); // carry the coin total over from the rooms
    // diagnosis already submitted this run (page refreshed) → restore it, no second submit
    try {
      if (sessionStorage.getItem(`opd:${id}:dx`) === "1") {
        const ok = sessionStorage.getItem(`opd:${id}:dxok`) === "1";
        setDxCorrect(ok); setDxChecked(true);
      }
    } catch {}
  }, [id]);

  // evidence board: the findings filed in the rooms this run
  useEffect(() => {
    try { setEvidence(JSON.parse(sessionStorage.getItem(`opd:${id}:findings`) || "[]")); } catch {}
  }, [id]);

  // next case = the next published case in the same order as the stage list
  useEffect(() => {
    supabase.from("cases").select("id, sort_order").gt("id", 0).eq("published", true)
      .order("sort_order", { ascending: true, nullsFirst: false }).order("id", { ascending: true })
      .then(({ data: rows }) => {
        const list = (rows || []).map((r) => r.id);
        const at = list.indexOf(Number(id));
        setNextId(String(id) === "0" ? list[0] ?? null : at >= 0 ? list[at + 1] ?? null : null);
      });
  }, [id]);

  // tutorial: pre-fill & lock the answer so a first-timer can just press Submit
  useEffect(() => {
    if (String(id) === "0" && data?.correct_diagnosis) setAnswer(dxLabel(data.correct_diagnosis));
  }, [id, data]);

  // arrived because time ran out → no diagnosis credit, reveal immediately, still allow treatment
  useEffect(() => {
    try { if (sessionStorage.getItem(`opd:${id}:timeup`) === "1") setTimedOut(true); } catch {}
  }, [id]);
  useEffect(() => {
    // time's up anywhere on the diagnosis page (dx or treatment) → submit now
    if (!timedOut || finishedRef.current || phase === "report") return;
    finishedRef.current = true;
    if (!dxChecked) { setDxCorrect(false); setDxChecked(true); }
    finish(txLiveRef.current || 0);
  }, [timedOut, dxChecked, phase]);


  // mark the diagnosis step done for the quest tracker
  useEffect(() => {
    if (dxChecked) { try { sessionStorage.setItem(`opd:${id}:dx`, "1"); } catch {} setQuestTick((t) => t + 1); }
  }, [dxChecked, id]);

  // animated score count-up on the report
  useEffect(() => {
    if (!result) { setShownScore(0); return; }
    let raf; const start = performance.now(); const dur = 900;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      setShownScore(Math.round(result.score * (1 - Math.pow(1 - p, 3)))); // easeOutCubic
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [result]);

  // save once when the report is reached (kept above any early return — hooks must run every render)
  useEffect(() => {
    if (phase !== "report" || !result || savedRef.current || !user) return;
    savedRef.current = true;
    const isTut = String(id) === "0";
    (async () => {
      let rowId = null;
      // tutorial (case 0) saves a "played" marker (score 0) so the home nudge can hide
      try {
        const { data: rows } = await supabase.from("student_progress").select("id, score, attempt").eq("user_id", user.id).eq("case_id", id).limit(1);
        const prev = rows && rows[0];
        if (prev) {
          rowId = prev.id;
          await supabase.from("student_progress").update({ score: isTut ? 0 : Math.max(Number(prev.score) || 0, result.score), attempt: (Number(prev.attempt) || 0) + 1, updated_at: new Date().toISOString() }).eq("id", prev.id);
        } else {
          const { data: ins } = await supabase.from("student_progress").insert({ user_id: user.id, case_id: id, score: isTut ? 0 : result.score, attempt: 1 }).select("id").maybeSingle();
          rowId = ins?.id;
        }
      } catch {}
      if (isTut) return; // tutorial: no time/suspicious flag, no rank
      // save time + suspicious separately so a not-yet-created column never breaks the score save
      if (result.timeUsed != null && rowId) {
        try { await supabase.from("student_progress").update({ time: result.timeUsed }).eq("id", rowId); } catch {}
      }
      if (result.suspicious && rowId) {
        try { await supabase.from("student_progress").update({ suspicious: true }).eq("id", rowId); } catch {}
      }
      // compute this player's rank for THIS case (students only — exclude admins / editors)
      try {
        const [{ data: all }, { data: profRows }] = await Promise.all([
          supabase.from("student_progress").select("user_id, score").eq("case_id", id),
          supabase.from("profiles").select("id, role"),
        ]);
        const blocked = new Set();
        (profRows || []).forEach((p) => { if (["admin", "editor"].includes((p.role || "").toLowerCase())) blocked.add(p.id); });
        const best = {};
        (all || []).forEach((r) => { if (!blocked.has(r.user_id) || r.user_id === user.id) best[r.user_id] = Math.max(best[r.user_id] || 0, Number(r.score) || 0); });
        const mine = Math.max(best[user.id] || 0, result.score);
        setCaseScore(mine);
        setCaseRank(Object.values(best).filter((v) => v > mine).length + 1);
      } catch {}
    })();
  }, [phase, result, user, id]);

  if (loading || !user || !data) return <LoadingScreen />;

  const txQuiz = Array.isArray(data.treatment_quiz) ? data.treatment_quiz : [];
  const hasTx = txQuiz.length > 0;
  // histo labeling game (new) takes priority; crossword is the legacy fallback
  const match = (data.histo_match && data.histo_match.enabled !== false && Array.isArray(data.histo_match.boxes) && data.histo_match.boxes.length) ? data.histo_match : null;
  const crossword = (!match && data.histo_crossword && data.histo_crossword.enabled !== false && Array.isArray(data.histo_crossword.entries) && data.histo_crossword.entries.length) ? data.histo_crossword : null;
  const history = Array.isArray(data.history) ? data.history : [];
  const recordRows = [
    ["Name", data.patient_name],
    ["Age", data.patient_age],
    ["Gender", data.patient_gender],
  ].filter((r) => r[1] != null && r[1] !== "");

  // tutorial coach (case 0 only)
  const isTutorial = String(id) === "0";
  const coach = !isTutorial ? "" :
    phase === "report" ? "All done! 🎉 That was the practice run, so it doesn't count toward your score. Press “Start Case 1 ▸” to play for real."
    : !dxChecked ? "Final step! The answer is already filled in for you — just press Submit ▸ to see how it works."
    : hasTx ? (showTx ? "Now pick the right treatment plan and press Confirm." : "Nice! Read why, then press “Continue to treatment ▸”.")
    : "Press “See Results ▸” to finish.";

  function timeFraction() {
    try {
      const dl = Number(sessionStorage.getItem(`opd:${id}:deadline`));
      if (!dl || Number.isNaN(dl)) return 0;
      const remaining = Math.max(0, (dl - Date.now()) / 1000);
      return Math.max(0, Math.min(1, remaining / TOTAL_SEC));
    } catch { return 0; }
  }

  function submitDx() {
    if (!answer.trim() || dxChecked) return;
    // any accepted name ("A | B" in admin), small typos forgiven on longer names
    const ok = dxMatches(answer, data.correct_diagnosis);
    setDxCorrect(ok);
    setDxChecked(true);
    try { sessionStorage.setItem(`opd:${id}:dxok`, ok ? "1" : "0"); } catch {}
    react(ok);
    if (ok) award(cfgWith(cfg).pts_dx, "dx"); // +points for the correct diagnosis
  }

  function onTreatmentDone(correct) {
    setTxCorrect(correct);
    txLiveRef.current = correct;
    try { sessionStorage.setItem(`opd:${id}:q:treatment`, JSON.stringify({ answered: txQuiz.length, correct, total: txQuiz.length })); } catch {} bumpQuest();
    finish();
  }
  // build the per-activity breakdown shown on the report (sums to the score)
  function breakdownOf(w, tBonus) {
    const j = (k) => { try { return JSON.parse(sessionStorage.getItem(`opd:${id}:${k}`) || "null"); } catch { return null; } };
    const g = (k) => { try { return sessionStorage.getItem(`opd:${id}:${k}`); } catch { return null; } };
    const qx = j("q:xray") || {}, qh = j("q:histo") || {}, qt = j("q:treatment") || {};
    const xN = (data.xray_quiz || []).length, hN = (data.histo_quiz || []).length, tN = (data.treatment_quiz || []).length;
    const cwN = crossword ? crossword.entries.length : 0;
    const cwS = (j("cwsolved") || []).length;
    const mN = match ? match.boxes.length : 0;
    const mS = (j("match") || []).length;
    const rows = [];
    rows.push(["X-ray reassembly", g("jig") === "1" ? w.pts_jigsaw : 0]);
    if (xN) rows.push([`X-ray quiz (${qx.correct || 0}/${xN})`, Math.round(w.pts_xray_quiz * (qx.correct || 0) / xN)]);
    if (mN) rows.push([`Histology labeling (${mS}/${mN})`, Math.round(w.pts_crossword * mS / mN)]);
    else if (cwN) rows.push([`Crossword (${cwS}/${cwN})`, Math.round(w.pts_crossword * cwS / cwN)]);
    if (hN) rows.push([`Histology quiz (${qh.correct || 0}/${hN})`, Math.round(w.pts_histo_quiz * (qh.correct || 0) / hN)]);
    rows.push(["Diagnosis", dxCorrect ? w.pts_dx : 0]);
    if (tN) rows.push([`Treatment (${qt.correct || 0}/${tN})`, Math.round(w.pts_treatment * (qt.correct || 0) / tN)]);
    rows.push(["Time bonus", tBonus]);
    return rows;
  }
  function finish() {
    if (finishedRef.current && phase === "report") return; // guard double-finish
    finishedRef.current = true;
    const w = cfgWith(cfg);
    let timeUsed = null;
    try {
      const dl = Number(sessionStorage.getItem(`opd:${id}:deadline`));
      if (dl && !Number.isNaN(dl)) { const remaining = Math.max(0, (dl - Date.now()) / 1000); timeUsed = Math.max(0, Math.min(TOTAL_SEC, Math.round(TOTAL_SEC - remaining))); }
    } catch {}
    const tBonus = isTutorial ? 0 : calcTimeBonus(w, timeUsed == null ? TOTAL_SEC : timeUsed, TOTAL_SEC);
    // the score is the breakdown (worked out from each activity's own progress), so it always
    // matches the table on the report and can't be inflated by redoing steps
    const breakdown = breakdownOf(w, tBonus);
    const score = Math.round(breakdown.reduce((a, [, v]) => a + (Number(v) || 0), 0));
    setPoints(score);
    let suspicious = false;
    try { suspicious = sessionStorage.getItem(`opd:${id}:suspicious`) === "1"; } catch {}
    // answers for the Case review — read now, the run keys are cleared just below
    const rv = (k) => { try { return (JSON.parse(sessionStorage.getItem(`opd:${id}:rev:${k}`) || "[]") || []).filter(Boolean); } catch { return []; } };
    const review = [["X-ray quiz", rv("xray")], ["Histology quiz", rv("histo")], ["Treatment plan", rv("treatment")]].filter(([, a]) => a.length);
    setResult({ score, stars: starsFor(score, w, data), suspicious, timeUsed, timeBonus: tBonus, breakdown, review });
    setPhase("report");
    setCut(true);   // shutter closes over the switch, then opens onto the report
    clearRun(id);   // run consumed — block deep-linking back into this case
  }

  const diagBg = (diagUrl ? `url("${diagUrl}"), ` : "") + `linear-gradient(160deg,#eaf4ff,#d3e8fb)`;

  return (
    <main className={"opd" + (phase !== "report" ? " dx-main" : "")} style={{ position: "fixed", inset: 0, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", padding: "28px 16px 44px" }}>
      {/* diagnosis uses the room scene; the result screen uses the universal background */}
      {phase === "report"
        ? <div className="teeth-bg" />
        : <div style={{ position: "fixed", inset: 0, zIndex: 0, backgroundColor: "#e7f3fb", backgroundImage: diagBg, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }} />}
      <AwayWatch id={id} active={!isTutorial && phase !== "report"} />
      {phase !== "report" && <BlockBack />}

      {/* TOP-LEFT — Home / Patient File / Evidence Log in a frosted dock (hidden on the result screen) */}
      {phase !== "report" && (
      <nav className="hud-dock" aria-label="Case tools" style={{ position: "fixed", top: 16, left: 16, zIndex: 20 }}>
        <button className="hud-btn" aria-label="Leave case" title="Home" onClick={() => setLeaveOpen(true)}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" /></svg>
          <span className="hud-cap">Home</span>
        </button>
        <span className="hud-divider" />
        <button className="hud-btn" aria-label={"Patient file" + (fileDot ? " (not opened yet)" : "")} title="Patient file" onClick={() => { setModal("case"); setFileDot(false); }} style={{ position: "relative" }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
          <span className="hud-cap">File</span>
          {fileDot && <span className="hud-dot" />}
        </button>
        <button className="hud-btn" aria-label={"Evidence log" + (evDot ? " (not opened yet)" : "")} title="Evidence log" onClick={() => { setEvidenceOpen(true); setEvDot(false); }} style={{ position: "relative" }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="6" y="4" width="12" height="16" rx="2" /><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 10h6M9 14h6" /></svg>
          <span className="hud-cap">Evidence</span>
          {evDot && <span className="hud-dot" />}
        </button>
        <span className="hud-divider" />
        <button className="hud-btn" aria-label="Quests" title="Quests" onClick={() => setQuestOpen(true)}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
          <span className="hud-cap">Quests</span>
        </button>
      </nav>
      )}

      <QuestPanel open={questOpen} onClose={() => setQuestOpen(false)} id={id} data={data} tick={questTick}
        onOpenCrossword={crossword ? () => setCwOpen(true) : null}
        onGo={(sub) => router.push(`/play/${id}/${sub}`)} />
      <CrosswordOverlay open={cwOpen} onClose={() => setCwOpen(false)} id={id} data={crossword} isTutorial={isTutorial} onChange={bumpQuest} />

      {/* chat hint pointing at the File / Evidence dock — until both have been opened */}
      {phase !== "report" && !evidence.length && (fileDot || evDot) && (
        <div className="hint-pop" style={{ position: "fixed", top: 90, left: 96, zIndex: 21, maxWidth: 232, background: "#fff", border: "2px solid var(--opd-purple)", borderRadius: 14, padding: "10px 14px", boxShadow: "0 10px 24px rgba(31,95,168,.3)", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13.5, lineHeight: 1.45, color: "var(--opd-ink)", animation: "hint-nudge 1.5s ease-in-out 2" }}>
          {/* arrow pointing left at the dock */}
          <span style={{ position: "absolute", left: -10, top: 22, width: 0, height: 0, borderTop: "9px solid transparent", borderBottom: "9px solid transparent", borderRight: "10px solid var(--opd-purple)" }} />
          <span style={{ position: "absolute", left: -7, top: 23, width: 0, height: 0, borderTop: "8px solid transparent", borderBottom: "8px solid transparent", borderRight: "8px solid #fff" }} />
          <b style={{ color: "var(--opd-purple-d)" }}>Review your clues!</b> Open the <b>Patient File</b> &amp; <b>Evidence Log</b> here before you diagnose.
        </div>
      )}

      {/* timer keeps running on the diagnosis page (tutorial has none) */}
      {!isTutorial && phase !== "report" && !timedOut && (
        <div style={{ position: "fixed", top: 16, right: 16, zIndex: 20 }}>
          <GameTimer id={id} active onTimeUp={() => setTimedOut(true)} />
        </div>
      )}

      {/* running coin (carried from the rooms; dx/treatment add to it) */}
      {!isTutorial && phase !== "report" && (
        <div className="hud-bottom" style={{ position: "fixed", bottom: 16, left: 16, zIndex: 20 }}>
          <CoinCounter value={points} />
        </div>
      )}

      {/* patient file overlay — blue board (Modal-consistent backdrop + animation) */}
      {modal === "case" && (
        <Overlay label="Patient file" onClose={() => setModal(null)} z={1000}>
          <PatientRecord id={id} data={data} history={history} onClose={() => setModal(null)} cardStyle={{ animation: "opd-pop .22s ease-out both" }} />
        </Overlay>
      )}

      <EvidenceLog id={id} open={evidenceOpen} onClose={() => setEvidenceOpen(false)} />

      {/* evidence board lightbox — full image + full interpretation */}
      {evView && (
        <Overlay label={evView.label} onClose={() => setEvView(null)} z={1000}>
          <div className="opd-card" style={{ position: "relative", width: "min(720px, 100%)", maxHeight: "92vh", overflowY: "auto", padding: 0, border: "3px solid var(--opd-line)", animation: "opd-pop .22s ease-out both" }}>
            <CloseButton onClick={() => setEvView(null)} label="Close evidence" style={{ position: "absolute", top: 10, right: 10, zIndex: 2 }} />
            {evView.img && <img src={evView.img} alt={evView.label} style={{ display: "block", width: "100%", maxHeight: "62vh", objectFit: "contain", background: "#0c1c34" }} />}
            <div style={{ padding: "16px 20px 20px" }}>
              <h2 style={{ margin: "0 0 6px", fontSize: 18, color: "var(--opd-purple-d)", fontWeight: "inherit" }}>{evView.label}</h2>
              <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 15, lineHeight: 1.55, color: evView.text ? "var(--opd-ink)" : "var(--opd-muted)" }}>{evView.text || "No interpretation recorded for this finding."}</div>
            </div>
          </div>
        </Overlay>
      )}

      {phase !== "report" && <PatientReaction id={id} reaction={reaction} />}

      {/* ===== content column (diagnosis + inline treatment quiz, or report) ===== */}
      <div className={phase !== "report" ? "dx-layout" + (evidence.length ? "" : " single") : undefined} style={phase === "report" ? { width: "100%", maxWidth: 560, display: "flex", flexDirection: "column", gap: 16, margin: "auto 0", position: "relative", zIndex: 2 } : undefined}>

      {phase !== "report" && evidence.length > 0 && (
        <EvidenceBoard data={data} items={evidence} recordRows={recordRows} onPatient={() => { setModal("case"); setFileDot(false); }} onOpen={setEvView} />
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>

      {phase !== "report" && !showTx && (
        <div className="opd-card" style={{ width: "100%", padding: 0, overflow: "hidden", border: "3px solid var(--opd-line)" }}>
          <div style={{ background: "var(--opd-purple-d)", color: "#fff", padding: "16px 22px", display: "flex", alignItems: "center", gap: 10 }}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg>
            <h1 style={{ letterSpacing: 1, fontSize: 19, flex: 1, margin: 0, fontWeight: "inherit" }}>FINAL DIAGNOSIS</h1>
          </div>
          <div style={{ padding: "22px 24px 26px" }}>
            {timedOut ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10, background: "#fdeef2", border: "2px solid var(--opd-bad)", color: "var(--opd-bad)", borderRadius: 12, padding: "12px 16px", marginBottom: 14, fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 15 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
                  <span><b>TIME'S UP!</b> No diagnosis was submitted in time.</span>
                </div>
                <div style={{ borderRadius: 12, padding: "14px 16px", marginBottom: 14, textAlign: "left", background: "#eef6fb", border: "2px solid var(--opd-line)" }}>
                  <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 14 }}>Correct diagnosis: <b>{dxLabel(data.correct_diagnosis) || "—"}</b></div>
                </div>
                {data.description && <WhyBlock text={data.description} />}
                {hasTx ? (
                  <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 30px", fontSize: 17, margin: "0 auto" }} onClick={() => setShowTx(true)}>Continue to treatment ▸</button>
                ) : (
                  <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "0 auto" }} onClick={() => finish(0)}>See Results ▸</button>
                )}
              </>
            ) : (
              <>
                <label htmlFor="dx-answer" style={{ display: "block", fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-muted)", fontSize: 15, marginBottom: 16, lineHeight: 1.5 }}>
                  {evidence.length ? "Using the evidence board and the patient file, what is your final diagnosis?" : "Based on the patient record and all the evidence you collected, what is your final diagnosis?"}
                </label>
                <input
                  id="dx-answer"
                  autoComplete="off"
                  className="opd-input"
                  value={answer}
                  disabled={dxChecked || isTutorial}
                  onChange={(e) => setAnswer(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !dxChecked && submitDx()}
                  placeholder="Type your diagnosis…"
                  style={{ marginBottom: 16 }}
                />

                {!dxChecked ? (
                  <button className={"opd-btn btn-play" + (isTutorial && answer.trim() ? " tut-glow" : "")} style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "0 auto", opacity: answer.trim() ? 1 : 0.55 }} onClick={submitDx} disabled={!answer.trim()}>
                    Submit ▸
                  </button>
                ) : (
                  <>
                    <div role="status" style={{ borderRadius: 12, padding: "14px 16px", textAlign: "left", background: dxCorrect ? "#e9faf0" : "#fdeef2", border: `2px solid ${dxCorrect ? "var(--opd-ok)" : "var(--opd-bad)"}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, color: dxCorrect ? "var(--opd-ok)" : "var(--opd-bad)", fontSize: 16, marginBottom: 6 }}><MarkIcon ok={dxCorrect} />{dxCorrect ? "Correct!" : "Not quite"}</div>
                      <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 14 }}>
                        Correct diagnosis: <b>{dxLabel(data.correct_diagnosis) || "—"}</b>
                      </div>
                    </div>
                    {data.description && <WhyBlock text={data.description} />}
                    {hasTx ? (
                      <button className={"opd-btn btn-play" + (isTutorial ? " tut-glow" : "")} style={{ width: "auto", padding: "13px 30px", fontSize: 17, margin: "16px auto 0" }} onClick={() => setShowTx(true)} autoFocus>
                        Continue to treatment ▸
                      </button>
                    ) : (
                      <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "16px auto 0" }} onClick={() => finish(0)}>
                        See Results ▸
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* treatment phase — replaces the diagnosis box; compact so it sits within the bg frame */}
      {phase !== "report" && showTx && hasTx && (
        <div style={{ width: "100%", maxWidth: 480, margin: "0 auto", display: "flex", flexDirection: "column", gap: 10, animation: "report-in .32s ease-out both" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 14px", borderRadius: 12, background: dxCorrect ? "#e9faf0" : "#fdeef2", border: `2px solid ${dxCorrect ? "var(--opd-ok)" : "var(--opd-bad)"}`, fontFamily: "'IBM Plex Sans Thai',sans-serif", boxShadow: "0 8px 20px rgba(31,95,168,.12)" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={dxCorrect ? "var(--opd-ok)" : "var(--opd-bad)"} strokeWidth="2.4" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
              {dxCorrect ? <path d="M20 6L9 17l-5-5" /> : <><circle cx="12" cy="12" r="9" /><path d="M15 9l-6 6M9 9l6 6" /></>}
            </svg>
            <div style={{ flex: 1, textAlign: "left" }}>
              <div style={{ fontSize: 11, letterSpacing: 1, color: dxCorrect ? "var(--opd-ok)" : "var(--opd-bad)" }}>{dxCorrect ? "DIAGNOSIS — CORRECT" : timedOut ? "DIAGNOSIS — TIME'S UP" : "DIAGNOSIS — INCORRECT"}</div>
              <div style={{ fontSize: 15, color: "var(--opd-ink)" }}><b>{dxLabel(data.correct_diagnosis) || "—"}</b></div>
            </div>
          </div>
          <Quiz inline compact title="TREATMENT PLAN" questions={txQuiz} onDone={onTreatmentDone} highlight={isTutorial} onAnswer={react} reviewKey={`opd:${id}:rev:treatment`}
            onCorrect={(qi) => award(cfgWith(cfg).pts_treatment / (txQuiz.length || 1), `tx:${qi}`)}
            onProgress={(p) => { txLiveRef.current = p.correct; try { sessionStorage.setItem(`opd:${id}:q:treatment`, JSON.stringify({ answered: p.answered, correct: p.correct, total: p.total })); } catch {} bumpQuest(); }} />
        </div>
      )}

      {phase === "report" && result && (
        <div className="opd-card" style={{ width: "100%", padding: "30px 28px", textAlign: "center", border: "3px solid var(--opd-line)", animation: "report-in .32s ease-out both" }}>
          {/* the patient's verdict on your diagnosis */}
          {hasPatient(id) && (
            <div style={{ position: "relative", width: 124, aspectRatio: "1", margin: "-6px auto 12px", borderRadius: "50%", overflow: "hidden", background: "linear-gradient(180deg,#eaf4ff,#cfe6f7)", border: "3px solid #fff", boxShadow: "0 10px 24px rgba(31,95,168,.28)", animation: "opd-pop .4s ease-out both" }}>
              <PatientBust id={id} mood={dxCorrect ? "happy" : "sad"} pose={dxCorrect ? "cheer" : "idle"} zoom={1.35} top="10%" />
            </div>
          )}
          <div style={{ fontSize: 14, letterSpacing: 1.5, color: "var(--opd-purple-d)" }}>CASE COMPLETE</div>
          <h1 style={{ fontSize: 27, color: "var(--opd-ink)", margin: "4px 0 14px", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{data.name || `Case ${id}`}</h1>

          {/* stars — pop in one by one up to the earned count */}
          <div role="img" aria-label={`${result.stars} of 3 stars`} style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 14, minHeight: 52 }}>
            {[0, 1, 2].map((i) => {
              const earned = i < result.stars;
              return (
                <svg key={i} width="50" height="50" viewBox="0 0 24 24" fill={earned ? "#ffc24d" : "none"} stroke={earned ? "#e08a00" : "#cfe0ef"} strokeWidth="1.6" strokeLinejoin="round"
                  style={earned
                    ? { filter: "drop-shadow(0 4px 8px rgba(224,138,0,.45))", animation: "star-pop .4s ease-out both", animationDelay: `${0.3 + i * 0.25}s` }
                    : { opacity: 0.7 }}>
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              );
            })}
          </div>

          {/* score (counts up) */}
          <div aria-hidden="true" style={{ fontSize: 52, lineHeight: 1, color: "var(--opd-purple-d)", fontVariantNumeric: "tabular-nums" }}>{shownScore}</div>
          <div style={{ fontSize: 13, letterSpacing: 1, color: "var(--opd-muted)", marginBottom: 14 }}><span className="sr-only">{result.score} </span>POINTS</div>

          {/* the learning comes first: dx verdict + teaching point right under the score */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 7, marginBottom: 12, fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 15, color: dxCorrect ? "var(--opd-ok)" : "var(--opd-bad)" }}>
            <MarkIcon ok={dxCorrect} />
            <span>Diagnosis: <b style={{ color: "var(--opd-ink)" }}>{dxLabel(data.correct_diagnosis) || "—"}</b></span>
          </div>
          {data.description && (
            <div style={{ textAlign: "left", border: "2px dashed var(--opd-line)", borderRadius: 12, padding: "12px 16px", marginBottom: 16 }}>
              <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--opd-purple-d)", marginBottom: 5 }}>TEACHING POINT</div>
              <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 14, lineHeight: 1.55 }}>{data.description}</div>
            </div>
          )}

          {!isTutorial && result.timeUsed != null && (
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 16px", borderRadius: 20, background: "#eef6fb", border: "1px solid var(--opd-line)", fontSize: 15, color: "var(--opd-purple-d)", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
                Time used <b style={{ color: "var(--opd-ink)" }}>{fmtTime(result.timeUsed)}</b>
              </span>
            </div>
          )}

          {!isTutorial && caseRank && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "8px 16px", borderRadius: 20, background: "#eef6fb", border: "1px solid var(--opd-line)", marginBottom: 18 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--opd-purple-d)", fontSize: 15 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M9 18h6M10 20h4M12 13v5" /></svg>
                #{caseRank} <span style={{ fontSize: 12, color: "var(--opd-muted)" }}>this case</span>
              </span>
              <span style={{ width: 1, height: 16, background: "var(--opd-line)" }} />
              <span style={{ color: "var(--opd-amber-text)", fontSize: 15 }}>{caseScore.toLocaleString()} pts</span>
            </div>
          )}

          {result.suspicious && (
            <div style={{ display: "flex", alignItems: "center", gap: 9, justifyContent: "center", background: "#fdeef2", border: "2px solid var(--opd-bad)", color: "var(--opd-bad)", borderRadius: 12, padding: "10px 14px", marginBottom: 16, fontSize: 14, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg>
              <b>SUSPICIOUS ACTIVITY</b> — left the game during the exam
            </div>
          )}

          {/* full activity breakdown (sums to the score) */}
          <div style={{ textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif", background: "#eef6fb", borderRadius: 12, padding: "12px 16px", marginBottom: 16, fontSize: 14, color: "var(--opd-ink)" }}>
            {(result.breakdown || []).map(([label, val]) => (
              <Row key={label} label={label} value={`${val} pts`} />
            ))}
          </div>

          {result.review && result.review.length > 0 && <CaseReview groups={result.review} />}

          {isTutorial ? (
            <div style={{ display: "flex", gap: 12 }}>
              <Link href="/" className="opd-btn btn-2" style={{ flex: 1, padding: "12px 16px", fontSize: 16, textAlign: "center" }}>Back to Home</Link>
              <Link href={nextId != null ? `/play/${nextId}` : "/stages"} className="opd-btn btn-play" style={{ flex: 1, padding: "12px 16px", fontSize: 16, textAlign: "center" }}>Start Case 1 ▸</Link>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={() => setShowLb(true)} className="opd-btn btn-2" style={{ width: "100%", padding: "12px 24px", fontSize: 16, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M9 18h6M10 20h4M12 13v5" /></svg>
                Case Leaderboard
              </button>
              <div style={{ display: "flex", gap: 12 }}>
                <Link href="/" className="opd-btn btn-2" style={{ flex: 1, padding: "12px 16px", fontSize: 16, textAlign: "center" }}>Back to Home</Link>
                <Link href={nextId != null ? `/play/${nextId}` : "/stages"} className="opd-btn btn-play" style={{ flex: 1, padding: "12px 16px", fontSize: 16, textAlign: "center" }}>{nextId != null ? "Next Case ▸" : "All Cases ▸"}</Link>
              </div>
            </div>
          )}
        </div>
      )}

      </div>
      </div>

      {/* reveal shutter — closed first (hides the report mounting), then opens: a clean "cut" into the results */}
      {cut && (
        <div className="shutter reveal">
          <div className="pane top" />
          <div className="pane bottom" onAnimationEnd={() => setCut(false)} />
        </div>
      )}

      {/* case leaderboard popup (stays on the report — no navigation) */}
      <ModalUI open={showLb} onClose={() => setShowLb(false)} title={`${data.name || `Case ${id}`} — Ranking`} size="md"
        footer={<button style={mBtn.primary} onClick={() => setShowLb(false)}>Close</button>}>
        <CaseLeaderboard caseId={id} meId={user.id} meEmailPrefix={user.email ? user.email.split("@")[0] : null} />
      </ModalUI>

      {/* confirm before leaving the case (same as the rooms' Home button) */}
      <ModalUI open={leaveOpen} onClose={() => setLeaveOpen(false)} size="sm" title="Leave Case?"
        footer={<><button style={mBtn.ghost} onClick={() => setLeaveOpen(false)}>Stay</button><button style={mBtn.primary} onClick={() => { clearRun(id); router.push("/stages"); }}>Leave</button></>}>
        Your progress in this case will not be saved.
      </ModalUI>

      {/* tutorial coach */}
      {isTutorial && coach && (
        <div className="coach-wrap top" role="status" aria-live="polite" style={{ position: "fixed", left: "50%", top: 16, transform: "translateX(-50%)", zIndex: 1500, display: "flex", alignItems: "flex-start", gap: 12, width: "min(94vw, 660px)", pointerEvents: "none" }}>
          <span className="coach-ava" style={{ flex: "none", width: 58, height: 58, borderRadius: "50%", background: "var(--opd-purple-d)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 20px rgba(31,95,168,.5)", border: "3px solid #fff" }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg>
          </span>
          <div key={coach} className="coach-text" style={{ flex: 1, background: "var(--opd-purple-d)", color: "#fff", border: "3px solid #fff", borderRadius: "20px 20px 20px 6px", padding: "15px 22px", fontSize: 17, lineHeight: 1.55, fontFamily: "'IBM Plex Sans Thai',sans-serif", boxShadow: "0 14px 34px rgba(31,95,168,.5)", animation: "opd-pop .25s ease-out both" }}>
            <span style={{ display: "inline-block", fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, letterSpacing: 1, background: "rgba(255,255,255,.22)", padding: "2px 10px", borderRadius: 20, marginBottom: 7 }}>COACH</span>
            <div>{coach}</div>
          </div>
        </div>
      )}
    </main>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0" }}>
      <span>{label}</span>
      <b style={{ color: "var(--opd-purple-d)" }}>{value}</b>
    </div>
  );
}

// check / cross as SVG (no glyphs) — colour comes from the parent
function MarkIcon({ ok, size = 18 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
      {ok ? <path d="M20 6L9 17l-5-5" /> : <path d="M18 6L6 18M6 6l12 12" />}
    </svg>
  );
}

// "Why" — the case's teaching point, shown as soon as the diagnosis is revealed
function WhyBlock({ text }) {
  return (
    <div style={{ marginTop: 12, textAlign: "left", borderLeft: "4px solid var(--opd-purple-d)", background: "#f4f9ff", borderRadius: "0 12px 12px 0", padding: "10px 14px" }}>
      <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--opd-purple-d)", marginBottom: 4 }}>WHY</div>
      <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, lineHeight: 1.55, color: "var(--opd-ink)", maxHeight: 168, overflowY: "auto" }}>{text}</div>
    </div>
  );
}

// Evidence board — everything collected in the rooms, side by side with the diagnosis box.
// Patient card opens the patient file; finding cards open a lightbox with the full image + text.
function EvidenceBoard({ data, items, recordRows, onPatient, onOpen }) {
  const who = recordRows.map((r) => r[1]).join(" · ");
  return (
    <section aria-labelledby="ev-board-h" style={{ minWidth: 0 }}>
      <h2 id="ev-board-h" style={{ display: "inline-flex", alignItems: "center", gap: 8, margin: "0 0 10px", padding: "6px 14px", borderRadius: 20, background: "var(--opd-purple-d)", color: "#fff", fontSize: 14, letterSpacing: 1, fontWeight: "inherit" }}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9h4v4H7zM14 9h3M14 13h3M7 17h10" /></svg>
        EVIDENCE BOARD
      </h2>
      <div className="ev-board">
        <button type="button" className="ev-card" onClick={onPatient} aria-label="Open the patient file">
          <div className="ev-img" style={{ background: "linear-gradient(160deg,#eaf4ff,#d3e8fb)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--opd-purple-d)" }}>
            <svg aria-hidden="true" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="12" r="2.2" /><path d="M8.5 16.5a3.5 3.5 0 0 1 7 0" /></svg>
          </div>
          <div className="ev-cap">
            <div className="ev-label">PATIENT FILE</div>
            {who && <div className="ev-text" style={{ WebkitLineClamp: 1 }}>{who}</div>}
            {data.chief_complaint && <div className="ev-text">CC: {data.chief_complaint}</div>}
          </div>
        </button>
        {items.map((f) => (
          <button type="button" key={f.label} className="ev-card" onClick={() => onOpen(f)} aria-label={`Open ${f.label}`}>
            <div className="ev-img" style={f.img ? { backgroundImage: `url("${f.img}")` } : { display: "flex", alignItems: "center", justifyContent: "center", color: "#8fb3d6" }}>
              {!f.img && <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-8 8" /></svg>}
            </div>
            <div className="ev-cap">
              <div className="ev-label">{String(f.label || "").toUpperCase()}</div>
              <div className="ev-text" style={f.text ? undefined : { color: "var(--opd-muted)" }}>{f.text || "No interpretation recorded."}</div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

// Case review — every quiz answer of this run, with the right answer and the explanation.
function CaseReview({ groups }) {
  return (
    <div style={{ textAlign: "left", marginBottom: 18 }}>
      <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--opd-purple-d)", margin: "0 0 8px" }}>CASE REVIEW</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {groups.map(([title, items]) => {
          const right = items.filter((it) => it.picked === it.answer).length;
          return (
            <details key={title} className="case-review" style={{ border: "2px solid var(--opd-line)", borderRadius: 12, background: "#fff" }}>
              <summary style={{ minHeight: 44, display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", cursor: "pointer", fontSize: 15, color: "var(--opd-ink)" }}>
                <span style={{ flex: 1 }}>{title}</span>
                <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, color: right === items.length ? "var(--opd-ok)" : "var(--opd-amber-text)" }}>{right}/{items.length} correct</span>
              </summary>
              <ol style={{ margin: 0, padding: "4px 14px 12px 34px", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, lineHeight: 1.5, color: "var(--opd-ink)" }}>
                {items.map((it, i) => {
                  const ok = it.picked === it.answer;
                  const ch = it.choices || [];
                  return (
                    <li key={i} style={{ padding: "8px 0", borderTop: i ? "1px solid #e6eef5" : "none" }}>
                      <div style={{ marginBottom: 4 }}>{it.q}</div>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 6, color: ok ? "var(--opd-ok)" : "var(--opd-bad)" }}>
                        <span style={{ paddingTop: 2 }}><MarkIcon ok={ok} size={16} /></span>
                        <span>Your answer: <b>{ch[it.picked] ?? "—"}</b></span>
                      </div>
                      {!ok && (
                        <div style={{ display: "flex", alignItems: "flex-start", gap: 6, color: "var(--opd-ok)" }}>
                          <span style={{ paddingTop: 2 }}><MarkIcon ok size={16} /></span>
                          <span>Correct: <b>{ch[it.answer] ?? "—"}</b></span>
                        </div>
                      )}
                      {it.explain && <div style={{ marginTop: 4, color: "var(--opd-muted)" }}>{it.explain}</div>}
                    </li>
                  );
                })}
              </ol>
            </details>
          );
        })}
      </div>
    </div>
  );
}

