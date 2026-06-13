"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Countdown shared across clinic & rooms via sessionStorage deadline.
// When it hits 0 → force the diagnosis page.
export default function GameTimer({ id, active = true, minutes = 6 }) {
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
        router.replace(`/play/${id}/diagnosis`);
      }
    };
    tick();
    iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [active, id, minutes, router]);

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  const low = left <= 60;
  const color = low ? "#e0356b" : "var(--opd-purple)";

  return (
    <div className="hud-score" style={{ gap: 9, animation: low ? "opd-pulse 1s ease-in-out infinite" : "none" }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2M9 2h6" />
      </svg>
      <span className="num" style={{ color, fontVariantNumeric: "tabular-nums" }}>{mm}:{ss}</span>
    </div>
  );
}
