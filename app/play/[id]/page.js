"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import ToothMascot from "@/components/ui/ToothMascot";

const TYPES = ["incisor", "canine", "premolar", "molar"];

export default function Interphase() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { id } = useParams();
  const [pct, setPct] = useState(0);
  const [tipType, setTipType] = useState("incisor"); // random tooth (set after mount to avoid hydration mismatch)
  const navigated = useRef(false);

  useEffect(() => {
    setTipType(TYPES[Math.floor(Math.random() * TYPES.length)]);
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  // fresh start each time a case is launched from stage select
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.removeItem(`opd:${id}:talked`);
      sessionStorage.removeItem(`opd:${id}:done`);
      sessionStorage.removeItem(`opd:${id}:asked`);
      sessionStorage.removeItem(`opd:${id}:findings`);
      sessionStorage.removeItem(`opd:${id}:deadline`);
      sessionStorage.removeItem(`opd:${id}:fileSeen`);
      sessionStorage.removeItem(`opd:${id}:evSeen`);
      const m = new URLSearchParams(window.location.search).get("mode") === "b" ? "b" : "a";
      sessionStorage.setItem(`opd:${id}:mode`, m);
    } catch {}
  }, [id]);

  useEffect(() => {
    if (loading || !user) return;

    const img = new window.Image();
    img.src = "/bg/clinic-1.png";

    const duration = 2600;
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min(100, Math.round(((now - start) / duration) * 100));
      setPct(p);
      if (p < 100) raf = requestAnimationFrame(tick);
      else if (!navigated.current) {
        navigated.current = true;
        router.replace(`/play/${id}/clinic`);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loading, user, id, router]);

  return (
    <main className="opd" style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div className="teeth-bg" />

      {/* center title (teeth background, same as home) */}
      <div className="opd-logo" style={{ textAlign: "center" }}>
        <div className="l1">ORAL PATHO</div>
        <div className="l2">DETECTIVE</div>
        <div>
          <span className="sub">CASE {id}</span>
        </div>
      </div>

      {/* loading bar */}
      <div style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "12vh", width: "min(64vw, 760px)" }}>
        {/* static percentage at the far right */}
        <span
          style={{
            position: "absolute",
            right: 0,
            top: -44,
            background: "#fff",
            border: "2px solid var(--opd-line)",
            color: "var(--opd-purple)",
            padding: "3px 14px",
            borderRadius: 20,
            fontSize: 16,
            boxShadow: "0 4px 12px rgba(113,1,147,.18)",
          }}
        >
          {pct}%
        </span>

        <div className="loadbar-track">
          <div className="loadbar-fill" style={{ width: `${pct}%` }}>
            <div className="loadbar-shine" />
          </div>
          {/* random tooth riding the tip */}
          <div className="loadbar-tip" style={{ left: `${Math.max(4, pct)}%` }}>
            <ToothMascot type={tipType} size={40} />
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: 18, color: "#8a6fa0", fontFamily: "'IBM Plex Sans Thai', sans-serif", fontSize: 15 }}>
          <span className="loader-dots">Preparing the clinic</span>
        </div>
      </div>
    </main>
  );
}
