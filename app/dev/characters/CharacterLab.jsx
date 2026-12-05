"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { CHARACTERS, CHARACTER_IDS, MOODS, POSES } from "@/lib/characters";
import Character3D from "@/components/game/Character3DLazy";
import Character2D from "@/components/game/Character2D";
import PatientRecord from "@/components/ui/PatientRecord";
import { PatientBust, PatientReaction, useReaction } from "@/components/game/PatientBust";
import SceneLife, { sceneFor } from "@/components/game/SceneLife";
import PatientEntrance from "@/components/game/PatientEntrance";

const SAMPLE = {
  patient_name: "Sample patient", patient_age: 34, patient_gender: "Female",
  chief_complaint: "Sample complaint text (the real case text comes from Supabase).",
  history: ["Sample history line 1", "Sample history line 2"],
};

// dental-room background with its animation layer, at a resizable size
function Scene({ id }) {
  const [step, setStep] = useState("worried");
  const [entry, setEntry] = useState(0); // >0 → playing the walk-in (key restarts it)
  if (!sceneFor(id, "clinic")) return null;
  const bg = supabase.storage.from("image").getPublicUrl(`background/${id}_clinic_room.png`).data.publicUrl;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <Row label="Dental room" items={["worried", "calm", "happy"]} value={step} onPick={setStep}
        names={{ worried: "Start (worried)", calm: "After X-ray (calm)", happy: "All evidence (happy)" }} />
      <div style={{ position: "relative", height: 460, borderRadius: 12, overflow: "hidden", resize: "horizontal", minWidth: 280, maxWidth: "100%" }}>
        <div className="room-bg" style={{ backgroundImage: `url("${bg}")` }} />
        <SceneLife id={id} room="clinic" mood={step} />
        {entry !== 0 && <PatientEntrance key={entry} id={id} contained={entry > 0} onDone={() => setEntry(0)} />}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 80, fontSize: 13, opacity: 0.7 }}>Opening</div>
        <button style={chip(entry > 0)} onClick={() => setEntry((n) => Math.abs(n) + 1)}>Play walk-in</button>
        <button style={chip(entry < 0)} onClick={() => setEntry((n) => -(Math.abs(n) + 1))}>Full screen</button>
        <div style={{ fontSize: 13, opacity: 0.7 }}>(then the game shows TIME LIMIT + the record; the seated room is behind)</div>
      </div>
    </div>
  );
}

// how the 2D patient appears in the real game screens (same components, sample data)
function InGame({ id }) {
  const [reaction, react] = useReaction("worried");
  const [dx, setDx] = useState(true);
  return (
    <div style={{ ...card, display: "grid", gap: 14 }}>
      <div style={{ fontSize: 13, opacity: 0.7 }}>In-game preview (Stage {id})</div>
      <div style={{ display: "flex", justifyContent: "center", overflow: "auto" }}>
        <PatientRecord id={id} data={SAMPLE} history={[]} />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <div style={{ width: 80, fontSize: 13, opacity: 0.7 }}>Quiz answer</div>
        <button style={chip(false)} onClick={() => react(true)}>Correct</button>
        <button style={chip(false)} onClick={() => react(false)}>Wrong</button>
        <div style={{ fontSize: 13, opacity: 0.7 }}>(avatar bottom-right)</div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <div style={{ width: 80, fontSize: 13, opacity: 0.7 }}>Result card</div>
        <button style={chip(dx)} onClick={() => setDx(true)}>Diagnosis correct</button>
        <button style={chip(!dx)} onClick={() => setDx(false)}>Diagnosis wrong</button>
        <div style={{ position: "relative", width: 124, aspectRatio: "1", borderRadius: "50%", overflow: "hidden", background: "linear-gradient(180deg,#eaf4ff,#cfe6f7)", border: "3px solid #fff", boxShadow: "0 10px 24px rgba(31,95,168,.28)" }}>
          <PatientBust id={id} mood={dx ? "happy" : "sad"} pose={dx ? "cheer" : "idle"} zoom={1.35} top="10%" />
        </div>
      </div>
      <PatientReaction id={id} reaction={reaction} />
      <Scene id={id} />
    </div>
  );
}

