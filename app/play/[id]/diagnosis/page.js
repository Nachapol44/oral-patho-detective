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
import { cfgWith, addPoints, getPoints, timeBonus as calcTimeBonus, starsFor } from "@/lib/score";
import GameIcon from "@/components/GameIcon";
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
    supabase.from("cases").select("name, correct_diagnosis, treatment_quiz, xray_quiz, histo_quiz, histo_crossword, histo_match, patient_name, patient_age, patient_gender, chief_complaint, history").eq("id", id).single().then(({ data, error }) => { if (error) console.error("cases fetch:", error.message); setData(data || {}); });
  }, [user, id]);

  useEffect(() => {
    supabase.from("game_config").select("*").eq("id", 1).maybeSingle().then(({ data }) => { if (data) setCfg(data); });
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
    if (!timedOut || finishedRef.current || phase === "report") return;
    finishedRef.current = true;
    if (!dxChecked) { setDxCorrect(false); setDxChecked(true); }
    finish(txLiveRef.current || 0);
  }, [timedOut, dxChecked, phase]);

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

  function submitDx() {
    if (!answer.trim()) return;
    const a = norm(answer);
    const c = norm(data.correct_diagnosis);
    // must match exactly or contain the full correct phrase (no loose substring matching)
    const ok = !!c && (a === c || a.includes(c));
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
    const total = tBonus ? addPoints(id, tBonus) : getPoints(id); // fold time into the coin
    setPoints(total);
    const score = Math.round(total);
    let suspicious = false;
    try { suspicious = sessionStorage.getItem(`opd:${id}:suspicious`) === "1"; } catch {}
    setResult({ score, stars: starsFor(score, w), suspicious, timeUsed, timeBonus: tBonus, breakdown: breakdownOf(w, tBonus) });
    setPhase("report");
    setCut(true);   // shutter closes over the switch, then opens onto the report
    clearRun(id);   // run consumed — block deep-linking back into this case
  }

  // diagnosis-room background: this case's image → tutorial (0_diag_room) → soft gradient
  const diagBg =
    `url("${supabase.storage.from("image").getPublicUrl(`background/${id}_diag_room.png`).data.publicUrl}"), ` +
    `url("${supabase.storage.from("image").getPublicUrl(`background/0_diag_room.png`).data.publicUrl}"), ` +
    `linear-gradient(160deg,#eaf4ff,#d3e8fb)`;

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
          <GameIcon alt="หน้าหลัก" name="hud/home" size="lg" />
        </button>
        <span className="hud-divider" />
        <button className="hud-btn" title="Patient file" onClick={() => { setModal("case"); setFileDot(false); }} style={{ position: "relative" }}>
          <GameIcon alt="แฟ้มผู้ป่วย" name="hud/patient-file" size="lg" />
          {fileDot && <span className="hud-dot" />}
        </button>
        <button className="hud-btn" title="Evidence log" onClick={() => { setEvidenceOpen(true); setEvDot(false); }} style={{ position: "relative" }}>
          <GameIcon alt="บันทึกหลักฐาน" name="hud/evidence-log" size="lg" />
          {evDot && <span className="hud-dot" />}
        </button>
        <span className="hud-divider" />
        <button className="hud-btn" title="Quests" onClick={() => setQuestOpen(true)}>
          <GameIcon alt="ภารกิจ" name="hud/quests" size="lg" />
        </button>
      </div>
      )}

      <QuestPanel open={questOpen} onClose={() => setQuestOpen(false)} id={id} data={data} tick={questTick}
        onOpenCrossword={crossword ? () => setCwOpen(true) : null}
        onGo={(sub) => router.push(`/play/${id}/${sub}`)} />
      <CrosswordOverlay open={cwOpen} onClose={() => setCwOpen(false)} id={id} data={crossword} isTutorial={isTutorial} onChange={bumpQuest} />

      {/* chat hint pointing at the File / Evidence dock — until both have been opened */}
      {phase !== "report" && (fileDot || evDot) && (
        <div className="hud-hint" style={{ position: "fixed", top: 90, left: 96, zIndex: 21, maxWidth: 232, background: "#fff", border: "2px solid var(--opd-purple)", borderRadius: "var(--opd-radius)", padding: "10px 14px", boxShadow: "var(--opd-shadow-panel)", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, lineHeight: 1.45, color: "var(--opd-ink)", animation: "hint-nudge 1.5s ease-in-out infinite" }}>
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
      <div className="dx-col" style={{ width: "100%", maxWidth: phase === "report" ? 520 : 580, display: "flex", flexDirection: "column", gap: 16, margin: "auto 0", transform: phase === "report" ? "none" : "translateY(-5vh)", position: "relative", zIndex: 2 }}>

      {phase !== "report" && !showTx && (
        <div className="opd-card" style={{ width: "100%", padding: 0, overflow: "hidden", border: "var(--opd-border)" }}>
          <div style={{ background: "var(--opd-accent-bar)", color: "#fff", padding: "16px 22px", display: "flex", alignItems: "center", gap: 10 }}>
            <GameIcon name="hud/magnifier" size="md" />
            <span style={{ letterSpacing: 1, fontSize: 19, flex: 1 }}>FINAL DIAGNOSIS</span>
          </div>
          <div style={{ padding: "22px 24px 26px" }}>
            {timedOut ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--opd-danger-bg)", border: "2px solid #e0356b", color: "var(--opd-danger-text)", borderRadius: "var(--opd-radius)", padding: "12px 16px", marginBottom: 14, fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 16 }}>
                  <GameIcon name="feedback/stopwatch" size="md" />
                  <span><b>TIME'S UP!</b> No diagnosis was submitted in time.</span>
                </div>
                <div style={{ borderRadius: "var(--opd-radius)", padding: "14px 16px", marginBottom: 14, textAlign: "left", background: "var(--opd-chip-bg)", border: "var(--opd-chip-border)" }}>
                  <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 14 }}>Correct diagnosis: <b>{data.correct_diagnosis || "—"}</b></div>
                </div>
                {hasTx ? (
                  <div style={{ textAlign: "center", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, color: "var(--opd-muted)" }}>Loading the treatment plan<span className="loader-dots" /></div>
                ) : (
                  <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "0 auto" }} onClick={() => finish(0)}>See Results ▸</button>
                )}
              </>
            ) : (
              <>
                <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-muted)", fontSize: 16, marginBottom: 16, lineHeight: 1.5 }}>
                  Based on the patient record and all the evidence you collected, what is your final diagnosis?
                </p>
                <input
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
                    <div style={{ borderRadius: "var(--opd-radius)", padding: "14px 16px", textAlign: "left", background: dxCorrect ? "var(--opd-success-bg)" : "var(--opd-danger-bg)", border: `2px solid ${dxCorrect ? "var(--opd-success)" : "var(--opd-danger-text)"}` }}>
                      <div style={{ color: dxCorrect ? "var(--opd-success-text)" : "var(--opd-danger-text)", fontSize: 16, marginBottom: 6 }}>{dxCorrect ? "✓ Correct!" : "✗ Not quite"}</div>
                      <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 14 }}>
                        Correct diagnosis: <b>{data.correct_diagnosis || "—"}</b>
                      </div>
                    </div>
                    {hasTx ? (
                      <div style={{ marginTop: 14, textAlign: "center", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, color: "var(--opd-muted)" }}>Loading the treatment plan<span className="loader-dots" /></div>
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
        <div style={{ width: "100%", maxWidth: 410, margin: "0 auto", display: "flex", flexDirection: "column", gap: 10, animation: "report-in .42s cubic-bezier(.34,1.56,.64,1) both" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 14px", borderRadius: "var(--opd-radius)", background: dxCorrect ? "var(--opd-success-bg)" : "var(--opd-danger-bg)", border: `2px solid ${dxCorrect ? "var(--opd-success)" : "var(--opd-danger-text)"}`, fontFamily: "'IBM Plex Sans Thai',sans-serif", boxShadow: "none" }}>
            <GameIcon name={dxCorrect ? "feedback/check" : "feedback/cross"} size="hero" />
            <div style={{ flex: 1, textAlign: "left" }}>
              <div style={{ fontSize: 12.5, letterSpacing: 1, color: dxCorrect ? "var(--opd-success-text)" : "var(--opd-danger-text)" }}>{dxCorrect ? "DIAGNOSIS — CORRECT" : timedOut ? "DIAGNOSIS — TIME'S UP" : "DIAGNOSIS — INCORRECT"}</div>
              <div style={{ fontSize: 15, color: "var(--opd-ink)" }}><b>{data.correct_diagnosis || "—"}</b></div>
            </div>
          </div>
          <Quiz inline compact title="TREATMENT PLAN" questions={txQuiz} onDone={onTreatmentDone} highlight={isTutorial} onAnswer={react}
            onCorrect={() => award(cfgWith(cfg).pts_treatment / (txQuiz.length || 1))}
            onProgress={(p) => { txLiveRef.current = p.correct; try { sessionStorage.setItem(`opd:${id}:q:treatment`, JSON.stringify({ answered: p.answered, correct: p.correct, total: p.total })); } catch {} bumpQuest(); }} />
        </div>
      )}

      {phase === "report" && result && (
        <div className="opd-card dx-report" style={{ width: "100%", padding: "30px 28px", textAlign: "center", border: "var(--opd-border)", animation: "report-in .42s cubic-bezier(.34,1.56,.64,1) both" }}>
          {/* the patient's verdict on your diagnosis */}
          {hasPatient(id) && (
            <div style={{ position: "relative", width: 124, aspectRatio: "1", margin: "-6px auto 12px", borderRadius: "50%", overflow: "hidden", background: "linear-gradient(180deg,var(--opd-sky),#cfe6f7)", border: "3px solid #fff", boxShadow: "0 0 0 2.5px var(--opd-outline), var(--opd-shadow-panel)", animation: "opd-pop .4s ease-out both" }}>
              <PatientBust id={id} mood={dxCorrect ? "happy" : "sad"} pose={dxCorrect ? "cheer" : "idle"} zoom={1.35} top="10%" />
            </div>
          )}
          <div style={{ fontSize: 14, letterSpacing: 1.5, color: "var(--opd-accent-text)" }}>CASE COMPLETE</div>
          <h1 style={{ fontSize: 27, color: "var(--opd-ink)", margin: "4px 0 14px", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{data.name || `Case ${id}`}</h1>

          {/* stars — pop in one by one up to the earned count */}
          <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 14, minHeight: 64 }}>
            {[0, 1, 2].map((i) => {
              const earned = i < result.stars;
              return (
                <GameIcon key={i} alt={earned ? "ได้ดาว" : "ยังไม่ได้ดาว"} name={earned ? "feedback/star-on" : "feedback/star-off"} size="hero"
                  style={earned
                    ? { filter: "drop-shadow(0 4px 8px rgba(224,138,0,.45))", animation: "star-pop .5s cubic-bezier(.34,1.56,.64,1) both", animationDelay: `${0.35 + i * 0.4}s` }
                    : { opacity: 0.7 }} />
              );
            })}
          </div>

          {/* score (counts up) */}
          <div style={{ fontSize: 52, lineHeight: 1, color: "var(--opd-purple)", fontVariantNumeric: "tabular-nums" }}>{shownScore}</div>
          <div style={{ fontSize: 13, letterSpacing: 1, color: "var(--opd-muted)", marginBottom: 14 }}>POINTS</div>

          {!isTutorial && result.timeUsed != null && (
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 16px", borderRadius: 999, background: "var(--opd-chip-bg)", border: "var(--opd-chip-border)", fontSize: 16, color: "var(--opd-accent-text)", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
                <GameIcon name="feedback/stopwatch" size="sm" />
                Time used <b style={{ color: "var(--opd-ink)" }}>{fmtTime(result.timeUsed)}</b>
              </span>
            </div>
          )}

          {!isTutorial && caseRank && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "8px 16px", borderRadius: 999, background: "var(--opd-chip-bg)", border: "var(--opd-chip-border)", marginBottom: 18 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--opd-accent-text)", fontSize: 15 }}>
                <GameIcon name="hud/trophy" size="sm" />
                #{caseRank} <span style={{ fontSize: 14, color: "var(--opd-muted)" }}>this case</span>
              </span>
              <span style={{ width: 1, height: 16, background: "var(--opd-line)" }} />
              <span style={{ color: "var(--opd-score-text)", fontSize: 15 }}>{caseScore.toLocaleString()} pts</span>
            </div>
          )}

          {result.suspicious && (
            <div style={{ display: "flex", alignItems: "center", gap: 9, justifyContent: "center", background: "var(--opd-danger-bg)", border: "2px solid #e0356b", color: "var(--opd-danger-text)", borderRadius: "var(--opd-radius)", padding: "10px 14px", marginBottom: 16, fontSize: 14, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
              <GameIcon name="feedback/warning" size="sm" />
              <b>SUSPICIOUS ACTIVITY</b> — left the game during the exam
            </div>
          )}

          {/* full activity breakdown (sums to the score) */}
          <div style={{ textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif", background: "#eef6fb", borderRadius: "var(--opd-radius)", padding: "12px 16px", marginBottom: 16, fontSize: 14, color: "var(--opd-ink)" }}>
            {(result.breakdown || []).map(([label, val]) => (
              <Row key={label} label={label} value={`${val} pts`} />
            ))}
          </div>

          {data.description && (
            <div style={{ textAlign: "left", border: "2px dashed var(--opd-line)", borderRadius: "var(--opd-radius)", padding: "12px 16px", marginBottom: 18 }}>
              <div style={{ fontSize: 13, letterSpacing: 1, color: "var(--opd-accent-text)", marginBottom: 5 }}>TEACHING POINT</div>
              <div style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-muted)", fontSize: 14, lineHeight: 1.55 }}>{data.description}</div>
            </div>
          )}

          {isTutorial ? (
            <Link href="/" className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 18, margin: "0 auto" }}>Back to Home</Link>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={() => setShowLb(true)} className="opd-btn btn-2" style={{ width: "100%", padding: "12px 24px", fontSize: 16, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <GameIcon name="hud/trophy" size="sm" />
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
          <span style={{ flex: "none", width: 58, height: 58, borderRadius: "50%", background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", display: "flex", alignItems: "center", justifyContent: "center", border: "var(--opd-border)" }}>
            <GameIcon name="hud/magnifier" size="lg" />
          </span>
          <div key={coach} style={{ flex: 1, background: "var(--opd-accent-bar)", color: "#fff", border: "var(--opd-border)", borderRadius: "20px 20px 20px 6px", padding: "15px 22px", fontSize: 17, lineHeight: 1.55, fontFamily: "'IBM Plex Sans Thai',sans-serif", boxShadow: "var(--opd-shadow-panel)", animation: "opd-pop .25s ease-out both" }}>
            <span style={{ display: "inline-block", fontFamily: "'IBM Plex Mono',monospace", fontSize: 12.5, letterSpacing: 1, background: "rgba(255,255,255,.22)", padding: "2px 10px", borderRadius: "var(--opd-radius)", marginBottom: 7 }}>COACH</span>
            <div>{coach}</div>
          </div>
        </div>
      )}
    </main>
  );
}

function Row({ label, value, ok }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0" }}>
      <span>{label}{ok === true ? "  ✓" : ok === false ? "  ✗" : ""}</span>
      <b style={{ color: "var(--opd-accent-text)" }}>{value}</b>
    </div>
  );
}
