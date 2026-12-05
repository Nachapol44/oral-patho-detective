"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CASE_MINUTES } from "@/lib/score";

// Countdown shared across the dental room & sub-rooms via a sessionStorage deadline.
// ≤ 3:00 → amber, ≤ 1:30 → red (+pulse +warning box). At 0 → force the diagnosis.
export default function GameTimer({ id, active = true, minutes = CASE_MINUTES, onTimeUp }) {
  const router = useRouter();
  const [left, setLeft] = useState(minutes * 60);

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
        if (onTimeUp) onTimeUp(); else router.replace(`/play/${id}/diagnosis`);
      }
    };
    tick();
    iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [active, id, minutes, router, onTimeUp]);

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  const danger = left <= 90;            // ≤ 1:30
  const warn = left <= 180;             // ≤ 3:00
  const color = danger ? "var(--opd-bad)" : warn ? "var(--opd-amber-text)" : "var(--opd-purple-d)";
  const showWarn = active && warn && left > 0;
  const warnText = danger ? "Hurry — time's almost up!" : "Time is running low!";

  return (
    <div style={{ position: "relative", display: "inline-flex" }}>
      {showWarn && (
        <div style={{ position: "absolute", bottom: "calc(100% + 12px)", left: "50%", whiteSpace: "nowrap", background: "#fff", border: `2px solid ${color}`, color, fontSize: 13, padding: "6px 14px", borderRadius: 16, boxShadow: "0 6px 16px rgba(0,0,0,.16)", animation: "bubble-bob 1.1s ease-in-out 3" }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "-2px", marginRight: 5 }}><path d="M6 2h12M6 22h12M7 2v4a5 5 0 0 0 10 0V2M7 22v-4a5 5 0 0 1 10 0v4" /></svg>
          {warnText}
          <span style={{ position: "absolute", top: "100%", left: "50%", transform: "translateX(-50%)", width: 0, height: 0, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderTop: `8px solid ${color}` }} />
        </div>
      )}
      <div className="hud-score" role="timer" aria-label={`Time left ${mm}:${ss}`} style={{ gap: 9, borderColor: warn ? color : "var(--opd-line)", animation: danger ? "opd-pulse 1s ease-in-out infinite" : "none" }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2M9 2h6" />
        </svg>
        <span className="num" style={{ color, fontVariantNumeric: "tabular-nums", display: "inline-block", width: "2.5em", textAlign: "center" }}>{mm}:{ss}</span>
      </div>
    </div>
  );
}