const card = { background: "#fff", border: "1px solid var(--opd-line)", borderRadius: 16, padding: 16 };
const chip = (on) => ({
  padding: "7px 14px", borderRadius: 10, cursor: "pointer", fontSize: 14,
  border: `1px solid ${on ? "var(--opd-purple)" : "var(--opd-line)"}`,
  background: on ? "var(--opd-purple)" : "#fff", color: on ? "#fff" : "var(--opd-ink)",
});
const cap = (w) => w[0].toUpperCase() + w.slice(1);

function Row({ label, items, value, onPick, names = {} }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      <div style={{ width: 80, fontSize: 13, opacity: 0.7 }}>{label}</div>
      {items.map((it) => (
        <button key={it} style={chip(it === value)} onClick={() => onPick(it)}>{names[it] || cap(String(it))}</button>
      ))}
    </div>
  );
}

export default function CharacterLab() {
  const [id, setId] = useState(CHARACTER_IDS[0]);
  const [pose, setPose] = useState("idle");
  const [mood, setMood] = useState(CHARACTERS[CHARACTER_IDS[0]].mood);
  const [framing, setFraming] = useState("full");
  const [refKind, setRefKind] = useState("apose");
  const [source, setSource] = useState("procedural");
  const c = CHARACTERS[id];
  const photo = supabase.storage.from("image").getPublicUrl(`patient/${id}_patient.png`).data.publicUrl;
  const refSrc = refKind === "apose" && c.ref ? c.ref : photo;

  return (
    <main style={{ minHeight: "100vh", background: "var(--opd-sky)", padding: 24, color: "var(--opd-ink)" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", display: "grid", gap: 16 }}>
        <div>
          <div style={{ fontSize: 22 }}>Character lab</div>
          <div style={{ fontSize: 14, opacity: 0.75 }}>
            Dev preview. Drag the 3D model to rotate. Edit looks in <code>lib/characters.js</code>.
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
          <div style={card}>
            <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 8 }}>Reference</div>
            <div style={{ height: 460, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={refSrc} alt={`${c.label} reference`} style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} />
            </div>
          </div>
          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontSize: 13, opacity: 0.7 }}>3D model</div>
              <div style={{
                fontSize: 12, padding: "3px 10px", borderRadius: 999,
                background: source === "glb" ? "var(--opd-mint)" : "var(--opd-sky)",
                color: source === "glb" ? "#fff" : "var(--opd-ink)", border: "1px solid var(--opd-line)",
              }}>
                {source === "glb" ? `GLB: ${c.model}` : "Procedural (no GLB file)"}
              </div>
            </div>
            <Character3D character={id} pose={pose} mood={mood} framing={framing} height={460} onSource={setSource} />
          </div>
          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontSize: 13, opacity: 0.7 }}>2D cutout</div>
              <div style={{ fontSize: 12, padding: "3px 10px", borderRadius: 999, background: "var(--opd-sky)", border: "1px solid var(--opd-line)" }}>
                CSS only
              </div>
            </div>
            <div style={{ height: 460, display: "flex", alignItems: framing === "bust" ? "flex-start" : "center", justifyContent: "center", overflow: "hidden" }}>
              <Character2D character={id} pose={pose} mood={mood} height={framing === "bust" ? 900 : 430}
                style={framing === "bust" ? { marginTop: 20 } : undefined} />
            </div>
          </div>
        </div>

        <div style={{ ...card, display: "grid", gap: 10 }}>
          {CHARACTER_IDS.length > 1 && (
            <Row label="Character" items={CHARACTER_IDS} value={id} onPick={(k) => { setId(k); setMood(CHARACTERS[k].mood); }} />
          )}
          <Row label="Face" items={MOODS} value={mood} onPick={setMood} />
          <Row label="Pose" items={POSES} value={pose} onPick={setPose} />
          <Row label="Framing" items={["full", "bust"]} value={framing} onPick={setFraming} />
          <Row label="Reference" items={["apose", "photo"]} value={refKind} onPick={setRefKind}
            names={{ apose: "A-pose", photo: "Patient photo" }} />
        </div>

        <InGame id={id} />
      </div>
    </main>
  );
}
