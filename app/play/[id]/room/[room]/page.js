"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import Modal from "@/components/ui/Modal";
import LoadingScreen from "@/components/ui/LoadingScreen";
import GameTimer from "@/components/ui/GameTimer";
import EvidenceLog from "@/components/ui/EvidenceLog";
import XrayJigsaw from "@/components/game/XrayJigsaw";
import HistoViewer from "@/components/game/HistoViewer";
import Quiz from "@/components/game/Quiz";

const ROOM = {
  clinical: { title: "DENTAL ROOM", desc: "Examine the patient to collect clinical findings.", action: "Examine ▸" },
  xray: { title: "X-RAY ROOM", desc: "Reassemble the radiograph to read the film.", action: "View X-Ray ▸" },
  histo: { title: "HISTOLOGY LAB", desc: "Review the slide under the microscope.", action: "View Slide ▸" },
};

export default function Room() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { id, room } = useParams();
  const [data, setData] = useState(null);
  const [xrayOpen, setXrayOpen] = useState(false);
  const [xraySolved, setXraySolved] = useState(false);
  const [histoOpen, setHistoOpen] = useState(false);
  const [quizPhase, setQuizPhase] = useState(false);
  const [paper, setPaper] = useState(null);
  const [pending, setPending] = useState(null);
  const [flying, setFlying] = useState(false);
  const [taskDone, setTaskDone] = useState(false);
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
    supabase.from("cases").select("clinical_desc, histo_desc, xray_desc, patient_name, patient_age, patient_gender, chief_complaint, history, xray_quiz, histo_quiz").eq("id", id).single().then(({ data }) => setData(data || {}));
  }, [user, id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const a = JSON.parse(sessionStorage.getItem(`opd:${id}:findings`) || "[]");
      setEvCount(a.length);
      setEvSeen(Number(sessionStorage.getItem(`opd:${id}:evSeen`)) || 0);
      setFileSeen(sessionStorage.getItem(`opd:${id}:fileSeen`) === "1");
    } catch {}
  }, [id]);

  if (loading || !user || !data) return <LoadingScreen />;

  const info = ROOM[room];
  if (!info) { router.replace(`/play/${id}/clinic`); return <LoadingScreen />; }

  const clinicalImg = supabase.storage.from("image").getPublicUrl(`clinical/${id}_clinical.png`).data.publicUrl;
  const xrayImg = supabase.storage.from("image").getPublicUrl(`xray/${id}_xray.png`).data.publicUrl;
  const histoImg = supabase.storage.from("image").getPublicUrl(`histo/${id}_histo.png`).data.publicUrl;
  const xrayQuiz = Array.isArray(data.xray_quiz) ? data.xray_quiz : [];
  const histoQuiz = Array.isArray(data.histo_quiz) ? data.histo_quiz : [];
  const history = Array.isArray(data.history) ? data.history : [];
  const fileUnseen = !fileSeen;
  const historyUnseen = evCount > evSeen;
  const idle = !xrayOpen && !histoOpen && !quizPhase && !paper && !taskDone;

  const FIND = {
    clinical: { label: "Clinical Examination", text: data.clinical_desc || "", img: clinicalImg },
    radiograph: { label: "Radiograph", text: data.xray_desc || "", img: xrayImg },
    histo: { label: "Histopathology", text: data.histo_desc || "", img: histoImg },
  };

  function logFinding(f) {
    try {
      const key = `opd:${id}:findings`;
      const arr = JSON.parse(sessionStorage.getItem(key) || "[]");
      if (!arr.find((x) => x.label === f.label)) { arr.push(f); sessionStorage.setItem(key, JSON.stringify(arr)); setEvCount((c) => c + 1); }
    } catch {}
  }
  function startAction() {
    if (room === "clinical") { logFinding(FIND.clinical); setPaper(FIND.clinical); }
    else if (room === "xray") setXrayOpen(true);
    else setHistoOpen(true);
  }
  function xrayComplete() {
    logFinding(FIND.radiograph); setXrayOpen(false);
    if (xrayQuiz.length) { setPending(FIND.radiograph); setQuizPhase(true); } else setPaper(FIND.radiograph);
  }
  function histoComplete() {
    logFinding(FIND.histo); setHistoOpen(false);
    if (histoQuiz.length) { setPending(FIND.histo); setQuizPhase(true); } else setPaper(FIND.histo);
  }
  function quizDone() { setQuizPhase(false); setPaper(pending); }
  function complete() {
    try {
      const key = `opd:${id}:done`;
      const d = JSON.parse(sessionStorage.getItem(key) || "{}");
      d[room] = true;
      sessionStorage.setItem(key, JSON.stringify(d));
    } catch {}
    router.push(`/play/${id}/clinic`);
  }
  function openFile() { setModal("case"); setFileSeen(true); try { sessionStorage.setItem(`opd:${id}:fileSeen`, "1"); } catch {} }
  function openEvidence() { setEvidenceOpen(true); setEvSeen(evCount); try { sessionStorage.setItem(`opd:${id}:evSeen`, String(evCount)); } catch {} }

  return (
    <main className="opd" style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="clinic-backdrop" style={{ backgroundImage: `url(/bg/room-${room}.png)` }} />
      <div className="clinic-scene" style={{ backgroundImage: `url(/bg/room-${room}.png)`, zIndex: 1 }} />
      <div className="flash-out" />

      {/* HUD — back '<' / File / Evidence (vertical) */}
      <div style={{ position: "fixed", top: 22, left: 22, zIndex: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <button className="hud-btn" title="Back to clinic" onClick={() => router.push(`/play/${id}/clinic`)}>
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

      {/* idle — action card */}
      {idle && (
        <div className="opd-card" style={{ position: "relative", zIndex: 5, maxWidth: 420, width: "88%", padding: "30px 28px", textAlign: "center", border: "3px solid var(--opd-line)" }}>
          <h2 style={{ fontSize: 28, color: "var(--opd-purple)", marginBottom: 8 }}>{info.title}</h2>
          <p style={{ color: "#6d6577", fontSize: 15, marginBottom: 24, fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{info.desc}</p>
          <button className="opd-btn btn-play" style={{ width: "auto", padding: "14px 34px", fontSize: 20, margin: "0 auto" }} onClick={startAction}>{info.action}</button>
        </div>
      )}

      {/* task done — next */}
      {taskDone && (
        <div className="opd-card" style={{ position: "relative", zIndex: 5, maxWidth: 380, width: "86%", padding: "30px 28px", textAlign: "center", border: "3px solid var(--opd-line)" }}>
          <div style={{ fontSize: 40, color: "#16a37b" }}>✓</div>
          <h2 style={{ fontSize: 24, color: "var(--opd-purple)", margin: "4px 0 20px" }}>Evidence collected</h2>
          <button className="opd-btn btn-play" style={{ width: "auto", padding: "14px 34px", fontSize: 20, margin: "0 auto" }} onClick={complete}>Next ▸</button>
        </div>
      )}

      {/* xray jigsaw popup */}
      {xrayOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, background: "rgba(40,28,55,.55)", backdropFilter: "blur(3px)" }}>
          <button onClick={() => setXrayOpen(false)} title="Close" style={{ position: "fixed", top: 22, right: 22, width: 44, height: 44, borderRadius: 12, border: "none", background: "#fff", color: "var(--opd-purple)", fontSize: 22, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.25)" }}>×</button>
          <XrayJigsaw imgUrl={xrayImg} onSolved={() => setXraySolved(true)} />
          {xraySolved ? (
            <button className="opd-btn btn-play" style={{ width: "auto", padding: "14px 36px", fontSize: 20 }} onClick={xrayComplete}>Complete ▸</button>
          ) : (
            <div className="opd-hint">Tap a tilted piece to rotate it, then drag pieces onto the board.</div>
          )}
        </div>
      )}

      {/* histo viewer popup */}
      {histoOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, background: "rgba(40,28,55,.6)", backdropFilter: "blur(3px)", padding: 16 }}>
          <button onClick={() => setHistoOpen(false)} title="Close" style={{ position: "fixed", top: 22, right: 22, width: 44, height: 44, borderRadius: 12, border: "none", background: "#fff", color: "var(--opd-purple)", fontSize: 22, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.25)" }}>×</button>
          <div style={{ color: "#fff", fontSize: 22, letterSpacing: 1 }}>MICROSCOPE</div>
          <HistoViewer imgUrl={histoImg} />
          <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 34px", fontSize: 19 }} onClick={histoComplete}>Done ▸</button>
        </div>
      )}

      {/* quiz */}
      {quizPhase && <Quiz questions={room === "xray" ? xrayQuiz : histoQuiz} onDone={quizDone} />}

      {/* finding paper → flies into evidence */}
      {paper && (
        <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(40,28,55,.6)", backdropFilter: "blur(3px)", padding: 16 }}>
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
              <p style={{ color: "#5a4a66", fontSize: 14, lineHeight: 1.55, textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{paper.text || "—"}</p>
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
      <Modal open={modal === "case"} onClose={() => setModal(null)} title="CASE FILE" size="md">
        <div style={{ textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
          <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid var(--opd-line)", paddingBottom: 8, marginBottom: 10 }}>
            <b style={{ color: "var(--opd-purple)" }}>{data.patient_name || "Patient"}</b>
            <span style={{ color: "#8a7a98" }}>{[data.patient_age, data.patient_gender].filter(Boolean).join(" · ")}</span>
          </div>
          <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--opd-purple)", marginBottom: 4 }}>CHIEF COMPLAINT</div>
          <div style={{ marginBottom: 12 }}>{data.chief_complaint || "—"}</div>
          {history.length > 0 && (
            <>
              <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--opd-purple)", marginBottom: 4 }}>HISTORY</div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>{history.map((h, i) => <li key={i} style={{ marginBottom: 4 }}>{h.answer || h.question}</li>)}</ul>
            </>
          )}
        </div>
      </Modal>

      <EvidenceLog id={id} open={evidenceOpen} onClose={() => setEvidenceOpen(false)} />
    </main>
  );
}
