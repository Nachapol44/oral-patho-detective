"use client";

// SceneLife — animation layer over a room background (only for cases with a scene in
// lib/characters.js → scenes). Made by scripts/build_scene.py.
//   - the patient painted into the background blinks and changes expression with progress
//   - ambient life: lamp glow, dust in the light beam, monitor sheen, the sink bowl blinks,
//     sparkles on the poster
// Everything is positioned in background pixels and fitted exactly like `.room-bg`
// (background-size: cover; background-position: center). CSS-only motion (scene-* keyframes).

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CHARACTERS } from "@/lib/characters";

export const sceneFor = (id, room) => CHARACTERS[Number(id)]?.scenes?.[room] || null;

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

// cover-fit box of the parent (or of the element itself with own=true),
// same maths as background-size: cover + center
export function useCover(ref, W, H, own = false) {
  const [box, setBox] = useState(null);
  useIso(() => {
    const el = own ? ref.current : ref.current?.parentElement;
    if (!el) return;
    const fit = () => {
      const pw = el.clientWidth, ph = el.clientHeight;
      const s = Math.max(pw / W, ph / H);
      setBox({ w: W * s, h: H * s, x: (pw - W * s) / 2, y: (ph - H * s) / 2, s, pw, ph });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [W, H, own]);
  return box;
}

function useBlink(on) {
  const [shut, setShut] = useState(false);
  useEffect(() => {
    if (!on || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let t1, t2;
    const loop = () => {
      t1 = setTimeout(() => {
        setShut(true);
        t2 = setTimeout(() => { setShut(false); loop(); }, 140);
      }, 2600 + Math.random() * 2600);
    };
    loop();
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [on]);
  return shut;
}

// a few dust motes: [x%, y%, size%, duration s, delay s] inside the beam's bounding box
const MOTES = [
  [20, 30, 0.9, 9, 0], [45, 55, 0.7, 11, -3], [65, 35, 1.1, 10, -6], [35, 75, 0.8, 12, -2],
  [75, 60, 0.6, 8, -5], [55, 20, 0.7, 13, -8], [15, 60, 1, 10, -4], [85, 45, 0.8, 9, -7],
];

export default function SceneLife({ id, room = "clinic", mood: want = "worried" }) {
  const sc = sceneFor(id, room);
  // scenes made for cases 2+ only carry the moods the room shows (worried / calm / happy)
  const mood = !sc || sc.moods.includes(want) ? want : "worried";
  const ref = useRef(null);
  const [W, H] = sc ? sc.size : [1, 1];
  const box = useCover(ref, W, H);
  const blink = useBlink(!!sc && mood !== "happy");
  if (!sc) return null;

  const fx = sc.effects;
  const L = (x) => `${(x / W) * 100}%`;
  const T = (y) => `${(y / H) * 100}%`;
  const rect = ([x, y, w, h]) => ({ left: L(x), top: T(y), width: L(w), height: T(h) });
  const poly = (pts) => `polygon(${pts.map(([x, y]) => `${L(x)} ${T(y)}`).join(", ")})`;
  const shown = (m) => m === mood;
  const used = ["worried", "calm", "happy"].includes(mood) ? ["worried", "calm", "happy"] : [mood];

  // bounding box of the beam polygon, for the motes
  const bx = fx.beam.map((p) => p[0]), by = fx.beam.map((p) => p[1]);
  const beamBox = [Math.min(...bx), Math.min(...by), Math.max(...bx) - Math.min(...bx), Math.max(...by) - Math.min(...by)];

  return (
    <div ref={ref} className="scene-life" aria-hidden="true"
      style={box ? { left: box.x, top: box.y, width: box.w, height: box.h } : { display: "none" }}>

      {/* lamp glow + light beam with dust */}
      <div className="scene-glow" style={{
        left: L(fx.lamp.cx - fx.lamp.rx), top: T(fx.lamp.cy - fx.lamp.ry), width: L(fx.lamp.rx * 2), height: T(fx.lamp.ry * 2),
        transform: `rotate(${fx.lamp.angle}deg)`,
      }} />
      <div className="scene-beam" style={{ clipPath: poly(fx.beam) }}>
        <div style={{ position: "absolute", ...rect(beamBox) }}>
          {MOTES.map(([x, y, s, d, dl], i) => (
            <span key={i} className="scene-mote" style={{ left: `${x}%`, top: `${y}%`, width: `${s * 1.6}%`, animationDuration: `${d}s`, animationDelay: `${dl}s` }} />
          ))}
        </div>
      </div>

      {/* monitor sheen */}
      <div className="scene-screen" style={{ clipPath: poly(fx.screen) }}>
        <span />
      </div>

      {/* sink bowl blinks */}
      {[fx.bowl_eyes.l, fx.bowl_eyes.r].map(([x, y], i) => (
        <svg key={i} className="scene-bowl-lid" viewBox="-10 -10 20 20"
          style={{ left: L(x - fx.bowl_eyes.r_px), top: T(y - fx.bowl_eyes.r_px), width: L(fx.bowl_eyes.r_px * 2), height: T(fx.bowl_eyes.r_px * 2) }}>
          <circle r="10" fill={fx.bowl_eyes.color} />
          <path d="M-6 1 Q0 5 6 1" fill="none" stroke="#14232b" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      ))}

      {/* poster sparkles */}
      {fx.sparkles.map(([x, y, r], i) => (
        <svg key={i} className="scene-sparkle" viewBox="-10 -10 20 20"
          style={{ left: L(x - r), top: T(y - r), width: L(r * 2), height: T(r * 2), animationDelay: `${-i * 0.7}s` }}>
          <path d="M0 -10 Q1.6 -1.6 10 0 Q1.6 1.6 0 10 Q-1.6 1.6 -10 0 Q-1.6 -1.6 0 -10 Z" fill="#fff" />
        </svg>
      ))}

      {/* the painted patient: clean plate + current expression */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="scene-img" src={`${sc.src}/plate.webp`} alt="" style={rect(sc.plate)} />
      {/* happy never blinks (its eyes are already closed), so it has no blink frame */}
      {used.map((m) => (m === "happy" ? [m] : [m, `${m}_blink`])).flat().map((name) => {
        const isBlink = name.endsWith("_blink");
        const base = name.replace("_blink", "");
        const on = shown(base) && (isBlink ? blink : !blink || base === "happy");
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={name} className="scene-img scene-face" src={`${sc.src}/face_${name}.webp`} alt=""
            style={{ ...rect(sc.face), opacity: on ? 1 : 0, transition: isBlink || blink ? "none" : "opacity .35s ease" }} />
        );
      })}
      {mood === "worried" && (
        <svg className="scene-sweat" viewBox="0 0 20 28" style={{
          left: L(sc.sweat[0] - 6), top: T(sc.sweat[1] - 11), width: L(12), height: T(20), transform: `rotate(${sc.sweat[2]}deg)`,
        }}>
          <path d="M10 1 C 14 9, 19 14, 19 19 a9 9 0 0 1 -18 0 C 1 14, 6 9, 10 1 Z" fill="#9ed4f2" stroke="#2a2e3a" strokeWidth="1.8" />
          <ellipse cx="7" cy="18" rx="2" ry="3" fill="#fff" opacity=".85" />
        </svg>
      )}
    </div>
  );
}
