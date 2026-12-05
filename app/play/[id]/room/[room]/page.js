"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { clearRun } from "@/lib/run";
import { useAuth } from "@/context/AuthContext";
import Modal, { modalBtn } from "@/components/ui/Modal";
import LoadingScreen from "@/components/ui/LoadingScreen";
import GameTimer from "@/components/ui/GameTimer";
import EvidenceLog from "@/components/ui/EvidenceLog";
import PatientRecord from "@/components/ui/PatientRecord";
import XrayJigsaw from "@/components/game/XrayJigsaw";
import HistoViewer from "@/components/game/HistoViewer";
import Quiz from "@/components/game/Quiz";
import CrosswordOverlay from "@/components/game/CrosswordOverlay";
import HistoMatchOverlay from "@/components/game/HistoMatchOverlay";
import QuestPanel from "@/components/game/QuestPanel";
import CoinCounter from "@/components/game/CoinCounter";
import { cfgWith, addPoints, CASE_MINUTES } from "@/lib/score";
import { useFirstImage } from "@/lib/firstImage";
import AwayWatch from "@/components/game/AwayWatch";
import BlockBack from "@/components/game/BlockBack";
import { hasPatient } from "@/components/game/PatientBust";
import Overlay, { CloseButton } from "@/components/ui/Overlay";
import PatientEntrance from "@/components/game/PatientEntrance";
import SceneLife from "@/components/game/SceneLife";

const ROOM = {
  clinical: { title: "DENTAL ROOM", desc: "Examine the patient to collect clinical findings.", action: "Examine ▸" },
  xray: { title: "X-RAY ROOM", desc: "Piece the radiograph back together to read the film.", action: "Reassemble ▸" },
  histo: { title: "MICROSCOPE LAB", desc: "Inspect the histology slide under the microscope.", action: "View Slide ▸" },
};

// per-case scene backgrounds in Supabase storage: image/background/{id}_clinic_room.png, {id}_xray_room.png, {id}_histo_room.png
const SCENE = { clinical: "clinic", xray: "xray", histo: "histo" };

// dental-room hotspots, as a share of the BACKGROUND IMAGE (not the screen) — mapped through
// the same "cover" crop as .room-bg so they stay on the doors at any window size
const HOTSPOT = { xray: { x: 46, y: 41 }, histo: { x: 17, y: 41 } };
function coverPoint(pt, img, vw, vh) {
  if (!img || !vw || !vh) return { left: `${pt.x}%`, top: `${pt.y}%`, ok: true };
  const s = Math.max(vw / img.w, vh / img.h);
  const left = (vw - img.w * s) / 2 + (pt.x / 100) * img.w * s;
  const top = (vh - img.h * s) / 2 + (pt.y / 100) * img.h * s;
  return { left, top, ok: left > 50 && left < vw - 50 && top > 90 && top < vh - 90 };
}

// scene icons for the dental-room hotspots
const ICON = {
  xray: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 3v18M16 3v18M4 9h16M4 15h16" /></svg>,
  histo: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h4M11 3v5M11 8l-3 6a4 4 0 0 0 8 0l-3-6M5 21h14M9 18l-2 3M15 18l2 3" /></svg>,
  lock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>,
  check: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>,
};

