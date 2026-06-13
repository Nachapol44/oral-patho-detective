"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import Modal, { modalBtn } from "@/components/ui/Modal";
import LoadingScreen from "@/components/ui/LoadingScreen";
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
  const [findings, setFindings] = useState([]);
  const [done, setDone] = useState({ clinical: false, xray: false, histo: false });
  const [started, setStarted] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [modal, setModal] = useState(null);
  const [fileSeen, setFileSeen] = useState(true);
  const [evSeen, setEvSeen] = useState(0);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    supabase.from("cases").select("name, patient_name, patient_age, patient_gender, chief_complaint, history").eq("id", id).single().then(({ data }) => setData(data || {}));
  }, [user, id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const d = sessionStorage.getItem(`opd:${id}:done`); if (d) setDone(JSON.parse(d));
      const f = sessionStorage.getItem(`opd:${id}:findings`); if (f) setFindings(JSON.parse(f));
      if (sessionStorage.getItem(`opd:${id}:deadline`)) setStarted(true);
      setFileSeen(sessionStorage.getItem(`opd:${id}:fileSeen`) === "1");
      setEvSeen(Number(sessionStorage.getItem(`opd:${id}:evSeen`)) || 0);
    } catch {}
  }, [id]);

  if (loading || !user || !data) return <LoadingScreen />;

  const stage = !done.clinical ? 1 : !done.xray ? 2 : 3;
  const bg = BG[stage];
  const history = Array.isArray(data.history) ? data.history : [];
  const evCount = findings.length;
  const fileUnseen = !fileSeen;
  const historyUnseen = evCount > evSeen;

  function goRoom(room) {
    setTransitioning(true);
    setTimeout(() => router.push(`/play/${id}/room/${room}`), 400);
  }
  function openFile() { setModal("case"); setFileSeen(true); try { sessionStorage.setItem(`opd:${id}:fileSeen`, "1"); } catch {} }
  function openEvidence() { setModal("evidence"); setEvSeen(evCount); try { sessionStorage.setItem(`opd:${id}:evSeen`, String(evCount)); } catch {} }

  // steps: done = grey✓, current = purple, locked = hidden
  const steps = [{ key: "clinical", label: "Clinical Exam" }];
  if (done.clinical) steps.push({ key: "xray", label: "X-Ray" });
  if (done.xray) steps.push({ key: "histo", label: "Histology" });

  return (
    <main className="opd" style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="clinic-backdrop" style={{ backgroundImage: `url(${bg})` }} />
      <div className="clinic-scene" style={{ backgroundImage: `url(${bg})`, zIndex: 1 }} />
      <div className="flash-out" />
      {transitioning && <div className="flash-in" />}

      {/* investigation menu */}
      {started && (
        <div className="opd-card" style={{ position: "relative", zIndex: 5, width: "min(92vw, 380px)", padding: "24px 22px", border: "3px solid var(--opd-line)", display: "flex", flexDirection: "column", gap: 11 }}>
          <div style={{ textAlign: "center", fontSize: 24, color: "var(--opd-purple)", marginBottom: 4 }}>INVESTIGATION</div>
          {steps.map((s) =>
            done[s.key] ? (
              <button key={s.key} className="opd-btn btn-2" style={{ opacity: 0.6, cursor: "default" }} disabled>{s.label} ✓</button>
            ) : (
              <button key={s.key} className="opd-btn btn-play" style={{ fontSize: 19, padding: 14 }} onClick={() => goRoom(s.key)}>{s.label} ▸</button>
            )
          )}
          {done.histo && (
            <button className="opd-btn btn-play" style={{ fontSize: 19, padding: 14, background: "linear-gradient(180deg,#16a37b,#0e7a5c)" }} onClick={() => router.push(`/play/${id}/diagnosis`)}>Final Diagnosis ▸</button>
          )}
        </div>
      )}

      {/* HUD — Home / File / Evidence (vertical) */}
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
      <Modal open={modal === "case"} onClose={() => setModal(null)} title="CASE FILE" size="md">
        <div style={{ textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
          <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid var(--opd-line)", paddingBottom: 8, marginBottom: 10 }}>
            <b style={{ color: "var(--opd-purple)" }}>{data.patient_name || "Patient"}</b>
            <span style={{ color: "#8a7a98" }}>{[data.patient_age, data.patient_gender].filter(Boolean).join(" · ")}</span>
          </div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--opd-purple)", marginBottom: 4 }}>CHIEF COMPLAINT</div>
            {data.chief_complaint || "—"}
          </div>
          {history.length > 0 && (
            <div>
              <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--opd-purple)", marginBottom: 4 }}>HISTORY</div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {history.map((h, i) => <li key={i} style={{ marginBottom: 4 }}>{h.answer || h.question}</li>)}
              </ul>
            </div>
          )}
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
        Open the <b style={{ color: "var(--opd-purple)" }}>Case File</b> (top-left), gather evidence in each room, then reach a diagnosis. You have <b style={{ color: "var(--opd-purple)" }}>6 minutes</b>!
      </Modal>
    </main>
  );
}
