"use client";

// Character2D — the character as a 2D "cutout puppet" made from the original A-pose art.
// Layers + pivots come from scripts/build_puppet.py (lib/puppets/<char>.json); motion is
// plain CSS (the pp-* keyframes in app/globals.css), so it costs no JS per frame.
//
//   <Character2D character={1} pose="wave" mood="happy" height={340} />   (or width="110%")
//
// pose : "idle" | "wave" | "nod" | "cheer" | "think" | "walk"   (same names as the 3D model)
// mood : "calm" | "happy" | "worried" | "surprised" | "sad" | "angry" | "blink"
// Calm blinks by itself every few seconds (not with reduced motion).
// Bust puppets (cut from a head-and-shoulders portrait, see lib/characters.js) have only body + head:
// layers a puppet doesn't have are skipped, so the arm / leg keyframes simply have nothing to move.

import { useEffect, useState } from "react";
import { CHARACTERS } from "@/lib/characters";

const pct = (v, total) => `${(v / total) * 100}%`;

function box(rect, frame) {
  const [x, y, w, h] = rect;
  const [fx, fy, fw, fh] = frame;
  return { left: pct(x - fx, fw), top: pct(y - fy, fh), width: pct(w, fw), height: pct(h, fh) };
}

function origin(pivot, rect) {
  const [x, y, w, h] = rect;
  return `${pct(pivot[0] - x, w)} ${pct(pivot[1] - y, h)}`;
}

function useBlink(enabled) {
  const [shut, setShut] = useState(false);
  useEffect(() => {
    if (!enabled || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let t1, t2;
    const loop = () => {
      t1 = setTimeout(() => {
        setShut(true);
        t2 = setTimeout(() => { setShut(false); loop(); }, 130);
      }, 2800 + Math.random() * 2200);
    };
    loop();
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [enabled]);
  return shut;
}

export default function Character2D({ character = 1, pose = "idle", mood, height = 340, width, animate = true, style, className = "" }) {
  const c = CHARACTERS[character] || CHARACTERS[1];
  const p = c.puppet;
  // a mood this puppet has no face for falls back to calm (bust puppets only ship the moods the game shows)
  const want = mood || c.mood || "calm";
  const face = p?.face?.moods?.includes(want) ? want : "calm";
  const blink = useBlink(animate && face === "calm");
  if (!p) return null;

  const { frame, layers: L, pivots: P } = p;
  const [fx, fy, fw, fh] = frame;
  const shown = blink ? "blink" : face;
  const img = (name, extra = {}) => L[name] && (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={name}
      src={`${p.src}/${name}.webp`}
      alt=""
      draggable={false}
      className={`pp pp-${name.replace("_", "-")}`}
      style={{ ...box(L[name], frame), transformOrigin: P[name] ? origin(P[name], L[name]) : undefined, ...extra }}
    />
  );
  // sweat drop / thought dots, placed in source pixels
  const at = (x, y, w, h) => ({ left: pct(x - fx, fw), top: pct(y - fy, fh), width: pct(w, fw), height: pct(h, fh) });

  return (
    <div
      className={`opd-puppet ${animate ? "" : "pp-still"} ${className}`}
      data-pose={pose}
      role="img"
      aria-label={`${c.label}, ${face}`}
      style={{ ...(width != null ? { width } : { height }), aspectRatio: `${fw} / ${fh}`, ...style }}
    >
      <div className="pp-all">
        {img("leg_l", { "--s": 1 })}
        {img("leg_r", { "--s": -1 })}
        {img("arm_l", { "--s": 1 })}
        {img("arm_r", { "--s": -1 })}
        {img("body")}
        <div className="pp-head" style={{ transformOrigin: `${pct(P.neck[0] - fx, fw)} ${pct(P.neck[1] - fy, fh)}` }}>
          {img("head")}
          {p.face.moods.map((m) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={m}
              src={`${p.src}/face_${m}.webp`}
              alt=""
              draggable={false}
              className="pp"
              style={{ ...box(p.face.box, frame), opacity: m === shown ? 1 : 0 }}
            />
          ))}
          {face === "worried" && (
            <svg className="pp pp-sweat" viewBox="0 0 20 28" style={at(...(p.sweat || [392, 212, 26, 36]))}>
              <path d="M10 1 C 14 9, 19 14, 19 19 a9 9 0 0 1 -18 0 C 1 14, 6 9, 10 1 Z" fill="#9ed4f2" stroke="#2a2e3a" strokeWidth="1.6" />
              <ellipse cx="7" cy="18" rx="2" ry="3" fill="#fff" opacity=".8" />
            </svg>
          )}
        </div>
        {pose === "think" && (
          <svg className="pp pp-thought" viewBox="0 0 60 40" style={at(...(p.thought || [640, 70, 120, 80]))}>
            {[[10, 32, 4], [22, 22, 6], [42, 12, 10]].map(([x, y, r]) => (
              <circle key={x} cx={x} cy={y} r={r} fill="#fff" stroke="#2a2e3a" strokeWidth="1.6" />
            ))}
          </svg>
        )}
      </div>
    </div>
  );
}
