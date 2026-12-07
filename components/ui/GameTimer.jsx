"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import GameIcon from "@/components/GameIcon";

// Countdown shared across the dental room & sub-rooms via a sessionStorage deadline.
// ≤ 3:00 → amber, ≤ 1:30 → red (+pulse +warning box). At 0 → force the diagnosis.
export default function GameTimer({ id, active = true, minutes = 6, onTimeUp }) {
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
  const color = danger ? "var(--opd-danger-text)" : warn ? "var(--opd-amber-d)" : "var(--opd-purple)";
  // text needs 4.5:1 on white: amber and brand blue are too light, so numbers/words use their dark shades
  const textColor = danger ? color : warn ? "var(--opd-score-text)" : "var(--opd-accent-text)";
  const showWarn = active && warn && left > 0;
  const warnText = danger ? "Hurry — time's almost up!" : "Time is running low!";

  return (
    <div style={{ position: "relative", display: "inline-flex" }}>
      {showWarn && (
        <div style={{ position: "absolute", bottom: "calc(100% + 12px)", left: "50%", whiteSpace: "nowrap", background: "#fff", border: `2px solid ${color}`, color: textColor, fontSize: 14, padding: "6px 14px", borderRadius: "var(--opd-radius)", boxShadow: "var(--opd-shadow-1)", animation: "bubble-bob 1.1s ease-in-out infinite" }}>
          <GameIcon name="hud/hourglass" size="sm" style={{ marginRight: 4 }} />{warnText}
          <span style={{ position: "absolute", top: "100%", left: "50%", transform: "translateX(-50%)", width: 0, height: 0, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderTop: `8px solid ${color}` }} />
        </div>
      )}
      <div className="hud-score" style={{ gap: 9, borderColor: warn ? color : "var(--opd-line)", borderWidth: warn ? 2 : undefined, animation: danger ? "opd-pulse 1s ease-in-out infinite" : "none" }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2M9 2h6" />
        </svg>
        <span className="num" style={{ color: textColor, fontVariantNumeric: "tabular-nums", display: "inline-block", width: "2.5em", textAlign: "center" }}>{mm}:{ss}</span>
      </div>
    </div>
  );
}
