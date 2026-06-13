"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import LoadingScreen from "@/components/ui/LoadingScreen";
import GameTimer from "@/components/ui/GameTimer";
import ToothMascot from "@/components/ui/ToothMascot";
import DialogueBox from "@/components/ui/DialogueBox";
import Modal, { modalBtn } from "@/components/ui/Modal";
import EvidenceLog from "@/components/ui/EvidenceLog";
import XrayJigsaw from "@/components/game/XrayJigsaw";
import HistoViewer from "@/components/game/HistoViewer";
import Quiz from "@/components/game/Quiz";

const ROOM = {
  clinical: { title: "DENTAL ROOM", intro: "Go ahead, doctor — please take a look.", action: "Examine ▸" },
  xray: { title: "X-RAY ROOM", intro: "Alright doctor — let's take the X-ray and look at the film.", action: "View X-Ray ▸" },
  histo: { title: "HISTOLOGY LAB", intro: "Let's check the slides under the microscope.", action: "Start ▸" },
};

export default function Room() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { id, room } = useParams();
  const [data, setData] = useState(null);
  const [examined, setExamined] = useState(false);
  const [xrayOpen, setXrayOpen] = useState(false);
  const [xraySolved, setXraySolved] = useState(false);
  const [histoOpen, setHistoOpen] = useState(false);
  const [taskDone, setTaskDone] = useState(false);
  const [quizPhase, setQuizPhase] = useState(false);
  const [mode, setMode] = useState("a");
  const [paper, setPaper] = useState(null);
  const [flying, setFlying] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [evCount, setEvCount] = useState(0);
  const [evSeen, setEvSeen] = useState(0);
  const [fileSeen, setFileSeen] = useState(true);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    supabase.from("cases").select("clinical_desc, histo_desc, xray_desc, patient_name, patient_age, patient_gender, chief_complaint, xray_quiz, histo_quiz").eq("id", id).single().then(({ data }) => setData(data || {}));
  }, [user, id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const a = JSON.parse(sessionStorage.getItem(`opd:${id}:asked`) || "[]");
      const f = JSON.parse(sessionStorage.getItem(`opd:${id}:findings`) || "[]");
      setEvCount(a.length + f.length);
      setEvSeen(Number(sessionStorage.getItem(`opd:${id}:evSeen`)) || 0);
      setFileSeen(sessionStorage.getItem(`opd:${id}:fileSeen`) === "1");
      setMode(sessionStorage.getItem(`opd:${id}:mode`) === "b" ? "b" : "a");
    } catch {}
  }, [id]);

  if (loading || !user || !data) return <LoadingScreen />;

  const info = ROOM[room];
  if (!info) { router.replace(`/play/${id}/clinic`); return <LoadingScreen />; }

  const bg = `/bg/room-${room}.png`;
  const patientName = data.patient_name || "Patient";
  const clinicalImg = supabase.storage.from("image").getPublicUrl(`clinical/${id}_clinical.png`).data.publicUrl;
  const xrayImg = supabase.storage.from("image").getPublicUrl(`xray/${id}_xray.png`).data.publicUrl;
  const histoImg = supabase.storage.from("image").getPublicUrl(`histo/${id}_histo.png`).data.publicUrl;
  const xrayQuiz = Array.isArray(data.xray_quiz) ? data.xray_quiz : [];
  const histoQuiz = Array.isArray(data.histo_quiz) ? data.histo_quiz : [];
  const fileUnseen = !fileSeen;
  const historyUnseen = evCount > evSeen;

  // shared game popup styles (purple box, white border)
  const gamePanel = { background: "linear-gradient(160deg,#9c2fbf,#560172)", border: "6px solid #fff", borderRadius: 26, boxShadow: "0 22px 55px rgba(50,1,80,.55)", padding: 22, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, maxWidth: 540, width: "92%", maxHeight: "90vh", overflowY: "auto" };
  const descBox = { background: "rgba(0,0,0,.28)", borderRadius: 14, padding: "12px 14px", color: "#f3e9fa", fontSize: 14, lineHeight: 1.55, textAlign: "left", maxHeight: "26vh", overflowY: "auto", width: "100%" };
  const popTitle = { color: "#fff", fontSize: 22, letterSpacing: 1, textShadow: "0 2px 4px rgba(0,0,0,.35)" };
  const overlay = { position: "fixed", inset: 0, zIndex: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, background: "rgba(40,28,55,.6)", backdropFilter: "blur(3px)", padding: 16 };
  const closeBtn = { position: "fixed", top: 22, right: 22, width: 44, height: 44, borderRadius: 12, border: "none", background: "#fff", color: "var(--opd-purple)", fontSize: 22, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.25)", zIndex: 61 };

  function backToClinic() { router.push(`/play/${id}/clinic`); }
  function complete() {
    try {
      const key = `opd:${id}:done`;
      const d = JSON.parse(sessionStorage.getItem(key) || "{}");
      d[room] = true;
      sessionStorage.setItem(key, JSON.stringify(d));
    } catch {}
    backToClinic();
  }
  function examineDone() {
    try {
      const key = `opd:${id}:findings`;
      const arr = JSON.parse(sessionStorage.getItem(key) || "[]");
      if (!arr.find((f) => f.label === "Clinical Examination")) {
        arr.push({ label: "Clinical Examination", text: data.clinical_desc || "", img: clinicalImg });
        sessionStorage.setItem(key, JSON.stringify(arr));
      }
    } catch {}
    setEvCount((c) => c + 1);
    setExamined(false);
    if (mode === "b") setPaper({ label: "Clinical Examination", text: data.clinical_desc || "", img: clinicalImg });
    else setTaskDone(true);
  }
  function startAction() {
    if (room === "clinical") setExamined(true);
    else if (room === "xray") { setXraySolved(false); setXrayOpen(true); }
    else setHistoOpen(true);
  }
  function xrayDone() {
    try {
      const key = `opd:${id}:findings`;
      const arr = JSON.parse(sessionStorage.getItem(key) || "[]");
      if (!arr.find((f) => f.label === "Radiograph")) {
        arr.push({ label: "Radiograph", text: data.xray_desc || "", img: xrayImg });
        sessionStorage.setItem(key, JSON.stringify(arr));
      }
    } catch {}
    setEvCount((c) => c + 1);
    setXrayOpen(false);
    if (mode === "b") setPaper({ label: "Radiograph", text: data.xray_desc || "", img: xrayImg });
    else if (xrayQuiz.length) setQuizPhase(true);
    else setTaskDone(true);
  }
  function histoDone() {
    try {
      const key = `opd:${id}:findings`;
      const arr = JSON.parse(sessionStorage.getItem(key) || "[]");
      if (!arr.find((f) => f.label === "Histopathology")) {
        arr.push({ label: "Histopathology", text: data.histo_desc || "", img: histoImg });
        sessionStorage.setItem(key, JSON.stringify(arr));
      }
    } catch {}
    setEvCount((c) => c + 1);
    setHistoOpen(false);
    if (mode === "b") setPaper({ label: "Histopathology", text: data.histo_desc || "", img: histoImg });
    else if (histoQuiz.length) setQuizPhase(true);
    else setTaskDone(true);
  }
  function openFile() { setModal("case"); setFileSeen(true); try { sessionStorage.setItem(`opd:${id}:fileSeen`, "1"); } catch {} }
  function openEvidence() { setEvidenceOpen(true); setEvSeen(evCount); try { sessionStorage.setItem(`opd:${id}:evSeen`, String(evCount)); } catch {} }

  return (
    <main className="opd" style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="clinic-backdrop" style={{ backgroundImage: `url(${bg})` }} />
      <div className="clinic-scene" style={{ backgroundImage: `url(${bg})`, zIndex: 1 }} />
      <div className="flash-out" />

      {/* HUD — vertical: back '<' / File / Evidence */}
      <div style={{ position: "fixed", top: 22, left: 22, zIndex: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <button className="hud-btn" title="Back to clinic" onClick={backToClinic}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <button className="hud-btn" title="Case file" onClick={openFile} style={{ position: "relative" }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
          {fileUnseen && <span className="hud-dot" />}
        </button>
        <button className="hud-btn" title="Evidence log" onClick={openEvidence} style={{ position: "relative" }}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="4" width="12" height="16" rx="2" /><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 10h6M9 14h6" /></svg>
          {historyUnseen && <span className="hud-dot" />}
        </button>
      </div>

      {/* score + timer */}
      <div style={{ position: "fixed", bottom: 22, left: 22, zIndex: 20, display: "flex", gap: 12 }}>
        <div className="hud-score">
          <span className="coin"><svg viewBox="0 0 100 100"><path d="M50 8 C30 8 16 20 16 40 C16 55 20 70 26 86 C29 95 36 96 39 88 C42 80 44 70 50 70 C56 70 58 80 61 88 C64 96 71 95 74 86 C80 70 84 55 84 40 C84 20 70 8 50 8 Z" fill="#fff" /></svg></span>
          <span className="meta"><span className="num">0</span><span className="lbl">POINTS</span></span>
        </div>
        <GameTimer id={id} active={true} />
      </div>

      {/* quiz phase — Ms. Prae */}
      {quizPhase && (
        <Quiz
          questions={room === "xray" ? xrayQuiz : histoQuiz}
          onDone={() => { setQuizPhase(false); setTaskDone(true); }}
        />
      )}

      {/* task phase — patient (not in histo) + dialogue + action / next */}
      {!quizPhase && (
        <>
          {room !== "histo" && (
            <div className="patient-enter" style={{ position: "fixed", bottom: "24vh", left: "50%", zIndex: 25 }}>
              <ToothMascot type="incisor" size={160} />
            </div>
          )}
          <DialogueBox speaker={room === "histo" ? null : patientName}>
            {taskDone ? (room === "histo" ? "Slides reviewed. Where to next?" : "All done here, doctor. Where to next?") : info.intro}
          </DialogueBox>
          <div className="qpanel">
            {taskDone ? (
              <button className="qbar begin" onClick={complete}>Next ▸</button>
            ) : (
              <button className="qbar begin" onClick={startAction}>{info.action}</button>
            )}
          </div>
        </>
      )}

      {/* clinical finding popup (purple game box) */}
      {examined && (
        <div style={overlay}>
          <button style={closeBtn} title="Close" onClick={() => setExamined(false)}>×</button>
          <div style={gamePanel}>
            <div style={popTitle}>CLINICAL FINDING</div>
            <img src={clinicalImg} alt="Clinical view" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ width: "100%", borderRadius: 14, border: "3px solid #fff" }} />
            <div style={descBox}>{data.clinical_desc || "No clinical description available."}</div>
            <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 19 }} onClick={examineDone}>Done ▸</button>
          </div>
        </div>
      )}

      {/* xray jigsaw popup */}
      {xrayOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, background: "rgba(40,28,55,.55)", backdropFilter: "blur(3px)" }}>
          <button onClick={() => setXrayOpen(false)} title="Close" style={{ position: "fixed", top: 22, right: 22, width: 44, height: 44, borderRadius: 12, border: "none", background: "#fff", color: "var(--opd-purple)", fontSize: 22, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.25)" }}>×</button>
          <XrayJigsaw imgUrl={xrayImg} onSolved={() => setXraySolved(true)} />
          {xraySolved ? (
            <button className="opd-btn btn-play" style={{ width: "auto", padding: "14px 36px", fontSize: 20 }} onClick={xrayDone}>Complete ▸</button>
          ) : (
            <div className="opd-hint">Tap a tilted piece to rotate it, then drag pieces onto the board.</div>
          )}
        </div>
      )}

      {/* histo slide viewer popup (purple game box) */}
      {histoOpen && (
        <div style={overlay}>
          <button style={closeBtn} title="Close" onClick={() => setHistoOpen(false)}>×</button>
          <div style={gamePanel}>
            <div style={popTitle}>MICROSCOPE</div>
            <HistoViewer imgUrl={histoImg} />
            <div style={descBox}>
              <span style={{ fontSize: 11, letterSpacing: 1, color: "#ffd9a8" }}>HISTOPATHOLOGY</span>
              <div style={{ marginTop: 6 }}>{data.histo_desc || "No histopathology description available."}</div>
            </div>
            <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 19 }} onClick={histoDone}>Done ▸</button>
          </div>
        </div>
      )}

      {/* Mode B — finding paper that flies into the evidence log */}
      {paper && (
        <div style={overlay}>
          <div
            className={flying ? "paper-fly" : ""}
            onAnimationEnd={() => { if (flying) { setPaper(null); setFlying(false); setTaskDone(true); } }}
            style={{ background: "#fff", borderRadius: 16, border: "2px solid var(--opd-line)", boxShadow: "0 22px 55px rgba(0,0,0,.35)", maxWidth: 480, width: "90%", maxHeight: "86vh", overflow: "hidden", display: "flex", flexDirection: "column" }}
          >
            <div style={{ background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", padding: "12px 18px", display: "flex", alignItems: "center", gap: 9 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
              <span style={{ letterSpacing: 1, fontSize: 15 }}>{String(paper.label).toUpperCase()} REPORT</span>
            </div>
            <div style={{ padding: 18, overflowY: "auto" }}>
              {paper.img && <img src={paper.img} alt={paper.label} onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ width: "100%", borderRadius: 10, marginBottom: 12, border: "1px solid var(--opd-line)" }} />}
              <p style={{ color: "#5a4a66", fontSize: 14, lineHeight: 1.55, textAlign: "left" }}>{paper.text || "—"}</p>
            </div>
            {!flying && (
              <div style={{ padding: "0 18px 18px", textAlign: "center" }}>
                <button className="opd-btn btn-play" style={{ width: "auto", padding: "12px 32px", fontSize: 18, margin: "0 auto" }} onClick={() => setFlying(true)}>Collect ▸</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* case file */}
      <Modal open={modal === "case"} onClose={() => setModal(null)} title={`Case ${id}`} size="md">
        <div style={{ textAlign: "left" }}>
          <b>{[data.patient_name, data.patient_age, data.patient_gender].filter(Boolean).join(" · ")}</b>
          <p style={{ marginTop: 8 }}>Chief complaint: {data.chief_complaint || "—"}</p>
        </div>
      </Modal>

      <EvidenceLog id={id} open={evidenceOpen} onClose={() => setEvidenceOpen(false)} />
    </main>
  );
}
