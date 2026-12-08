"use client";

// PatientEntrance — opening beat of the dental room: the empty room, then the patient rises
// up from the bottom edge into the middle of the screen (close to the camera, as if she has
// just stepped up to the doctor), waves and says hello. Then onDone() (the game shows the
// TIME LIMIT splash and the patient record; the room behind is the "seated" background).
// Tap anywhere / Skip to jump ahead. Reduced motion → skipped straight away.
//
// Empty room, first one that loads: the case's emptyRoom (lib/characters.js), else
// background/{id}_clinic_room_empty.png in storage, else the tutorial's empty dental room
// (background/0_clinic_room.png).

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { CHARACTERS } from "@/lib/characters";
import Character2D from "./Character2D";

const SIZE = 1.3;          // her full height as a share of the screen height (legs run off the bottom)
const TOP = 0.1;           // where the top of her head stops (share of the screen height)
const MAX_W = 0.9;         // never wider than this share of the screen width (phones)
const RISE_MS = 900, GREET_MS = 2800;
const LINE = "Hello, doctor… something's wrong in my mouth.";

const publicUrl = (path) => supabase.storage.from("image").getPublicUrl(path).data.publicUrl;

// size of the overlay box (the screen, or the lab panel)
function useSize(ref) {
  const [size, setSize] = useState(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

export default function PatientEntrance({ id, onDone, contained = false }) {
  const ref = useRef(null);
  const size = useSize(ref);
  const [phase, setPhase] = useState("rise"); // rise | greet
  const [bg, setBg] = useState(null);         // empty-room url, once loaded (she rises then)
  const doneRef = useRef(false);
  const [closing, setClosing] = useState(false); // fading out onto the room (the seated patient shows through)
  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setClosing(true);
    setTimeout(() => onDone && onDone(), 450);
  };
  const has = !!CHARACTERS[Number(id)]?.puppet;

  // load the empty room first
  useEffect(() => {
    if (!has || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
    const urls = [
      CHARACTERS[Number(id)]?.emptyRoom,
      publicUrl(`background/${id}_clinic_room_empty.png`),
      publicUrl("background/0_clinic_room.png"),
    ].filter(Boolean);
    let alive = true;
    const tryLoad = (i) => {
      if (i >= urls.length) { finish(); return; }           // no empty room at all → skip the intro
      const im = new Image();
      im.onload = () => alive && setBg(urls[i]);
      im.onerror = () => alive && tryLoad(i + 1);
      im.src = urls[i];
    };
    tryLoad(0);
    const giveUp = setTimeout(() => alive && !doneRef.current && finish(), 8000); // very slow network
    return () => { alive = false; clearTimeout(giveUp); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [has, id]);

  useEffect(() => {
    if (!bg) return;
    const t1 = setTimeout(() => setPhase("greet"), RISE_MS);
    const t2 = setTimeout(finish, RISE_MS + GREET_MS);
    return () => { clearTimeout(t1); clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bg]);

  if (!has) return null;
  const P = CHARACTERS[Number(id)].puppet;
  const aspect = P.frame[2] / P.frame[3];

  // big, centred, head near the top, legs off the bottom edge
  let st = null;
  if (size) {
    let h = SIZE * size.h;
    if (h * aspect > MAX_W * size.w) h = (MAX_W * size.w) / aspect;
    const w = h * aspect;
    const left = (size.w - w) / 2;
    const font = Math.round(Math.min(30, Math.max(18, size.h * 0.036)));   // speech text scales with the screen
    const room = left + 0.2 * w - 12;                 // free space left of her face
    const beside = room >= font * 10;                 // else the bubble sits above her head
    const top = TOP * size.h + (beside ? 0 : font * 3.6);
    st = { h, w, left, top, from: size.h - top, font };
    st.bubble = beside
      ? { right: size.w - (st.left + 0.2 * w), top: top + 0.06 * h, maxWidth: Math.min(font * 15, room), borderRadius: "22px 22px 6px 22px" }
      : { left: 12, right: 12, top: 12, margin: "0 auto", width: "fit-content", maxWidth: font * 16, borderRadius: 22, textAlign: "center" };
  }

  return (
    <div ref={ref} className="opd" onClick={finish} role="button" aria-label="Skip intro"
      style={{ position: contained ? "absolute" : "fixed", inset: 0, zIndex: contained ? 1 : 1050, overflow: "hidden", cursor: "pointer", opacity: closing ? 0 : 1, transition: "opacity .45s ease", pointerEvents: closing ? "none" : undefined }}>
      <div className="room-bg" style={bg ? { backgroundImage: `url("${bg}")`, animation: "opd-fade .3s ease both" } : undefined} />
      {!bg && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--opd-accent-text)", fontSize: 15, fontWeight: 700 }}>Loading<span className="loader-dots" /></div>}

      {st && bg && (
        <div className="pe-rise" style={{ position: "absolute", left: st.left, top: st.top, width: st.w, height: st.h, "--from": `${st.from}px`, animationDuration: `${RISE_MS}ms` }}>
          <Character2D character={Number(id)} pose={phase === "rise" ? "idle" : "wave"} mood="worried" height={st.h} style={{ position: "absolute", left: 0, top: 0 }} />
        </div>
      )}
      {st && bg && phase === "greet" && (
        <div className="opd-read" style={{
          position: "absolute", width: "max-content", ...st.bubble, background: "var(--opd-surface)",
          boxSizing: "border-box", overflowWrap: "break-word",
          border: "var(--opd-border)", padding: "0.6em 0.9em",
          fontFamily: "var(--opd-font-read)", fontSize: st.font, fontWeight: 600, lineHeight: 1.4, color: "var(--opd-ink)",
          boxShadow: "var(--opd-shadow-panel)", animation: "opd-pop .25s ease-out both",
        }}>
          {LINE}
        </div>
      )}

      <button className="opd-press" onClick={(e) => { e.stopPropagation(); finish(); }}
        style={{ position: "absolute", right: 22, bottom: 22, minHeight: 44, padding: "9px 18px", color: "var(--opd-accent-text)", fontSize: 16, fontWeight: 700, fontFamily: "inherit" }}>
        Skip <span className="chev">▸</span>
      </button>
    </div>
  );
}
