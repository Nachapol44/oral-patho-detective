"use client";

// The case's patient as an animated 2D bust (head + shoulders), used in the game screens.
// Only cases with a 2D puppet in lib/characters.js have one — check hasPatient(id) first
// and keep the old photo / layout for every other case.
//
//   <PatientBust id={1} mood="worried" />          fills its parent box (crop: head + shoulders)
//   <PatientReaction id={1} reaction={r} />        round corner avatar + speech bubble
//   const [r, react] = useReaction("worried")       react(true|false) after an answer

import { useCallback, useEffect, useRef, useState } from "react";
import { CHARACTERS } from "@/lib/characters";
import Character2D from "./Character2D";

export const hasPatient = (id) => !!CHARACTERS[Number(id)]?.puppet;

// head : a round head-and-shoulders crop (corner avatar, report). Bust puppets have longer,
//        adult heads than case 1's chibi, so they zoom out by their headFit there.
export function PatientBust({ id, mood = "calm", pose = "idle", zoom = 1.1, top = "4%", head = false }) {
  if (!hasPatient(id)) return null;
  if (head) zoom *= CHARACTERS[Number(id)].puppet.headFit || 1;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <Character2D
        character={Number(id)}
        mood={mood}
        pose={pose}
        width={`${zoom * 100}%`}
        style={{ position: "absolute", left: `${(1 - zoom) * 50}%`, top }}
      />
    </div>
  );
}

// short reactions after each answer, then back to the resting mood
const LINES = {
  right: ["That makes sense!", "Oh, good to know.", "Phew, thank you!"],
  wrong: ["Hmm… are you sure?", "Oh no…", "That doesn't sound right…"],
};

export function useReaction(rest = "worried", ms = 2200) {
  const [state, setState] = useState({ mood: rest, pose: "idle", say: "" });
  const timer = useRef(null);
  useEffect(() => { setState((s) => (s.say ? s : { ...s, mood: rest })); }, [rest]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const react = useCallback((ok) => {
    const pool = ok ? LINES.right : LINES.wrong;
    setState({ mood: ok ? "happy" : "sad", pose: ok ? "nod" : "idle", say: pool[Math.floor(Math.random() * pool.length)] });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState({ mood: rest, pose: "idle", say: "" }), ms);
  }, [rest, ms]);
  return [state, react];
}

export function PatientReaction({ id, reaction, size = "clamp(86px, 13vw, 132px)", style }) {
  if (!hasPatient(id) || !reaction) return null;
  return (
    <div className="pp-react" style={{ position: "fixed", right: 22, bottom: 22, zIndex: 65, display: "flex", alignItems: "flex-end", gap: 10, pointerEvents: "none", ...style }}>
      {reaction.say && (
        <div key={reaction.say} className="opd-read" style={{
          position: "relative", marginBottom: "calc(" + size + " * 0.55)", maxWidth: 200, background: "#fff",
          border: "2px solid var(--opd-line)", borderRadius: "16px 16px 4px 16px", padding: "9px 13px",
          fontFamily: "var(--opd-font-read)", fontSize: 16, lineHeight: 1.4, color: "var(--opd-ink)",
          boxShadow: "0 8px 20px rgba(var(--opd-shadow),.22)", animation: "opd-pop .22s ease-out both",
        }}>
          {reaction.say}
        </div>
      )}
      <div style={{
        position: "relative", width: size, aspectRatio: "1", borderRadius: "50%", overflow: "hidden", flex: "none",
        background: "linear-gradient(180deg,#eaf4ff,#cfe6f7)", border: "3px solid #fff", boxShadow: "0 10px 24px rgba(var(--opd-shadow),.32)",
      }}>
        <PatientBust id={id} mood={reaction.mood} pose={reaction.pose} zoom={1.35} top="6%" head />
      </div>
    </div>
  );
}
