"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import Modal, { modalBtn } from "@/components/ui/Modal";
import LoadingScreen from "@/components/ui/LoadingScreen";
import DialogueBox from "@/components/ui/DialogueBox";
import ToothMascot from "@/components/ui/ToothMascot";
import GameTimer from "@/components/ui/GameTimer";
import EvidenceLog from "@/components/ui/EvidenceLog";

const BG = { 1: "/bg/clinic-1.png", 2: "/bg/clinic-2.png", 3: "/bg/clinic-3.png" };

const HUD = {
  home: <path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />,
  file: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  evidence: <><rect x="6" y="4" width="12" height="16" rx="2" /><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 10h6M9 14h6" /></>,
};
function HudIcon({ name }) {
  return <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{HUD[name]}</svg>;
}

export default function ClinicHub() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [line, setLine] = useState("");
  const [typed, setTyped] = useState("");
  const [typing, setTyping] = useState(false);
  const [idx, setIdx] = useState(0);
  const [convoDone, setConvoDone] = useState(false);
  const [asked, setAsked] = useState([]);
  const [findings, setFindings] = useState([]);
  const [done, setDone] = useState({ clinical: false, xray: false, histo: false });
  const [started, setStarted] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [modal, setModal] = useState(null);
  const [fileSeen, setFileSeen] = useState(true);
  const [evSeen, setEvSeen] = useState(0);
  const ivRef = useRef(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    supabase.from("cases").select("name, patient_name, patient_age, patient_gender, chief_complaint, history").eq("id", id).single().then(({ data }) => {
      setData(data || {});
      let talked = false;
      try { talked = sessionStorage.getItem(`opd:${id}:talked`) === "1"; } catch {}
      if (talked) { setConvoDone(true); setLine("Where to next, doctor?"); }
      else setLine("Hi doctor, thanks for seeing me.");
    });
  }, [user, id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const d = sessionStorage.getItem(`opd:${id}:done`); if (d) setDone(JSON.parse(d));
      const a = sessionStorage.getItem(`opd:${id}:asked`); if (a) setAsked(JSON.parse(a));
      const f = sessionStorage.getItem(`opd:${id}:findings`); if (f) setFindings(JSON.parse(f));
      if (sessionStorage.getItem(`opd:${id}:deadline`)) setStarted(true);
      setFileSeen(sessionStorage.getItem(`opd:${id}:fileSeen`) === "1");
      setEvSeen(Number(sessionStorage.getItem(`opd:${id}:evSeen`)) || 0);
    } catch {}
  }, [id]);

  useEffect(() => {
    if (!line) return;
    setTyping(true); setTyped("");
    let i = 0;
    ivRef.current = setInterval(() => {
      i++; setTyped(line.slice(0, i));
      if (i >= line.length) { clearInterval(ivRef.current); setTyping(false); }
    }, 24);
    return () => clearInterval(ivRef.current);
  }, [line]);

  if (loading || !user || !data) return <LoadingScreen />;

  const speaker = data.patient_name || "Patient";
  const qa = Array.isArray(data.history) ? data.history : [];
  const stage = !done.clinical ? 1 : !done.xray ? 2 : 3;
  const bg = BG[stage];
  const ageLine = data.patient_age ? (data.patient_gender ? `I'm a ${data.patient_age}-year-old ${String(data.patient_gender).toLowerCase()}.` : `I'm ${data.patient_age} years old.`) : null;
  const introLines = ["Hi doctor, thanks for seeing me.", ageLine, data.chief_complaint || "..."].filter(Boolean);

  const evCount = asked.length + findings.length;
  const fileUnseen = !fileSeen;
  const historyUnseen = evCount > evSeen;

  function finishTyping() { clearInterval(ivRef.current); setTyped(line); setTyping(false); }
  function handleTap() {
    if (typing) { finishTyping(); return; }
    if (convoDone) return;
    if (idx < introLines.length - 1) { const ni = idx + 1; setIdx(ni); setLine(introLines[ni]); }
    else { setConvoDone(true); try { sessionStorage.setItem(`opd:${id}:talked`, "1"); } catch {} }
  }
  function askQuestion(item) {
    setLine(item.answer);
    if (!asked.find((a) => a.question === item.question)) {
      const next = [...asked, item];
      setAsked(next);
      try { sessionStorage.setItem(`opd:${id}:asked`, JSON.stringify(next)); } catch {}
    }
  }
  function goRoom(room) {
    setTransitioning(true);
    setTimeout(() => router.push(`/play/${id}/room/${room}`), 400);
  }
  function openFile() {
    setModal("case"); setFileSeen(true);
    try { sessionStorage.setItem(`opd:${id}:fileSeen`, "1"); } catch {}
  }
  function openEvidence() {
    setModal("evidence"); setEvSeen(evCount);
    try { sessionStorage.setItem(`opd:${id}:evSeen`, String(evCount)); } catch {}
  }

  // room steps (done = grey, current = purple, locked = hidden)
  const steps = [{ key: "clinical", label: "Clinical Exam" }];
  if (done.clinical) steps.push({ key: "xray", label: "X-Ray" });
  if (done.xray) steps.push({ key: "histo", label: "Histology" });

  return (
    <main className="opd" style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="clinic-backdrop" style={{ backgroundImage: `url(${bg})` }} />
      <div className="clinic-scene" style={{ backgroundImage: `url(${bg})`, zIndex: 1 }} />
      <div className="flash-out" />
      {transitioning && <div className="flash-in" />}

      {/* patient always present */}
      <div className="patient-enter" style={{ position: "fixed", bottom: "24vh", left: "50%", zIndex: 25 }}>
        <ToothMascot type="incisor" size={160} />
      </div>

      <DialogueBox speaker={speaker} actions={!typing && !convoDone ? <span className="tap-hint">tap to continue ▸</span> : null}>
        {typed}
        {typing && <span className="tw-caret">&nbsp;</span>}
      </DialogueBox>

      {/* tap layer only during intro */}
      {!convoDone && <div onClick={handleTap} style={{ position: "fixed", inset: 0, zIndex: 35, cursor: "pointer" }} />}

      {/* question + step bars */}
      {convoDone && !typing && (
        <div className="qpanel" style={{ maxHeight: "80vh", overflowY: "auto" }}>
          {qa.map((item) => {
            const used = asked.find((a) => a.question === item.question);
            return (
              <button key={item.question} className={"qbar" + (used ? " used" : "")} onClick={() => askQuestion(item)}>
                <span className="qdot">
                  {used ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-11" /></svg>
                    : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 9a3 3 0 1 1 4 2.8c-.9.4-1 .8-1 1.7M12 17h.01" /></svg>}
                </span>
                <span className="qtext">{item.question}</span>
              </button>
            );
          })}

          {steps.map((s) => (
            done[s.key] ? (
              <button key={s.key} className="qbar used" disabled><span className="qtext">{s.label}</span> ✓</button>
            ) : (
              <button key={s.key} className="qbar begin" onClick={() => goRoom(s.key)}>{s.label} ▸</button>
            )
          ))}

          {done.histo && (
            <button className="qbar begin" onClick={() => router.push(`/play/${id}/diagnosis`)}>Final Diagnosis ▸</button>
          )}
        </div>
      )}

      {/* HUD — vertical top-left: Home / File / Evidence */}
      <div style={{ position: "fixed", top: 22, left: 22, zIndex: 40, display: "flex", flexDirection: "column", gap: 12 }}>
        <button className="hud-btn" title="Home" onClick={() => setModal("leave")}><HudIcon name="home" /></button>
        <button className="hud-btn" title="Case file" onClick={openFile} style={{ position: "relative" }}>
          <HudIcon name="file" />{fileUnseen && <span className="hud-dot" />}
        </button>
        <button className="hud-btn" title="Evidence log" onClick={openEvidence} style={{ position: "relative" }}>
          <HudIcon name="evidence" />{historyUnseen && <span className="hud-dot" />}
        </button>
      </div>

      {/* score + timer */}
      <div style={{ position: "fixed", bottom: 22, left: 22, zIndex: 40, display: "flex", gap: 12 }}>
        <div className="hud-score">
          <span className="coin"><svg viewBox="0 0 100 100"><path d="M50 8 C30 8 16 20 16 40 C16 55 20 70 26 86 C29 95 36 96 39 88 C42 80 44 70 50 70 C56 70 58 80 61 88 C64 96 71 95 74 86 C80 70 84 55 84 40 C84 20 70 8 50 8 Z" fill="#fff" /></svg></span>
          <span className="meta"><span className="num">0</span><span className="lbl">POINTS</span></span>
        </div>
        <GameTimer id={id} active={started} />
      </div>

      {/* ===== Modals ===== */}
      <Modal open={modal === "case"} onClose={() => setModal(null)} title={`Case ${id}`} size="md">
        <div style={{ textAlign: "left" }}>
          <b>{[data.patient_name, data.patient_age, data.patient_gender].filter(Boolean).join(" · ")}</b>
          <p style={{ marginTop: 8 }}>Chief complaint: {data.chief_complaint || "—"}</p>
        </div>
      </Modal>

      <EvidenceLog id={id} open={modal === "evidence"} onClose={() => setModal(null)} />

      <Modal open={modal === "leave"} onClose={() => setModal(null)} size="sm" title="Leave Case?"
        footer={<><button style={modalBtn.ghost} onClick={() => setModal(null)}>Stay</button><button style={modalBtn.primary} onClick={() => router.push("/stages")}>Leave</button></>}>
        Your progress in this case will not be saved.
      </Modal>

      <Modal open={!started} closable={false} size="sm" title="TIME LIMIT"
        icon={<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--opd-purple)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>}
        footer={<button style={modalBtn.primary} onClick={() => setStarted(true)}>Start Investigation ▸</button>}>
        You have <b style={{ color: "var(--opd-purple)" }}>6 minutes</b> to reach a diagnosis. When the timer runs out you&apos;ll be sent straight to the final diagnosis — so work fast!
      </Modal>
    </main>
  );
}
