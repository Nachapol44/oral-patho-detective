"use client";

import { useEffect } from "react";

// Anti-cheat: if the player switches tab / backgrounds the app for more than
// THRESHOLD ms while playing, flag this case as suspicious (per-case, in sessionStorage).
const THRESHOLD = 3000;

export default function AwayWatch({ id, active = true }) {
  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    let hiddenAt = null;
    const onVis = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else {
        if (hiddenAt && Date.now() - hiddenAt > THRESHOLD) {
          try { sessionStorage.setItem(`opd:${id}:suspicious`, "1"); } catch {}
        }
        hiddenAt = null;
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [id, active]);
  return null;
}
