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
import { cfgWith, addPoints, getPoints, timeBonus as calcTimeBonus, starsFor, applyTimeoutPenalty } from "@/lib/score";
import { getCase, getConfig } from "@/lib/caseCache";
import { optimized, useFirstImage } from "@/lib/img";
import { PatientBust, PatientReaction, hasPatient, useReaction } from "@/components/game/PatientBust";

const TOTAL_SEC = 6 * 60;

const norm = (s) =>
  (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9฀-๿\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function starCount(score) {
  return score >= 80 ? 3 : score >= 60 ? 2 : score >= 40 ? 1 : 0;
}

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
  const bumpQuest = () => setQuestTick((t) => t + 1);
  const txLiveRef = useRef(0);     // current treatment correct count (for time-up finish)
  const finishedRef = useRef(false);
  const [cfg, setCfg] = useState(null); // admin-configurable scoring weights
  const [points, setPoints] = useState(0); // running coin (carried over from the rooms)
  const award = (amt) => { const v = addPoints(id, amt); setPoints(v); };
  const savedRef = useRef(false);
  const isTutorialId = String(id) === "0";
  // the case patient (cases with a 2D patient): worried until diagnosed, reacts to every answer
  const [reaction, react] = useReaction(dxChecked && dxCorrect ? "calm" : "worried");

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  // a finished run keeps its report (opd:<id>:report, outside RUN_KEYS) so a refresh shows the
  // same summary again instead of reopening the diagnosis / restarting the timer.
  // Cleared when the case is launched again from the loader.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(`opd:${id}:report`) || "null");
      if (!saved || !saved.result) return;
      finishedRef.current = true;
      savedRef.current = !!saved.saved;      // already written to Supabase → never save twice
      setDxCorrect(!!saved.dxCorrect); setDxChecked(true);
      if (saved.caseRank) { setCaseRank(saved.caseRank); setCaseScore(saved.caseScore || 0); }
      setResult(saved.result);
      setPhase("report");
    } catch {}
  }, [id]);
  const keepReport = (patch) => {
    try {
      const cur = JSON.parse(sessionStorage.getItem(`opd:${id}:report`) || "{}");
      sessionStorage.setItem(`opd:${id}:report`, JSON.stringify({ ...cur, ...patch }));
    } catch {}
  };

  // can't open the diagnosis directly — must have finished the investigation (histology)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (sessionStorage.getItem(`opd:${id}:report`)) return; // finished run → its summary is shown
      const d = JSON.parse(sessionStorage.getItem(`opd:${id}:done`) || "{}");
      const timeup = sessionStorage.getItem(`opd:${id}:timeup`) === "1";
      if (!d.histo && !timeup) router.replace(`/play/${id}`);
    } catch { router.replace(`/play/${id}`); }
  }, [id, router]);

  useEffect(() => {
    if (!user) return;
    getCase(id).then(setData); // cached for the run by the rooms (lib/caseCache.js)
  }, [user, id]);

  useEffect(() => {
    getConfig().then((c) => { if (c) setCfg(c); });
    setPoints(getPoints(id)); // carry the coin total over from the rooms
  }, [id]);

  // tutorial: pre-fill & lock the answer so a first-timer can just press Submit
  useEffect(() => {
    if (String(id) === "0" && data?.correct_diagnosis) setAnswer(data.correct_diagnosis);
  }, [id, data]);

  // arrived because time ran out → no diagnosis credit, reveal immediately, still allow treatment
  useEffect(() => {
    try { if (sessionStorage.getItem(`opd:${id}:timeup`) === "1") setTimedOut(true); } catch {}
  }, [id]);
  useEffect(() => {
    // time's up anywhere on the diagnosis page (dx or treatment) → submit now
    // wait for the case data: arriving from a room on time-up sets timedOut on mount, while the
    // loading screen still returns early, and finish() needs data / isTutorial from a full render
    if (!timedOut || !data || finishedRef.current || phase === "report") return;
    finishedRef.current = true;
    // auto-submit: a diagnosis typed but not yet submitted is still checked (and scored);
    // nothing typed → the diagnosis part scores 0
    let dxOk = dxCorrect;
    if (!dxChecked) {
      dxOk = !isTutorialId && answer.trim() ? checkDx(answer) : false;
      if (dxOk) award(cfgWith(cfg).pts_dx);
      setDxCorrect(dxOk); setDxChecked(true);
    }
    finish(dxOk);
  }, [timedOut, dxChecked, phase, data]);

  // once the diagnosis is revealed, swap the diagnosis box out for the treatment plan
  useEffect(() => {
    const hasTreatment = Array.isArray(data?.treatment_quiz) && data.treatment_quiz.length > 0;
    if (phase === "report" || !dxChecked || !hasTreatment || showTx) return;
    const t = setTimeout(() => setShowTx(true), 1500);
    return () => clearTimeout(t);
  }, [phase, dxChecked, data, showTx]);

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
    keepReport({ saved: true }); // a refresh from here on shows the summary without saving again
    const isTut = String(id) === "0";
    (async () => {
      let rowId = null;
      // tutorial (case 0) saves a "played" marker (score 0) so the home nudge can hide
      // one write: score + attempt with time / suspicious folded in. If that write is refused
      // (e.g. a not-yet-created column) it is retried with the score fields alone, then the
      // extras are tried one by one as before — the score save never breaks.
      const extras = {};
      if (!isTut && result.timeUsed != null) extras.time = result.timeUsed;
      if (!isTut && result.suspicious) extras.suspicious = true;
      const write = async (base) => {
        let { error } = await base(extras);
        if (error && Object.keys(extras).length) {
          ({ error } = await base({}));
          if (!error && rowId) for (const [k, v] of Object.entries(extras)) {
            try { await supabase.from("student_progress").update({ [k]: v }).eq("id", rowId); } catch {}
          }
        }
      };
      try {
        const { data: rows } = await supabase.from("student_progress").select("id, score, attempt").eq("user_id", user.id).eq("case_id", id).limit(1);
        const prev = rows && rows[0];
        if (prev) {
          rowId = prev.id;
          await write((x) => supabase.from("student_progress").update({ score: isTut ? 0 : Math.max(Number(prev.score) || 0, result.score), attempt: (Number(prev.attempt) || 0) + 1, updated_at: new Date().toISOString(), ...x }).eq("id", prev.id));
        } else {
          await write(async (x) => {
            const r = await supabase.from("student_progress").insert({ user_id: user.id, case_id: id, score: isTut ? 0 : result.score, attempt: 1, ...x }).select("id").maybeSingle();
            if (r.data?.id) rowId = r.data.id;
            return r;
          });
        }
      } catch {}
      if (isTut) return; // tutorial: no time/suspicious flag, no rank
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
        const rank = Object.values(best).filter((v) => v > mine).length + 1;
        setCaseRank(rank);
        keepReport({ caseRank: rank, caseScore: mine });
      } catch {}
    })();
  }, [phase, result, user, id]);

  // diagnosis-room background: this case's image → tutorial (0_diag_room) → soft gradient;
  // only the first that loads is downloaded (WebP via the optimizer, raw PNG if that fails)
  const diagUrl = supabase.storage.from("image").getPublicUrl(`background/${id}_diag_room.png`).data.publicUrl;
  const diagTut = supabase.storage.from("image").getPublicUrl(`background/0_diag_room.png`).data.publicUrl;
  const diagImg = useFirstImage([optimized(diagUrl), diagUrl, ...(String(id) === "0" ? [] : [optimized(diagTut), diagTut])]);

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
    phase === "report" ? "All done! 🎉 This was just practice, so nothing is saved. Press “Next Case ▸” to start Case 1 for real."
    : !dxChecked ? "Final step! The answer is already filled in for you — just press Submit ▸ to see how it works."
    : hasTx ? (showTx ? "Now pick the right treatment plan and press Confirm." : "Nice! Loading the treatment plan…")
    : "Press “See Results ▸” to finish.";

  function timeFraction() {
    try {
      const dl = Number(sessionStorage.getItem(`opd:${id}:deadline`));
      if (!dl || Number.isNaN(dl)) return 0;
      const remaining = Math.max(0, (dl - Date.now()) / 1000);
      return Math.max(0, Math.min(1, remaining / TOTAL_SEC));
    } catch { return 0; }
  }

  // must match exactly or contain the full correct phrase (no loose substring matching)
  function checkDx(ans) {
    const a = norm(ans);
    const c = norm(data?.correct_diagnosis);
    return !!c && (a === c || a.includes(c));
  }
  function submitDx() {
    if (!answer.trim()) return;
    const ok = checkDx(answer);
    setDxCorrect(ok);
    setDxChecked(true);
    react(ok);
    if (ok) award(cfgWith(cfg).pts_dx); // +points for the correct diagnosis
  }

  function onTreatmentDone(correct) {
    setTxCorrect(correct);
    txLiveRef.current = correct;
    try { sessionStorage.setItem(`opd:${id}:q:treatment`, JSON.stringify({ answered: txQuiz.length, correct, total: txQuiz.length })); } catch {} bumpQuest();
    finish();
  }
  // build the per-activity breakdown shown on the report (sums to the score)
  function breakdownOf(w, tBonus, dxOk, deducted) {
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
    rows.push(["Diagnosis", dxOk ? w.pts_dx : 0]);
    if (tN) rows.push([`Treatment (${qt.correct || 0}/${tN})`, Math.round(w.pts_treatment * (qt.correct || 0) / tN)]);
    rows.push(["Time bonus", tBonus]);
    if (deducted != null) rows.push(["Time-out penalty", -deducted]);
    return rows;
  }
  // dxOk: the diagnosis result when it was decided in the same tick (time-up auto-submit),
  // since the dxCorrect state isn't updated yet there
  function finish(dxOk) {
    if (finishedRef.current && phase === "report") return; // guard double-finish
    finishedRef.current = true;
    const dx = typeof dxOk === "boolean" ? dxOk : dxCorrect;
    let tOut = timedOut;
    try { tOut = tOut || sessionStorage.getItem(`opd:${id}:timeup`) === "1"; } catch {}
    tOut = tOut && !isTutorial;
    const w = cfgWith(cfg);
    let timeUsed = null;
    try {
      const dl = Number(sessionStorage.getItem(`opd:${id}:deadline`));
      if (dl && !Number.isNaN(dl)) { const remaining = Math.max(0, (dl - Date.now()) / 1000); timeUsed = Math.max(0, Math.min(TOTAL_SEC, Math.round(TOTAL_SEC - remaining))); }
    } catch {}
    const tBonus = isTutorial ? 0 : calcTimeBonus(w, timeUsed == null ? TOTAL_SEC : timeUsed, TOTAL_SEC);
    const total = tBonus ? addPoints(id, tBonus) : getPoints(id); // fold time into the coin
    setPoints(total);
    // time ran out → TIMEOUT_PENALTY off the total (lib/score.js), never below 0
    const pen = tOut ? applyTimeoutPenalty(total) : null;
    const score = pen ? pen.score : Math.max(0, Math.round(total));
    let suspicious = false;
    try { suspicious = sessionStorage.getItem(`opd:${id}:suspicious`) === "1"; } catch {}
    const res = { score, stars: starsFor(score, w), suspicious, timeUsed, timeBonus: tBonus, timedOut: !!pen, penalty: pen ? pen.deducted : 0, breakdown: breakdownOf(w, tBonus, dx, pen ? pen.deducted : null) };
    keepReport({ result: res, dxCorrect: dx, saved: false });
    setResult(res);
    setPhase("report");
    setCut(true);   // shutter closes over the switch, then opens onto the report
    clearRun(id);   // run consumed — block deep-linking back into this case
  }

  const diagBg = (diagImg ? `url("${diagImg}"), ` : "") + `linear-gradient(160deg,#eaf4ff,#d3e8fb)`;

  return (
    <main className="opd dx-main" style={{ position: "fixed", inset: 0, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", padding: "28px 16px 44px" }}>
      {/* diagnosis uses the room scene; the result screen uses the universal background */}
      {phase === "report"
        ? <div className="teeth-bg" />
        : <div style={{ position: "fixed", inset: 0, zIndex: 0, backgroundColor: "#e7f3fb", backgroundImage: diagBg, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }} />}
      <AwayWatch id={id} active={!isTutorial && phase !== "report"} />
      {phase !== "report" && <BlockBack />}

      {/* TOP-LEFT — Home / Patient File / Evidence Log in a frosted dock (hidden on the result screen) */}
      {phase !== "report" && (
      <div className="hud-dock" style={{ position: "fixed", top: 22, left: 22, zIndex: 20 }}>
        <button className="hud-btn" title="Home" onClick={() => setLeaveOpen(true)}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" /></svg>
        </button>
        <span className="hud-divider" />
        <button className="hud-btn" title="Patient file" onClick={() => { setModal("case"); setFileDot(false); }} style={{ position: "relative" }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
          {fileDot && <span className="hud-dot" />}
        </button>
        <button className="hud-btn" title="Evidence log" onClick={() => { setEvidenceOpen(true); setEvDot(false); }} style={{ position: "relative" }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="4" width="12" height="16" rx="2" /><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 10h6M9 14h6" /></svg>
          {evDot && <span className="hud-dot" />}
        </button>
        <span className="hud-divider" />
        <button className="hud-btn" title="Quests" onClick={() => setQuestOpen(true)}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
        </button>
      </div>
      )}

      <QuestPanel open={questOpen} onClose={() => setQuestOpen(false)} id={id} data={data} tick={questTick}
        onOpenCrossword={crossword ? () => setCwOpen(true) : null}
        onGo={(sub) => router.push(`/play/${id}/${sub}`)} />
      <CrosswordOverlay open={cwOpen} onClose={() => setCwOpen(false)} id={id} data={crossword} isTutorial={isTutorial} onChange={bumpQuest} />

      {/* chat hint pointing at the File / Evidence dock — until both have been opened */}
      {phase !== "report" && (fileDot || evDot) && (
        <div style={{ position: "fixed", top: 90, left: 96, zIndex: 21, maxWidth: 232, background: "#fff", border: "2px solid var(--opd-purple)", borderRadius: 14, padding: "10px 14px", boxShadow: "0 10px 24px rgba(31,95,168,.3)", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14.5, lineHeight: 1.45, color: "var(--opd-ink)", animation: "hint-nudge 1.5s ease-in-out infinite" }}>
          {/* arrow pointing left at the dock */}
          <span style={{ position: "absolute", left: -10, top: 22, width: 0, height: 0, borderTop: "9px solid transparent", borderBottom: "9px solid transparent", borderRight: "10px solid var(--opd-purple)" }} />
          <span style={{ position: "absolute", left: -7, top: 23, width: 0, height: 0, borderTop: "8px solid transparent", borderBottom: "8px solid transparent", borderRight: "8px solid #fff" }} />
          <b style={{ color: "var(--opd-accent-text)" }}>Review your clues!</b> Open the <b>Patient File</b> &amp; <b>Evidence Log</b> here before you diagnose.
        </div>
      )}

      {/* timer keeps running on the diagnosis page (tutorial has none) */}
      {!isTutorial && phase !== "report" && !timedOut && (
        <div className="dx-timer" style={{ position: "fixed", top: 22, right: 22, zIndex: 20 }}>
          <GameTimer id={id} active onTimeUp={() => setTimedOut(true)} />
        </div>
      )}

      {/* running coin (carried from the rooms; dx/treatment add to it) */}
      {!isTutorial && phase !== "report" && (
        <div className="dx-coin" style={{ position: "fixed", bottom: 22, left: 22, zIndex: 20 }}>
          <CoinCounter value={points} />
        </div>
      )}

      {/* patient file overlay — blue board (Modal-consistent backdrop + animation) */}
      {modal === "case" && (
        <div className="opd" onClick={() => setModal(null)} style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(59,42,68,.45)", backdropFilter: "blur(3px)", padding: 20 }}>
          <PatientRecord id={id} data={data} history={history} onClose={() => setModal(null)} cardStyle={{ animation: "opd-pop .22s ease-out both" }} />
        </div>
      )}

      <EvidenceLog id={id} open={evidenceOpen} onClose={() => setEvidenceOpen(false)} />

      {phase !== "report" && <PatientReaction id={id} reaction={reaction} />}

      {/* ===== content column (diagnosis + inline treatment quiz, or report) ===== */}
      <div className="dx-col" style={{ width: "100%", maxWidth: 520, display: "flex", flexDirection: "column", gap: 16, margin: "auto 0", transform: phase === "report" ? "none" : "translateY(-5vh)", position: "relative", zIndex: 2 }}>

      {phase !== "report" && !showTx && (
        <div className="opd-card" style={{ width: "100%", padding: 0, overflow: "hidden", border: "3px solid var(--opd-line)" }}>
          <div style={{ background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", padding: "16px 22px", display: "flex", alignItems: "center", gap: 10 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg>
            <span style={{ letterSpacing: 1, fontSize: 19, flex: 1 }}>FINAL DIAGNOSIS</span>
          </div>
          <div style={{ padding: "22px 24px 26px" }}>
            {timedOut ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10, background: "#fdeef2", border: "2px solid #e0356b", color: "#b91c4b", borderRadius: 12, padding: "12px 16px", marginBottom: 14, fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 15 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
                  <span><b>TIME'S UP!</b> No diagnosis was submitted in time.</span>
                </div>
                <div style={{ borderRadius: 12, padding: "14px 16px", marginBottom: 14, textAlign: "left", background: "#eef6fb", border: "2px solid var(--opd-line)" }}>
                  <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 14 }}>Correct diagnosis: <b>{data.correct_diagnosis || "—"}</b></div>
                </div>
                {hasTx ? (
                  <div style={{ textAlign: "center", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#9a8aa6" }}>Loading the treatment plan<span className="loader-dots" /></div>
                ) : (
                  <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "0 auto" }} onClick={() => finish()}>See Results ▸</button>
                )}
              </>
            ) : (
              <>
                <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "#6d6577", fontSize: 15, marginBottom: 16, lineHeight: 1.5 }}>
                  Based on the patient record and all the evidence you collected, what is your final diagnosis?
                </p>
                <input
                  className="opd-input"
                  value={answer}
                  disabled={dxChecked || isTutorial}
                  onChange={(e) => setAnswer(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !dxChecked && submitDx()}
                  placeholder="Type your diagnosis…"
                  autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
                  style={{ marginBottom: 16 }}
                />

                {!dxChecked ? (
                  <button className={"opd-btn btn-play" + (isTutorial && answer.trim() ? " tut-glow" : "")} style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "0 auto", opacity: answer.trim() ? 1 : 0.55 }} onClick={submitDx} disabled={!answer.trim()}>
                    Submit ▸
                  </button>
                ) : (
                  <>
                    <div style={{ borderRadius: 12, padding: "14px 16px", textAlign: "left", background: dxCorrect ? "#e9faf0" : "#fdeef2", border: `2px solid ${dxCorrect ? "#2bd67b" : "#e0356b"}` }}>
                      <div style={{ color: dxCorrect ? "#15803d" : "#b91c4b", fontSize: 16, marginBottom: 6 }}>{dxCorrect ? "✓ Correct!" : "✗ Not quite"}</div>
                      <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 14 }}>
                        Correct diagnosis: <b>{data.correct_diagnosis || "—"}</b>
                      </div>
                    </div>
                    {hasTx ? (
                      <div style={{ marginTop: 14, textAlign: "center", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#9a8aa6" }}>Loading the treatment plan<span className="loader-dots" /></div>
                    ) : (
                      <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "16px auto 0" }} onClick={() => finish()}>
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
        <div style={{ width: "100%", maxWidth: 410, margin: "0 auto", display: "flex", flexDirection: "column", gap: 10, animation: "report-in .42s cubic-bezier(.34,1.56,.64,1) both" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 14px", borderRadius: 12, background: dxCorrect ? "#e9faf0" : "#fdeef2", border: `2px solid ${dxCorrect ? "#2bd67b" : "#e0356b"}`, fontFamily: "'IBM Plex Sans Thai',sans-serif", boxShadow: "0 8px 20px rgba(31,95,168,.12)" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={dxCorrect ? "#15803d" : "#b91c4b"} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
              {dxCorrect ? <path d="M20 6L9 17l-5-5" /> : <><circle cx="12" cy="12" r="9" /><path d="M15 9l-6 6M9 9l6 6" /></>}
            </svg>
            <div style={{ flex: 1, textAlign: "left" }}>
              <div style={{ fontSize: 10.5, letterSpacing: 1, color: dxCorrect ? "#15803d" : "#b91c4b" }}>{dxCorrect ? "DIAGNOSIS — CORRECT" : timedOut ? "DIAGNOSIS — TIME'S UP" : "DIAGNOSIS — INCORRECT"}</div>
              <div style={{ fontSize: 15, color: "var(--opd-ink)" }}><b>{data.correct_diagnosis || "—"}</b></div>
            </div>
          </div>
          <Quiz inline compact title="TREATMENT PLAN" questions={txQuiz} onDone={onTreatmentDone} highlight={isTutorial} onAnswer={react}
            onCorrect={() => award(cfgWith(cfg).pts_treatment / (txQuiz.length || 1))}
            onProgress={(p) => { txLiveRef.current = p.correct; try { sessionStorage.setItem(`opd:${id}:q:treatment`, JSON.stringify({ answered: p.answered, correct: p.correct, total: p.total })); } catch {} bumpQuest(); }} />
        </div>
      )}

      {phase === "report" && result && (
        <div className="opd-card dx-report" style={{ width: "100%", padding: "30px 28px", textAlign: "center", border: "3px solid var(--opd-line)", animation: "report-in .42s cubic-bezier(.34,1.56,.64,1) both" }}>
          {/* the patient's verdict on your diagnosis */}
          {hasPatient(id) && (
            <div style={{ position: "relative", width: 124, aspectRatio: "1", margin: "-6px auto 12px", borderRadius: "50%", overflow: "hidden", background: "linear-gradient(180deg,#eaf4ff,#cfe6f7)", border: "3px solid #fff", boxShadow: "0 10px 24px rgba(var(--opd-shadow),.28)", animation: "opd-pop .4s ease-out both" }}>
              <PatientBust id={id} mood={dxCorrect ? "happy" : "sad"} pose={dxCorrect ? "cheer" : "idle"} zoom={1.35} top="10%" head />
            </div>
          )}
          <div style={{ fontSize: 14, letterSpacing: 1.5, color: result.timedOut ? "#c4245a" : "var(--opd-purple)" }}>{result.timedOut ? "TIME'S UP" : "CASE COMPLETE"}</div>
          <h1 style={{ fontSize: 27, color: "var(--opd-ink)", margin: "4px 0 14px", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{data.name || `Case ${id}`}</h1>

          {result.timedOut && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", background: "#fdeef2", border: "2px solid #e0356b", color: "#b91c4b", borderRadius: 12, padding: "10px 14px", marginBottom: 14, fontSize: 14.5, fontFamily: "'IBM Plex Sans Thai',sans-serif", textAlign: "left" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
              <span>The case timed out. Your answers so far were submitted and <b>{result.penalty} pts</b> were deducted.</span>
            </div>
          )}

          {/* stars — pop in one by one up to the earned count */}
          <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 14, minHeight: 52 }}>
            {[0, 1, 2].map((i) => {
              const earned = i < result.stars;
              return (
                <svg key={i} width="50" height="50" viewBox="0 0 24 24" fill={earned ? "#ffc24d" : "none"} stroke={earned ? "#e08a00" : "#cfe0ef"} strokeWidth="1.6" strokeLinejoin="round"
                  style={earned
                    ? { filter: "drop-shadow(0 4px 8px rgba(224,138,0,.45))", animation: "star-pop .5s cubic-bezier(.34,1.56,.64,1) both", animationDelay: `${0.35 + i * 0.4}s` }
                    : { opacity: 0.7 }}>
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              );
            })}
          </div>

          {/* score (counts up) */}
          <div style={{ fontSize: 52, lineHeight: 1, color: "var(--opd-purple)", fontVariantNumeric: "tabular-nums" }}>{shownScore}</div>
          <div style={{ fontSize: 13, letterSpacing: 1, color: "#9a8aa6", marginBottom: 14 }}>POINTS</div>

          {!isTutorial && result.timeUsed != null && (
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 16px", borderRadius: 20, background: "#eef6fb", border: "1px solid var(--opd-line)", fontSize: 15, color: "var(--opd-purple)", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
                Time used <b style={{ color: "var(--opd-ink)" }}>{fmtTime(result.timeUsed)}</b>
              </span>
            </div>
          )}

          {!isTutorial && caseRank && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "8px 16px", borderRadius: 20, background: "#eef6fb", border: "1px solid var(--opd-line)", marginBottom: 18 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--opd-purple)", fontSize: 15 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M9 18h6M10 20h4M12 13v5" /></svg>
                #{caseRank} <span style={{ fontSize: 12, color: "#8a98a8" }}>this case</span>
              </span>
              <span style={{ width: 1, height: 16, background: "var(--opd-line)" }} />
              <span style={{ color: "var(--opd-amber-d)", fontSize: 15 }}>{caseScore.toLocaleString()} pts</span>
            </div>
          )}

          {result.suspicious && (
            <div style={{ display: "flex", alignItems: "center", gap: 9, justifyContent: "center", background: "#fdeef2", border: "2px solid #e0356b", color: "#b91c4b", borderRadius: 12, padding: "10px 14px", marginBottom: 16, fontSize: 14, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg>
              <b>SUSPICIOUS ACTIVITY</b> — left the game during the exam
            </div>
          )}

          {/* full activity breakdown (sums to the score) */}
          <div style={{ textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif", background: "#eef6fb", borderRadius: 12, padding: "12px 16px", marginBottom: 16, fontSize: 14, color: "var(--opd-ink)" }}>
            {(result.breakdown || []).map(([label, val]) => (
              <Row key={label} label={label} value={`${val} pts`} bad={val < 0} />
            ))}
          </div>

          {data.description && (
            <div style={{ textAlign: "left", border: "2px dashed var(--opd-line)", borderRadius: 12, padding: "12px 16px", marginBottom: 18 }}>
              <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--opd-purple)", marginBottom: 5 }}>TEACHING POINT</div>
              <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "#5a4a66", fontSize: 14, lineHeight: 1.55 }}>{data.description}</div>
            </div>
          )}

          {isTutorial ? (
            <Link href="/" className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "0 auto" }}>Back to Home</Link>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={() => setShowLb(true)} className="opd-btn btn-2" style={{ width: "100%", padding: "12px 24px", fontSize: 16, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M9 18h6M10 20h4M12 13v5" /></svg>
                Case Leaderboard
              </button>
              <div style={{ display: "flex", gap: 12 }}>
                <Link href="/" className="opd-btn btn-2" style={{ flex: 1, padding: "12px 16px", fontSize: 16, textAlign: "center" }}>Back to Home</Link>
                <Link href={`/play/${Number(id) + 1}`} className="opd-btn btn-play" style={{ flex: 1, padding: "12px 16px", fontSize: 16, textAlign: "center" }}>Next Case ▸</Link>
              </div>
            </div>
          )}
        </div>
      )}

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
        <div className="coach-dock" style={{ position: "fixed", left: "50%", top: 16, transform: "translateX(-50%)", zIndex: 1500, display: "flex", alignItems: "flex-start", gap: 12, width: "min(94vw, 660px)", pointerEvents: "none" }}>
          <span style={{ flex: "none", width: 58, height: 58, borderRadius: "50%", background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 20px rgba(31,95,168,.5)", border: "3px solid #fff" }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg>
          </span>
          <div key={coach} style={{ flex: 1, background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", border: "3px solid #fff", borderRadius: "20px 20px 20px 6px", padding: "15px 22px", fontSize: 17, lineHeight: 1.55, fontFamily: "'IBM Plex Sans Thai',sans-serif", boxShadow: "0 14px 34px rgba(31,95,168,.5)", animation: "opd-pop .25s ease-out both" }}>
            <span style={{ display: "inline-block", fontFamily: "'IBM Plex Mono',monospace", fontSize: 12.5, letterSpacing: 1, background: "rgba(255,255,255,.22)", padding: "2px 10px", borderRadius: 20, marginBottom: 7 }}>COACH</span>
            <div>{coach}</div>
          </div>
        </div>
      )}
    </main>
  );
}

function Row({ label, value, ok, bad }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0" }}>
      <span>{label}{ok === true ? "  ✓" : ok === false ? "  ✗" : ""}</span>
      <b style={{ color: bad ? "#c4245a" : "var(--opd-accent-text)" }}>{value}</b>
    </div>
  );
}
