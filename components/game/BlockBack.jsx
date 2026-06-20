"use client";

import { useEffect } from "react";

// Anti-cheat: disable the browser Back button while a case is in progress.
// We seed an extra history entry and re-push it on every popstate, so "Back"
// can never leave the gameplay screen. Players must use the in-game buttons.
export default function BlockBack() {
  useEffect(() => {
    const push = () => { try { window.history.pushState(null, "", window.location.href); } catch {} };
    push(); // seed one entry so the first Back has something to consume
    const onPop = () => push(); // re-trap on every Back attempt
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return null;
}