export default function Room() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { id, room } = useParams();
  const [data, setData] = useState(null);
  const [done, setDone] = useState({ clinical: false, xray: false, histo: false });
  const [recordSeen, setRecordSeen] = useState(false); // clinical: patient record dismissed
  const [started, setStarted] = useState(false);        // timer running
  const [intro, setIntro] = useState(false);            // "time limit" splash before the dental room
  const [entering, setEntering] = useState(false);      // patient walks in (cases with a 2D patient), before the splash
  const [activeTask, setActiveTask] = useState(null);   // which finding is in progress: clinical | xray | histo
  const [xrayOpen, setXrayOpen] = useState(false);
  const [xraySolved, setXraySolved] = useState(false);
  const [histoOpen, setHistoOpen] = useState(false);
  const [histoViewed, setHistoViewed] = useState(false); // tutorial: zoomed the slide before answering
  const [quizIntro, setQuizIntro] = useState(false); // lab interpretation announcement card
  const [quizPhase, setQuizPhase] = useState(false);
  const [cut, setCut] = useState(false); // reveal-shutter when cutting from "Start" into the quiz
  const [scopeSize, setScopeSize] = useState(420); // microscope diameter (responsive, set on mount)
  const [cwOpen, setCwOpen] = useState(false);   // histo crossword (bonus) overlay
  const [cwFirst, setCwFirst] = useState(false); // crossword opened as the first step (skip → quiz)
  const [matchOpen, setMatchOpen] = useState(false); // histo labeling game (gated) before the quiz
  const [histoTerminal, setHistoTerminal] = useState(false); // full-screen view is the last step (case has no histo quiz)
  const [questOpen, setQuestOpen] = useState(false);
  const [questSeen, setQuestSeen] = useState(false); // tutorial: opened Quests at least once
  const [questTick, setQuestTick] = useState(0);
  const [cfg, setCfg] = useState(null); // scoring weights
  const bumpQuest = () => setQuestTick((t) => t + 1);
  const award = (amt, step) => { const v = addPoints(id, amt, step); setPoints(v); }; // each step pays once per run
  const [leaving, setLeaving] = useState(false);     // flash transition out
  const [leaveTo, setLeaveTo] = useState(null);      // where the flash navigates
  const [paper, setPaper] = useState(null);
  const [pending, setPending] = useState(null);
  const [flying, setFlying] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [evCount, setEvCount] = useState(0);
  const [evSeen, setEvSeen] = useState(0);
  const [fileSeen, setFileSeen] = useState(true);
  const [evOpened, setEvOpened] = useState(false); // tutorial: opened the Evidence Log at least once
  const [points, setPoints] = useState(0); // running points earned from quizzes
  const firstCardRef = useRef(true); // pop animation only on the very first intro card
  const [zoomImg, setZoomImg] = useState(null);   // clinical photo opened full size
  const [view, setView] = useState({ w: 0, h: 0 }); // window size (hotspot mapping)
  const [bgSize, setBgSize] = useState(null);       // natural size of the room background

  useEffect(() => { firstCardRef.current = false; }, []);
  useEffect(() => {
    const fit = () => setView({ w: window.innerWidth, h: window.innerHeight });
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // microscope eyepiece sized to the SHORTER side → black ring curves in on the long sides
  // (bleeds past top/bottom, shows more eyepiece on left/right)
  useEffect(() => {
    const calc = () => setScopeSize(Math.round(Math.min(window.innerWidth, window.innerHeight) * 1.22));
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  // Forward-only flow: you can never go BACK into a room you've already finished.
  // Must have entered via the loader; each room requires the previous step; and once
  // you've moved on (histo done, or time up) every room bounces you to the diagnosis.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (sessionStorage.getItem(`opd:${id}:play`) !== "1") { router.replace(`/play/${id}`); return; }
      if (!["clinical", "xray", "histo"].includes(room)) { router.replace(`/play/${id}/room/clinical`); return; }
      const d = JSON.parse(sessionStorage.getItem(`opd:${id}:done`) || "{}");
      const timeup = sessionStorage.getItem(`opd:${id}:timeup`) === "1";
      // already past the investigation → only the diagnosis is valid
      if (timeup || d.histo) { router.replace(`/play/${id}/diagnosis`); return; }
      // sequence gating
      if ((room === "xray" || room === "histo") && !d.clinical) { router.replace(`/play/${id}/room/clinical`); return; }
      if (room === "histo" && !d.xray) { router.replace(`/play/${id}/room/xray`); return; }
      // can't re-enter a finished room
      if (room === "xray" && d.xray) { router.replace(`/play/${id}/room/clinical`); return; }
    } catch { router.replace(`/play/${id}`); }
  }, [id, room, router]);

  useEffect(() => {
    if (!user) return;
    supabase.from("cases").select("clinical_desc, xray_desc, histo_desc, patient_name, patient_age, patient_gender, chief_complaint, history, xray_quiz, histo_quiz, treatment_quiz, histo_crossword, histo_match").eq("id", id).single().then(({ data }) => setData(data || {}));
  }, [user, id]);

  useEffect(() => {
    supabase.from("game_config").select("*").eq("id", 1).maybeSingle().then(({ data }) => setCfg(cfgWith(data)));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const a = JSON.parse(sessionStorage.getItem(`opd:${id}:findings`) || "[]");
      setEvCount(a.length);
      setEvSeen(Number(sessionStorage.getItem(`opd:${id}:evSeen`)) || 0);
      setFileSeen(sessionStorage.getItem(`opd:${id}:fileSeen`) === "1");
      const d = sessionStorage.getItem(`opd:${id}:done`); const dn = d ? JSON.parse(d) : {}; setDone(dn);
      const hasDeadline = !!sessionStorage.getItem(`opd:${id}:deadline`);
      if (hasDeadline) setStarted(true);
      else if (room === "clinical" && !dn.clinical) { if (hasPatient(id)) setEntering(true); else setIntro(true); } // first entry → (patient walks in →) time-limit splash
      setPoints(Number(sessionStorage.getItem(`opd:${id}:points`)) || 0);
    } catch {}
  }, [id, room]);

  // splash → the patient record (the timer starts when the player presses "Begin exam",
  // so reading the history is never on the clock). Tap to skip.
  useEffect(() => {
    if (!intro) return;
    const t = setTimeout(() => setIntro(false), 2200);
    return () => clearTimeout(t);
  }, [intro]);

  // scene background: this case's image → tutorial (case 0) image → local /bg fallback.
  // Only the first one that exists is downloaded (CSS fallback layers would fetch them all).
  const bgUrl = useFirstImage(SCENE[room] ? [
    supabase.storage.from("image").getPublicUrl(`background/${id}_${SCENE[room]}_room.png`).data.publicUrl,
    supabase.storage.from("image").getPublicUrl(`background/0_${SCENE[room]}_room.png`).data.publicUrl,
    room === "xray" ? "/bg/room-xray.png" : null,
  ] : []);
  // natural size of the background → hotspots follow the cover crop
  useEffect(() => {
    if (!bgUrl) return;
    const im = new Image();
    im.onload = () => setBgSize({ w: im.naturalWidth, h: im.naturalHeight });
    im.src = bgUrl;
  }, [bgUrl]);

  if (loading || !user || !data) return <LoadingScreen />;

  const info = ROOM[room];
  if (!info) { router.replace(`/play/${id}/room/clinical`); return <LoadingScreen />; }

  const isClinical = room === "clinical";
  const bgCss = bgUrl ? `url("${bgUrl}")` : undefined;
  const clinicalImg = supabase.storage.from("image").getPublicUrl(`clinical/${id}_clinical.png`).data.publicUrl;
  const xrayImg = supabase.storage.from("image").getPublicUrl(`xray/${id}_xray.png`).data.publicUrl;
  const histoImg = supabase.storage.from("image").getPublicUrl(`histo/${id}_histo.png`).data.publicUrl;
  const xrayQuiz = Array.isArray(data.xray_quiz) ? data.xray_quiz : [];
  const histoQuiz = Array.isArray(data.histo_quiz) ? data.histo_quiz : [];
  const activeQuiz = activeTask === "xray" ? xrayQuiz : histoQuiz;
  const history = Array.isArray(data.history) ? data.history : [];
  const fileUnseen = !fileSeen;
  const historyUnseen = evCount > evSeen;
  // histo labeling game (drag-and-match) — the gated step before the histo quiz.
  // When present it REPLACES the crossword; the crossword system stays available as a fallback.
  const match = (data.histo_match && data.histo_match.enabled !== false && Array.isArray(data.histo_match.boxes) && data.histo_match.boxes.length) ? data.histo_match : null;
  // histo crossword — legacy fallback (only used when no labeling game is set)
  const crossword = (!match && data.histo_crossword && data.histo_crossword.enabled !== false && Array.isArray(data.histo_crossword.entries) && data.histo_crossword.entries.length) ? data.histo_crossword : null;

  const busy = entering || intro || xrayOpen || histoOpen || cwOpen || matchOpen || quizIntro || quizPhase || paper || leaving;
  // dental room: time-limit splash → record → after clinical done → point-and-click hub scene
  const showRecord = isClinical && !done.clinical && !recordSeen && !intro && !entering;
  const showHub = isClinical && done.clinical && !busy;
  // x-ray / histo: plain action card
  const idle = !isClinical && !busy;
  // pop only the first intro card; sliding record↔clinical afterwards doesn't re-pop
  const introAnim = firstCardRef.current ? "opd-pop .22s ease-out both" : undefined;

  const FIND = {
    clinical: { label: "Clinical Examination", text: data.clinical_desc || "", img: clinicalImg },
    radiograph: { label: "Radiograph", text: "", img: xrayImg },
    histo: { label: "Histopathology", text: "", img: histoImg },
  };

  function logFinding(f) {
    try {
      const key = `opd:${id}:findings`;
      const arr = JSON.parse(sessionStorage.getItem(key) || "[]");
      if (!arr.find((x) => x.label === f.label)) { arr.push(f); sessionStorage.setItem(key, JSON.stringify(arr)); setEvCount((c) => c + 1); }
    } catch {}
  }
  // Radiograph/histology interpretations stay hidden until the MCQ is done, so the
  // Evidence Log can't spoil the quiz answers. This fills the finding text afterwards.
  function revealFinding(label, text) {
    if (!text) return;
    try {
      const key = `opd:${id}:findings`;
      const arr = JSON.parse(sessionStorage.getItem(key) || "[]");
      const i = arr.findIndex((x) => x.label === label);
      if (i < 0) return;
      arr[i] = { ...arr[i], text };
      sessionStorage.setItem(key, JSON.stringify(arr));
      const seen = Math.max(0, arr.length - 1);           // flag the Evidence Log as having new info (red dot)
      sessionStorage.setItem(`opd:${id}:evSeen`, String(seen));
      setEvSeen(seen);
    } catch {}
  }

  // dental room: dismiss record → file it, start the timer, then reveal the clinical image
  function beginExam() {
    setRecordSeen(true);
    setFileSeen(false); // filed into the Patient File but not re-opened yet → red dot reminder
    try { sessionStorage.setItem(`opd:${id}:fileSeen`, "0"); } catch {}
    setStarted(true);
    setActiveTask("clinical");
    logFinding(FIND.clinical);
    setPaper(FIND.clinical);
  }
  // non-clinical rooms: x-ray jigsaw / histo → crossword first (skippable), then the slide quiz
  function startAction() {
    if (room === "histo") {
      setActiveTask("histo");
      if (match) setMatchOpen(true);
      else if (crossword) { setCwFirst(true); setCwOpen(true); }
      else enterHistoQuiz();
    } else { setActiveTask("xray"); setXrayOpen(true); }
  }
  // log the histo finding and move to the lab-interpretation quiz (the full-screen
  // microscope is opened on demand from a button inside the quiz)
  function enterHistoQuiz() {
    logFinding(FIND.histo);
    if (histoQuiz.length) setQuizIntro(true);
    else { revealFinding("Histopathology", data.histo_desc); setHistoTerminal(true); setHistoOpen(true); } // no quiz → reveal now, view slide
  }
  // mark a task done, then flash-transition to a destination
  function flashTo(dest, task) {
    try {
      const key = `opd:${id}:done`;
      const next = { ...JSON.parse(sessionStorage.getItem(key) || "{}"), [task]: true };
      sessionStorage.setItem(key, JSON.stringify(next));
      setDone(next);
    } catch {}
    bumpQuest();
    setLeaveTo(dest); setLeaving(true);
  }
  // x-ray: jigsaw solved → save radiograph → quiz (shutter) or flash back to the dental room
  function xrayComplete() {
    logFinding(FIND.radiograph); setXrayOpen(false);
    try { sessionStorage.setItem(`opd:${id}:jig`, "1"); } catch {} bumpQuest();
    award(cfgWith(cfg).pts_jigsaw, "jig"); // +points for reassembling the film
    if (xrayQuiz.length) setQuizIntro(true);
    else { revealFinding("Radiograph", data.xray_desc); flashTo(`/play/${id}/room/clinical`, "xray"); } // no quiz → reveal now
  }
  // Start → cut into the first question with a reveal-shutter
  function startQuiz() { setQuizIntro(false); setQuizPhase(true); setCut(true); }
  function quizDone(correct = 0) {
    // points are awarded per correct answer (onCorrect) as you go
    const total = activeTask === "xray" ? xrayQuiz.length : histoQuiz.length;
    try { sessionStorage.setItem(`opd:${id}:q:${activeTask}`, JSON.stringify({ answered: total, correct, total })); } catch {} bumpQuest();
    // MCQ finished → now it's safe to drop the learned interpretation into the Evidence Log
    revealFinding(activeTask === "xray" ? "Radiograph" : "Histopathology", activeTask === "xray" ? data.xray_desc : data.histo_desc);
    setQuizPhase(false);
    if (activeTask === "xray") flashTo(`/play/${id}/room/clinical`, "xray"); // → dental room
    else flashTo(`/play/${id}/diagnosis`, "histo");                          // → final diagnosis
  }
  function complete() {
    const task = activeTask || room;
    let next = done;
    try {
      const key = `opd:${id}:done`;
      next = { ...JSON.parse(sessionStorage.getItem(key) || "{}"), [task]: true };
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {}
    setDone(next);
    bumpQuest();
    setActiveTask(null);
    if (room === "xray") router.push(`/play/${id}/room/clinical`); // x-ray room returns to the dental room
    // clinical & histo happen inside the dental room → stay; the hub scene reappears
  }
  function openFile() { setModal("case"); setFileSeen(true); try { sessionStorage.setItem(`opd:${id}:fileSeen`, "1"); } catch {} }
  function openEvidence() { setEvidenceOpen(true); setEvOpened(true); setEvSeen(evCount); try { sessionStorage.setItem(`opd:${id}:evSeen`, String(evCount)); } catch {} }

  const recordRows = [
    ["Name", data.patient_name],
    ["Age", data.patient_age],
    ["Gender", data.patient_gender],
  ].filter((r) => r[1] != null && r[1] !== "");

  // step-by-step coach (tutorial case only)
  const isTutorial = String(id) === "0";
  const tutReady = fileSeen && evOpened; // tutorial: tools (File + Evidence) seen
  const xrayReady = !isTutorial || (tutReady && questSeen); // tutorial: also open Quests once before X-ray
  const coach = !isTutorial ? "" : (() => {
    if (room === "xray") {
      if (xrayOpen) return xraySolved ? "Nice — the film is complete! Reading it now…" : "Drag each piece onto the board to rebuild the X-ray film.";
      if (quizIntro) return "Now a quick quiz about the X-ray! Press “Start ▸”.";
      if (quizPhase) return "Pick the answer you think is right, then press Confirm.";
      return "Press “Reassemble ▸” to put the X-ray film back together.";
    }
    if (room === "histo") {
      if (matchOpen) return "Drag each term onto its empty box on the slide. Get it right and it locks green; wrong ones bounce back. Label every box to unlock the quiz.";
      if (cwOpen) return "The crossword! Tap a clue and type — each word locks green on its own. Normally you can Skip, but let's solve them all now to learn (you can reopen it later from 🗺 Quests).";
      if (histoOpen) return histoTerminal ? "Drag to inspect the slide, then press “Continue ▸”." : "Drag to inspect the slide up close — press × or “Back to quiz” when you're done.";
      if (quizIntro) return "A quick quiz about the slide is coming up! Press “Start ▸”.";
      if (quizPhase) return !histoViewed
        ? "First, zoom in! Tap the glowing 🔍 “View fullscreen” to inspect the slide — then you can answer."
        : "Now choose your answer (the correct one is highlighted) and press Confirm. You can reopen the crossword anytime from 🗺 Quests.";
      return match ? "Press “View Slide ▸” — first you'll label the key features on the slide." : "Press “View Slide ▸” to begin — you'll get a bonus crossword first.";
    }
    // clinical (dental room)
    if (intro) return "";
    if (showRecord) return "Welcome! 👋 This is the patient's record. Read it, then press “Begin exam ▸” — the timer starts then.";
    if (paper) return "These are the clinical findings. Tap the photo to zoom, then press “File to Evidence ▸”.";
    if (showHub) {
      if (!done.xray) {
        if (!tutReady) return "First, get to know your tools: open 📁 Patient File and 🗒 Evidence Log (top-left, glowing).";
        if (!questSeen) return "Great! Now open your 🗺 Quests (top-left, glowing) — it shows every task, and you can tap a quest to jump there. Then the X-RAY unlocks.";
        return "All set! Now tap the glowing X-RAY button on the door.";
      }
      if (!done.histo) return "X-ray done! Now head to the 🔬 Microscope Lab on the left.";
      return "All evidence collected — off to the final diagnosis!";
    }
    return "";
  })();

  return (
    <main className="opd" style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="room-bg" style={{ backgroundImage: bgCss }} />
      {/* living background (cases with a scene): the painted patient reacts to your progress */}
      {isClinical && <SceneLife id={id} room="clinic" mood={done.histo ? "happy" : done.xray ? "calm" : "worried"} />}
      <div className="flash-out" />
      <AwayWatch id={id} active={started && !isTutorial} />
      <BlockBack />

      {/* TOP-LEFT — Home / File / Evidence / Quests in a frosted dock (row on phones) */}
      <nav className="hud-dock" aria-label="Case tools" style={{ position: "fixed", top: 16, left: 16, zIndex: 70 }}>
        <button className="hud-btn" aria-label="Leave case" title="Home" onClick={() => setModal("leave")}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" /></svg>
          <span className="hud-cap">Home</span>
        </button>
        <span className="hud-divider" />
        <button className={"hud-btn" + (isTutorial && showHub && !done.xray && !tutReady ? " tut-glow" : "")} aria-label={"Patient file" + (fileUnseen ? " (new)" : "")} title="Patient file" onClick={openFile} style={{ position: "relative" }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
          <span className="hud-cap">File</span>
          {fileUnseen && <span className="hud-dot" />}
        </button>
        <button className={"hud-btn" + (isTutorial && showHub && !done.xray && !tutReady ? " tut-glow" : "")} aria-label={"Evidence log" + (historyUnseen ? " (new)" : "")} title="Evidence log" onClick={openEvidence} style={{ position: "relative" }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="6" y="4" width="12" height="16" rx="2" /><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 10h6M9 14h6" /></svg>
          <span className="hud-cap">Evidence</span>
          {historyUnseen && <span className="hud-dot" />}
        </button>
        <span className="hud-divider" />
        <button className={"hud-btn" + (isTutorial && showHub && !done.xray && tutReady && !questSeen ? " tut-glow" : "")} aria-label="Quests" title="Quests" onClick={() => { setQuestOpen(true); setQuestSeen(true); }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
          <span className="hud-cap">Quests</span>
        </button>
      </nav>

      <QuestPanel open={questOpen} onClose={() => setQuestOpen(false)} id={id} data={data} tick={questTick}
        onOpenCrossword={crossword ? () => setCwOpen(true) : null}
        onGo={(sub) => router.push(`/play/${id}/${sub}`)} />

      {/* tutorial — chat bubble pointing at the File/Evidence dock until both are opened */}
      {isTutorial && showHub && !done.xray && !tutReady && (
        <div className="hint-pop" style={{ position: "fixed", top: 98, left: 96, zIndex: 71, maxWidth: 226, background: "#fff", border: "2px solid var(--opd-purple)", borderRadius: 14, padding: "10px 14px", boxShadow: "0 10px 24px rgba(31,95,168,.32)", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13.5, lineHeight: 1.45, color: "var(--opd-ink)", animation: "hint-nudge 1.5s ease-in-out 2" }}>
          <span style={{ position: "absolute", left: -10, top: 22, width: 0, height: 0, borderTop: "9px solid transparent", borderBottom: "9px solid transparent", borderRight: "10px solid var(--opd-purple)" }} />
          <span style={{ position: "absolute", left: -7, top: 23, width: 0, height: 0, borderTop: "8px solid transparent", borderBottom: "8px solid transparent", borderRight: "8px solid #fff" }} />
          <b style={{ color: "var(--opd-purple)" }}>Open these first!</b> Tap the glowing <b>Patient File</b> &amp; <b>Evidence Log</b> to review your clues.
        </div>
      )}

      {/* tutorial — introduce the Quests panel after the tools, before X-ray */}
      {isTutorial && showHub && !done.xray && tutReady && !questSeen && (
        <div className="hint-pop" style={{ position: "fixed", top: 200, left: 96, zIndex: 71, maxWidth: 230, background: "#fff", border: "2px solid var(--opd-purple)", borderRadius: 14, padding: "10px 14px", boxShadow: "0 10px 24px rgba(31,95,168,.32)", fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13.5, lineHeight: 1.45, color: "var(--opd-ink)", animation: "hint-nudge 1.5s ease-in-out 2" }}>
          <span style={{ position: "absolute", left: -10, top: 22, width: 0, height: 0, borderTop: "9px solid transparent", borderBottom: "9px solid transparent", borderRight: "10px solid var(--opd-purple)" }} />
          <span style={{ position: "absolute", left: -7, top: 23, width: 0, height: 0, borderTop: "8px solid transparent", borderBottom: "8px solid transparent", borderRight: "8px solid #fff" }} />
          <b style={{ color: "var(--opd-purple)" }}>Open your Quests!</b> Tap the glowing checklist to see every task — and tap a quest to jump there. Then the X-RAY unlocks.
        </div>
      )}

      {/* MID-LEFT — back "<" to the dental room (x-ray / histo only) */}
      {!isClinical && (
        <button className="hud-back-mid" title="Back to dental room" aria-label="Back to dental room" onClick={() => router.push(`/play/${id}/room/clinical`)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
      )}

      {/* score + timer */}
      <div className="hud-bottom" style={{ position: "fixed", bottom: 22, left: 22, zIndex: 70, display: "flex", gap: 12 }}>
        <CoinCounter value={points} />
        <GameTimer id={id} active={started} />
      </div>

      {/* opening beat — the patient walks into the empty room and says hello (timer not running yet) */}
      {entering && <PatientEntrance id={id} onDone={() => { setEntering(false); setIntro(true); }} />}

      {/* TIME-LIMIT splash — tap anywhere to skip; the timer starts at "Begin exam" */}
      {intro && (
        <div className="opd" role="button" tabIndex={0} aria-label="Continue" onClick={() => setIntro(false)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setIntro(false); }}
          style={{ position: "fixed", inset: 0, zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, cursor: "pointer" }}>
          <div className="teeth-bg" />
          <div className="opd-card" style={{ position: "relative", maxWidth: 380, width: "88%", padding: "34px 28px", textAlign: "center", animation: "opd-pop .3s ease-out both" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
              <span style={{ width: 92, height: 92, borderRadius: "50%", background: "linear-gradient(180deg,#eaf4ff,#d3e8fb)", border: "3px solid var(--opd-line)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 20px rgba(31,95,168,.22)" }}>
                <svg width="52" height="52" viewBox="0 0 48 48" fill="none" stroke="var(--opd-purple)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 4h12" />
                  <circle cx="24" cy="26" r="16" />
                  <g style={{ transformOrigin: "24px 26px", animation: "clock-wiggle .7s ease-in-out 2" }}>
                    <line x1="24" y1="26" x2="24" y2="14" />
                  </g>
                  <line x1="24" y1="26" x2="31" y2="30" stroke="var(--opd-purple-l)" />
                </svg>
              </span>
            </div>
            <h2 style={{ fontSize: 27, color: "var(--opd-purple)", marginBottom: 6 }}>TIME LIMIT</h2>
            <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-muted)", fontSize: 15, lineHeight: 1.5 }}>You have <b style={{ color: "var(--opd-amber-text)" }}>{CASE_MINUTES}:00</b> to solve this case.<br />Read the patient record first — the timer starts when you begin the exam.</p>
            <p style={{ fontSize: 12.5, color: "var(--opd-muted)", marginTop: 12 }}>Tap to continue</p>
          </div>
        </div>
      )}

      {/* STEP 1 — patient record (blue board), shown first in the dental room; ▸ begins the exam */}
      {showRecord && (
        <Overlay label="Patient record" z={1000}>
          <PatientRecord id={id} data={data} history={history} onNext={beginExam} highlight={isTutorial} cardStyle={{ animation: introAnim }}
            note={`Timer ${CASE_MINUTES}:00 starts when you begin`} />
        </Overlay>
      )}

      {/* DENTAL-ROOM HUB — point-and-click hotspots after the clinical exam */}
      {showHub && (() => {
        const goXray = () => router.push(`/play/${id}/room/xray`);
        const goHisto = () => { if (!done.xray) setModal("locked"); else if (!done.histo) router.push(`/play/${id}/room/histo`); };
        const xrayOff = done.xray || (isTutorial && !xrayReady);
        const px = coverPoint(HOTSPOT.xray, bgSize, view.w, view.h);
        const ph = coverPoint(HOTSPOT.histo, bgSize, view.w, view.h);
        // narrow / portrait screens crop the doors off → plain labelled buttons instead
        const useBar = view.w > 0 && (view.w < 700 || !px.ok || !ph.ok);
        if (useBar) return (
          <div className="room-actions">
            <button className={"opd-btn " + (!xrayOff ? "btn-play" : "btn-2")} onClick={goXray} disabled={xrayOff} style={{ opacity: xrayOff && !done.xray ? 0.5 : 1 }}>
              {done.xray ? <span style={{ width: 20, height: 20, display: "inline-flex" }}>{ICON.check}</span> : <span style={{ width: 20, height: 20, display: "inline-flex" }}>{ICON.xray}</span>}
              {done.xray ? "X-Ray done" : "X-Ray Room"}
            </button>
            <button className={"opd-btn " + (done.xray && !done.histo ? "btn-play" : "btn-2")} onClick={goHisto} disabled={done.histo} aria-disabled={!done.xray}>
              <span style={{ width: 20, height: 20, display: "inline-flex" }}>{done.histo ? ICON.check : !done.xray ? ICON.lock : ICON.histo}</span>
              Microscope Lab
            </button>
          </div>
        );
        return (
          <>
            {/* X-Ray hotspot (icon = tooth.png) — on the X-RAY door */}
            <button className="hotspot" aria-label={done.xray ? "X-Ray Room (done)" : "X-Ray Room"} style={{ left: px.left, top: px.top, opacity: isTutorial && !xrayReady && !done.xray ? 0.5 : 1 }} onClick={goXray} disabled={xrayOff}>
              {!done.xray && (!isTutorial || xrayReady) && <span className="hs-bubble">Tap here!</span>}
              <span className={`hs-ring${done.xray ? " done" : ""}`} style={isTutorial && !xrayReady && !done.xray ? { animation: "none" } : undefined}>{done.xray ? ICON.check : <img src="/tooth.png" alt="" width={36} height={36} style={{ objectFit: "contain" }} />}</span>
              <span className="hs-label">X-Ray Room</span>
            </button>

            {/* Microscope Lab hotspot — its own room now; locked until x-ray is done */}
            <button className={`hotspot${!done.xray ? " locked" : ""}`} aria-label={done.histo ? "Microscope Lab (done)" : !done.xray ? "Microscope Lab (locked)" : "Microscope Lab"}
              style={{ left: ph.left, top: ph.top }} onClick={goHisto} disabled={done.histo}>
              {done.xray && !done.histo && <span className="hs-bubble">Tap here!</span>}
              <span className={`hs-ring${done.histo ? " done" : !done.xray ? " locked" : ""}`}>
                {done.histo ? ICON.check : !done.xray ? ICON.lock : ICON.histo}
              </span>
              <span className="hs-label">Microscope Lab</span>
            </button>
          </>
        );
      })()}

      {/* idle — action card (x-ray / histo only) */}
      {idle && (
        <div className="opd-card" style={{ position: "relative", zIndex: 5, maxWidth: 420, width: "88%", padding: "30px 28px", textAlign: "center", border: "3px solid var(--opd-line)" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
            <span style={{ width: 70, height: 70, borderRadius: 18, background: "linear-gradient(180deg,#eaf4ff,#d3e8fb)", border: "2px solid var(--opd-line)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 16px rgba(31,95,168,.18)" }}>
              {room === "histo" ? (
                <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="var(--opd-purple)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h4M11 3v5M11 8l-3 6a4 4 0 0 0 8 0l-3-6M5 21h14M9 18l-2 3M15 18l2 3" /></svg>
              ) : (
                <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="var(--opd-purple)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3h4a1 1 0 0 1 1 1 2 2 0 1 0 0 4 1 1 0 0 1-1 1v3a1 1 0 0 0 1 1 2 2 0 1 1 0 4 1 1 0 0 0-1 1H6a1 1 0 0 1-1-1v-4a1 1 0 0 0-1-1 2 2 0 1 1 0-4 1 1 0 0 0 1-1V4a1 1 0 0 1 1-1z" /></svg>
              )}
            </span>
          </div>
          <h2 style={{ fontSize: 28, color: "var(--opd-purple)", marginBottom: 8 }}>{info.title}</h2>
          <p style={{ color: "var(--opd-muted)", fontSize: 15, marginBottom: 24, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{info.desc}</p>
          <button className={"opd-btn btn-play" + (isTutorial ? " tut-glow" : "")} style={{ width: "auto", padding: "14px 34px", fontSize: 20, margin: "0 auto" }} onClick={startAction}>{info.action}</button>
        </div>
      )}

      {/* xray jigsaw popup — green scan + COMPLETE inside, then auto-continues */}
      {xrayOpen && (
        <Overlay label="Reassemble the X-ray" z={60} onClose={xraySolved ? undefined : () => setXrayOpen(false)}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, width: "100%" }}>
            {!xraySolved && <CloseButton onClick={() => setXrayOpen(false)} style={{ position: "fixed", top: 16, right: 16 }} />}
            <XrayJigsaw imgUrl={xrayImg} onSolved={() => { setXraySolved(true); xrayComplete(); }} />
            {!xraySolved && <div className="opd-hint" style={{ textAlign: "center" }}>Drag a piece onto the board — or tap a piece, then tap its spot.</div>}
          </div>
        </Overlay>
      )}

      {/* histo crossword — shown before the quiz (skippable; tutorial must solve), resumable via Quests */}
      <CrosswordOverlay open={cwOpen} id={id} data={crossword} isTutorial={isTutorial}
        firstStep={cwFirst} allowSkip={!isTutorial}
        wordPts={crossword ? cfgWith(cfg).pts_crossword / crossword.entries.length : 0}
        onContinue={() => { setCwOpen(false); setCwFirst(false); enterHistoQuiz(); }}
        onClose={() => { setCwOpen(false); setCwFirst(false); }}
        onPoints={(v) => setPoints(v)} onChange={bumpQuest} />

      {/* histo labeling game — gated: label every box before the quiz (replaces the crossword) */}
      <HistoMatchOverlay open={matchOpen} id={id} image={histoImg} data={match} isTutorial={isTutorial}
        boxPts={match ? cfgWith(cfg).pts_crossword / match.boxes.length : 0}
        onContinue={() => { setMatchOpen(false); enterHistoQuiz(); }}
        onPoints={(v) => setPoints(v)} onChange={bumpQuest} />

      {/* full-screen microscope — opened ON DEMAND from the quiz; close to go back */}
      {histoOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 80, background: "#000", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", animation: "opd-fade .2s ease both" }}>
          <HistoViewer imgUrl={histoImg} size={scopeSize} dark />

          {/* title */}
          <div style={{ position: "absolute", top: 24, left: 0, right: 0, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 9, color: "#fff", fontSize: 18, letterSpacing: 1, background: "rgba(0,0,0,.45)", padding: "8px 18px", borderRadius: 22 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h4M11 3v5M11 8l-3 6a4 4 0 0 0 8 0l-3-6M5 21h14M9 18l-2 3M15 18l2 3" /></svg>
              HISTOPATHOLOGY SLIDE
            </span>
          </div>

          {/* terminal (no quiz) → Continue to diagnosis; otherwise → back to quiz */}
          <div style={{ position: "absolute", bottom: 30, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
            {histoTerminal ? (
              <button className={"opd-btn btn-play" + (isTutorial ? " tut-glow" : "")} style={{ width: "auto", padding: "13px 38px", fontSize: 19, margin: 0 }} onClick={() => { setHistoOpen(false); flashTo(`/play/${id}/diagnosis`, "histo"); }}>Continue ▸</button>
            ) : (
              <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 38px", fontSize: 19, margin: 0 }} onClick={() => { setHistoOpen(false); setHistoViewed(true); }}>◂ Back to quiz</button>
            )}
          </div>
          {!histoTerminal && (
            <CloseButton onClick={() => { setHistoOpen(false); setHistoViewed(true); }} style={{ top: 16, right: 16 }} />
          )}
        </div>
      )}

      {/* lab-interpretation intro — sits on the room background (no teeth bg); Start cuts into the quiz */}
      {quizIntro && (
        <Overlay label="Lab interpretation" z={50}>
          <div className="opd-card" style={{ position: "relative", maxWidth: 420, width: "88%", padding: "32px 28px", textAlign: "center", border: "3px solid var(--opd-line)", animation: "opd-pop .3s ease-out both" }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
              <span style={{ width: 64, height: 64, borderRadius: 16, background: "linear-gradient(180deg,#5fb0ee,#2f86d6)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 20px rgba(47,134,214,.4)" }}>
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 3v5l-4 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-4-9V3" /></svg>
              </span>
            </div>
            <h2 style={{ fontSize: 26, color: "var(--opd-purple)", marginBottom: 6 }}>LAB INTERPRETATION</h2>
            <p style={{ color: "var(--opd-muted)", fontSize: 15, marginBottom: 22, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>Answer {activeQuiz.length} question{activeQuiz.length > 1 ? "s" : ""} about the {activeTask === "xray" ? "radiograph" : "slide"}. The written interpretation is added to your Evidence Log afterwards.</p>
            <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 36px", fontSize: 19, margin: "0 auto" }} onClick={startQuiz}>Start ▸</button>
          </div>
        </Overlay>
      )}

      {/* quiz — specimen on the left (x-ray film / histo microscope), questions on the right, over the room bg */}
      {quizPhase && (
        <div className="lab-split">
          <div className="specimen">
            <span className="specimen-cap">
              {activeTask === "xray" ? (
                <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 3v18M16 3v18M4 9h16M4 15h16" /></svg> RADIOGRAPH</>
              ) : (
                <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h4M11 3v5M11 8l-3 6a4 4 0 0 0 8 0l-3-6M5 21h14" /></svg> HISTOPATHOLOGY</>
              )}
            </span>
            {activeTask === "xray" ? (
              <div className="xray-film"><img src={xrayImg} alt="radiograph" onError={(e) => { e.currentTarget.style.display = "none"; }} /></div>
            ) : (
              <>
                <HistoViewer imgUrl={histoImg} size={300} gray />
                <button onClick={() => setHistoOpen(true)} className={(histoViewed ? "" : "zoom-lure") + (isTutorial && !histoViewed ? " tut-glow" : "")} style={{ width: "auto", padding: "11px 22px", fontSize: 15, display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", color: "#5a3a00", background: "linear-gradient(180deg,#ffd76a,var(--opd-amber))", border: "2px solid #fff", borderRadius: 14, fontFamily: "inherit", letterSpacing: 0.3 }}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M11 8v6M8 11h6" /></svg>
                  View fullscreen
                </button>
              </>
            )}
          </div>
          <div className="quizcol">
            <Quiz inline questions={activeQuiz} onDone={quizDone} highlight={isTutorial} reviewKey={`opd:${id}:rev:${activeTask}`}
              lockConfirm={isTutorial && activeTask === "histo" && !histoViewed}
              lockHint={isTutorial && activeTask === "histo" && !histoViewed ? "Zoom into the slide first — tap “View fullscreen”." : ""}
              onCorrect={(qi) => { const w = cfgWith(cfg); award((activeTask === "xray" ? w.pts_xray_quiz : w.pts_histo_quiz) / (activeQuiz.length || 1), `q:${activeTask}:${qi}`); }}
              onProgress={(p) => { try { sessionStorage.setItem(`opd:${id}:q:${activeTask}`, JSON.stringify({ answered: p.answered, correct: p.correct, total: p.total })); } catch {} bumpQuest(); }} />
          </div>
        </div>
      )}

      {/* reveal shutter — closed first (hides the quiz mounting), then slides open: a clean "cut" into Q1 */}
      {cut && (
        <div className="shutter reveal">
          <div className="pane top" />
          <div className="pane bottom" onAnimationEnd={() => setCut(false)} />
        </div>
      )}

      {/* leaving — flash to the next destination (dental room / diagnosis) */}
      {leaving && <div className="flash-in" onAnimationEnd={() => leaveTo && router.push(leaveTo)} />}

      {/* finding paper → flies into evidence (above the HUD so Home/File/Evidence blur out too) */}
      {paper && (
        <Overlay label={paper.label} z={200}>
          {paper.label === "Clinical Examination" ? (
            /* clinical report — same blue board as the patient record (stacks on phones) */
            <div
              className={"rec-board" + (flying ? " paper-fly" : "")}
              onAnimationEnd={(e) => { if (flying && e.target === e.currentTarget) { setPaper(null); setFlying(false); complete(); } }}
              style={{ animation: flying ? undefined : introAnim }}
            >
              {/* clinical photo — tap to see it full size */}
              <div className="rec-photo">
                <button type="button" onClick={() => paper.img && setZoomImg(paper.img)} aria-label="Zoom clinical photo"
                  style={{ position: "relative", width: "88%", maxWidth: 240, background: "#fff", padding: "11px 11px 28px", borderRadius: 6, border: "none", cursor: "zoom-in", boxShadow: "0 14px 30px rgba(18,42,72,.32)" }}>
                  <span style={{ position: "absolute", top: -11, left: "50%", transform: "translateX(-50%)", width: 86, height: 24, background: "rgba(150,200,235,.55)", border: "1px solid rgba(255,255,255,.6)", boxShadow: "0 2px 5px rgba(0,0,0,.12)" }} />
                  <span style={{ position: "relative", display: "block", aspectRatio: "4 / 5", borderRadius: 3, overflow: "hidden", background: "linear-gradient(180deg,#cfe6f7,#a9d0ee)" }}>
                    {paper.img && <img src={paper.img} alt="Clinical photo" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                  </span>
                  <span style={{ position: "absolute", left: 0, right: 0, bottom: 6, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, fontSize: 12, color: "var(--opd-purple-d)" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M11 8v6M8 11h6" /></svg>
                    Tap to zoom
                  </span>
                </button>
              </div>
              {/* findings (only the text scrolls; the actions stay visible) */}
              <div className="rec-body">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "var(--opd-purple-d)", letterSpacing: 0.5, marginBottom: 12 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>
                  CLINICAL EXAMINATION
                </span>
                <div className="rec-scroll" style={{ background: "#fff", borderRadius: 12, padding: "13px 16px", border: "1px solid var(--opd-line)", borderLeft: "4px solid var(--opd-purple-l)", boxShadow: "0 3px 9px rgba(31,95,168,.08)", fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-ink)", fontSize: 15, lineHeight: 1.6 }}>{paper.text || "—"}</div>
                {!flying && (
                  <div className="rec-foot" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                    <button type="button" className="opd-btn btn-2" onClick={() => { setPaper(null); setRecordSeen(false); }} style={{ width: "auto", fontSize: 15, padding: "10px 16px", margin: 0 }}>
                      <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
                      Record
                    </button>
                    <button type="button" className={"opd-btn btn-play" + (isTutorial ? " tut-glow" : "")} onClick={() => setFlying(true)} style={{ width: "auto", fontSize: 18, padding: "11px 24px", margin: 0 }}>
                      File to Evidence
                      <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* radiograph / histopathology — standard report card */
            <div
              className={flying ? "paper-fly" : ""}
              onAnimationEnd={() => { if (flying) { setPaper(null); setFlying(false); complete(); } }}
              style={{ background: "#fff", borderRadius: 16, border: "2px solid var(--opd-line)", boxShadow: "0 22px 55px rgba(0,0,0,.35)", maxWidth: 480, width: "90%", maxHeight: "86vh", overflow: "hidden", display: "flex", flexDirection: "column" }}
            >
              <div style={{ background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", padding: "12px 18px", display: "flex", alignItems: "center", gap: 9 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
                <span style={{ letterSpacing: 1, fontSize: 15 }}>{String(paper.label).toUpperCase()} REPORT</span>
              </div>
              <div style={{ padding: 18, overflowY: "auto" }}>
                {paper.img && <img src={paper.img} alt={paper.label} onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ width: "100%", borderRadius: 10, marginBottom: 12, border: "1px solid var(--opd-line)" }} />}
                <p style={{ color: "#5a4a66", fontSize: 14, lineHeight: 1.55, textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{paper.text || "—"}</p>
              </div>
              {!flying && (
                <div style={{ padding: "0 18px 18px", textAlign: "center" }}>
                  <button className="opd-btn btn-play" style={{ width: "auto", padding: "12px 32px", fontSize: 18, margin: "0 auto" }} onClick={() => setFlying(true)}>Collect ▸</button>
                </div>
              )}
            </div>
          )}
        </Overlay>
      )}

      {/* clinical photo, full size */}
      {zoomImg && (
        <Overlay label="Clinical photo" z={260} onClose={() => setZoomImg(null)}>
          <CloseButton onClick={() => setZoomImg(null)} style={{ position: "fixed", top: 16, right: 16 }} />
          <img src={zoomImg} alt="Clinical photo, full size" style={{ maxWidth: "100%", maxHeight: "calc(100dvh - 40px)", borderRadius: 12, border: "4px solid #fff", boxShadow: "0 20px 50px rgba(0,0,0,.45)", background: "#fff" }} />
        </Overlay>
      )}

      {/* patient file — same blue board */}
      {modal === "case" && (
        <Overlay label="Patient record" z={1000} onClose={() => setModal(null)}>
          <PatientRecord id={id} data={data} history={history} onClose={() => setModal(null)} cardStyle={{ animation: "opd-pop .22s ease-out both" }} />
        </Overlay>
      )}

      <Modal open={modal === "locked"} onClose={() => setModal(null)} size="sm" title="Locked"
        footer={<button style={modalBtn.primary} onClick={() => setModal(null)}>Got it</button>}>
        Complete the <b style={{ color: "var(--opd-purple-d)" }}>X-Ray</b> first to unlock the microscope.
      </Modal>

      <Modal open={modal === "leave"} onClose={() => setModal(null)} size="sm" title="Leave Case?"
        footer={<><button style={modalBtn.ghost} onClick={() => setModal(null)}>Stay</button><button style={modalBtn.primary} onClick={() => { clearRun(id); router.push("/stages"); }}>Leave</button></>}>
        Your progress in this case will not be saved.
      </Modal>

      <EvidenceLog id={id} open={evidenceOpen} onClose={() => setEvidenceOpen(false)} />

      {/* tutorial coach — bold step-by-step guidance (case 0 only); moves to top when a popup has bottom buttons */}
      {isTutorial && coach && (
        <div className={"coach-wrap" + (histoOpen || cwOpen || matchOpen || quizPhase || quizIntro ? " top" : "")} role="status" aria-live="polite" style={{ position: "fixed", left: "50%", ...(histoOpen || cwOpen || matchOpen || quizPhase || quizIntro ? { top: 16, alignItems: "flex-start" } : { bottom: 24, alignItems: "flex-end" }), transform: "translateX(-50%)", zIndex: 1500, display: "flex", gap: 12, width: "min(94vw, 660px)", pointerEvents: "none" }}>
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
