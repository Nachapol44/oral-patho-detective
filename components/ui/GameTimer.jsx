"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

// how long the time-up notice stays before the run is submitted and the summary opens
const TIMEUP_NOTICE_MS = 1800;

// Countdown shared across the dental room & sub-rooms via a sessionStorage deadline.
// ≤ 3:00 → amber, ≤ 1:30 → red (+pulse +warning box). At 0 → a short time-up notice, then
// onTimeUp (diagnosis page: auto-submit) or the diagnosis page (rooms), which submits and
// opens the summary.
export default function GameTimer({ id, active = true, minutes = 6, onTimeUp }) {
  const router = useRouter();
  const [left, setLeft] = useState(minutes * 60);
  const [over, setOver] = useState(false);
  const onTimeUpRef = useRef(onTimeUp);
  onTimeUpRef.current = onTimeUp; // latest callback without restarting the countdown each render

  useEffect(() => {
    if (!active) return;
    let dl = Number(sessionStorage.getItem(`opd:${id}:deadline`));
    if (!dl || Number.isNaN(dl)) {
      dl = Date.now() + minutes * 60 * 1000;
      try { sessionStorage.setItem(`opd:${id}:deadline`, String(dl)); } catch {}
    }
    let iv;
    const tick = () => {
      const rem = Math.max(0, Math.round((dl - Date.now()) / 1000));
      setLeft(rem);
      if (rem <= 0) {
        clearInterval(iv);
        try { sessionStorage.setItem(`opd:${id}:timeup`, "1"); } catch {}
        setOver(true);
      }
    };
    tick();
    iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [active, id, minutes]);

  // time-up: show the notice, then hand over (its own effect so a re-render can't cancel it)
  useEffect(() => {
    if (!over) return;
    const t = setTimeout(() => {
      if (onTimeUpRef.current) onTimeUpRef.current();
      else router.replace(`/play/${id}/diagnosis`);
    }, TIMEUP_NOTICE_MS);
    return () => clearTimeout(t);
  }, [over, id, router]);

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  const danger = left <= 90;            // ≤ 1:30
  const warn = left <= 180;             // ≤ 3:00
  const color = danger ? "#e0356b" : warn ? "var(--opd-amber-d)" : "var(--opd-purple)"; // ring/icon colour
  const textColor = danger ? "#c4245a" : warn ? "var(--opd-score-text)" : "var(--opd-accent-text)"; // digits + chip text at AA
  const showWarn = active && warn && left > 0;
  const warnText = danger ? "Hurry — time's almost up!" : "Time is running low!";

  return (
    <div style={{ position: "relative", display: "inline-flex" }}>
      {over && typeof document !== "undefined" && createPortal(
        <div role="alert" style={{ position: "fixed", inset: 0, zIndex: 3000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "rgba(59,42,68,.45)", backdropFilter: "blur(3px)" }}>
          <div className="opd-card" style={{ width: "min(92vw, 380px)", padding: "26px 24px 24px", textAlign: "center", border: "3px solid #e0356b", animation: "opd-pop .25s ease-out both" }}>
            <span style={{ display: "inline-flex", width: 64, height: 64, borderRadius: "50%", alignItems: "center", justifyContent: "center", background: "#fdeef2", border: "2px solid #e0356b", marginBottom: 10 }}>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#c4245a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
            </span>
            <div style={{ fontSize: 12.5, letterSpacing: 1.5, color: "#c4245a" }}>TIME'S UP</div>
            <div style={{ fontSize: 30, color: "var(--opd-ink)", margin: "2px 0 8px", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>หมดเวลา!</div>
            <div style={{ fontSize: 15, color: "#6d6577", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>Submitting what you have<span className="loader-dots" /></div>
          </div>
        </div>,
        document.body
      )}
      {showWarn && (
        <div style={{ position: "absolute", bottom: "calc(100% + 12px)", left: "50%", whiteSpace: "nowrap", background: "#fff", border: `2px solid ${color}`, color: textColor, fontSize: 14, padding: "6px 14px", borderRadius: 16, boxShadow: "0 6px 16px rgba(0,0,0,.16)", animation: "bubble-bob 1.1s ease-in-out infinite" }}>
          ⏳ {warnText}
          <span style={{ position: "absolute", top: "100%", left: "50%", transform: "translateX(-50%)", width: 0, height: 0, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderTop: `8px solid ${color}` }} />
        </div>
      )}
      <div className="hud-score" style={{ gap: 9, borderColor: warn ? color : "var(--opd-line)", animation: danger ? "opd-pulse 1s ease-in-out infinite" : "none" }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2M9 2h6" />
        </svg>
        <span className="num" style={{ color: textColor, fontVariantNumeric: "tabular-nums", display: "inline-block", width: "2.5em", textAlign: "center" }}>{mm}:{ss}</span>
      </div>
    </div>
  );
}
