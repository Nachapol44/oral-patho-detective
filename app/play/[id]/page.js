"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { clearRun } from "@/lib/run";
import { firstImage } from "@/lib/firstImage";
import { useAuth } from "@/context/AuthContext";

export default function Interphase() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { id } = useParams();
  const [pct, setPct] = useState(0);
  const [unlocked, setUnlocked] = useState(null); // null = checking, true = ok, false = locked
  const navigated = useRef(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  // fresh start each time a case is launched (also clears the legit-entry marker)
  useEffect(() => { clearRun(id); }, [id]);

  // gate: only the first case, or one whose previous case has been played, may be entered
  useEffect(() => {
    if (loading || !user) return;
    let alive = true;
    (async () => {
      if (String(id) === "0") { // tutorial — always open, never locked
        try { sessionStorage.setItem(`opd:${id}:play`, "1"); } catch {}
        setUnlocked(true);
        return;
      }
      const { data: caseRows } = await supabase.from("cases").select("id, published").gt("id", 0).eq("published", true).order("sort_order", { ascending: true, nullsFirst: false }).order("id", { ascending: true });
      if (!alive || !caseRows) return;
      const idx = caseRows.findIndex((c) => String(c.id) === String(id));
      if (idx === -1) { router.replace("/stages"); return; } // not found or unpublished
      if (idx > 0) {
        const prevId = caseRows[idx - 1].id;
        const { data: prog } = await supabase.from("student_progress").select("case_id").eq("user_id", user.id).eq("case_id", prevId).limit(1);
        if (!alive) return;
        if (!prog || prog.length === 0) { setUnlocked(false); router.replace("/stages"); return; }
      }
      try { sessionStorage.setItem(`opd:${id}:play`, "1"); } catch {}
      setUnlocked(true);
    })();
    return () => { alive = false; };
  }, [loading, user, id, router]);

  // loading-bar animation
  useEffect(() => {
    if (loading || !user) return;
    firstImage([   // warm the dental-room background while the loader plays
      supabase.storage.from("image").getPublicUrl(`background/${id}_clinic_room.png`).data.publicUrl,
      supabase.storage.from("image").getPublicUrl(`background/0_clinic_room.png`).data.publicUrl,
    ]);
    const duration = 1100; // short: the bar is a transition, not a wait
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min(100, Math.round(((now - start) / duration) * 100));
      setPct(p);
      if (p < 100) raf = requestAnimationFrame(tick); // stop once full
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user]);

  // navigate only once the bar is full AND the case is confirmed unlocked
  useEffect(() => {
    if (pct >= 100 && unlocked === true && !navigated.current) {
      navigated.current = true;
      router.replace(`/play/${id}/room/clinical`);
    }
  }, [pct, unlocked, id, router]);

  return (
    <main className="opd" style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div className="teeth-bg" />

      <div className="opd-logo" style={{ textAlign: "center" }}>
        <div className="l1">ORAL PATHO</div>
        <div className="l2">DETECTIVE</div>
        <div><span className="sub">CASE {id}</span></div>
      </div>

      {/* loading bar */}
      <div style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "12vh", width: "min(64vw, 760px)" }}>
        <span style={{ position: "absolute", right: 0, top: -44, background: "#fff", border: "2px solid var(--opd-line)", color: "var(--opd-purple-d)", padding: "3px 14px", borderRadius: 20, fontSize: 16, boxShadow: "0 4px 12px rgba(31,95,168,.18)" }}>
          {pct}%
        </span>

        <div className="loadbar-track" role="progressbar" aria-label="Loading case" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className="loadbar-fill" style={{ width: `${pct}%` }}>
            <div className="loadbar-shine" />
          </div>
          {/* magnifier riding the tip */}
          <div className="loadbar-tip" style={{ left: `${Math.max(4, pct)}%` }}>
            <span style={{ width: 38, height: 38, borderRadius: "50%", background: "#fff", border: "2px solid var(--opd-purple)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 10px rgba(31,95,168,.3)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--opd-purple-d)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg>
            </span>
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: 18, color: "var(--opd-purple-d)", fontSize: 15 }}>
          <span className="loader-dots">{pct >= 100 && unlocked !== true ? "Checking case access" : "Opening the case file"}</span>
        </div>
      </div>
    </main>
  );
}
