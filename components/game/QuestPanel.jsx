"use client";

import { useMemo, useRef } from "react";
import { useDialogFocus } from "@/components/ui/Overlay";

// Objective tracker — reads live progress from sessionStorage for the case.
// `tick` is bumped by the page whenever progress changes so this recomputes.
const gv = (id, k) => { try { return sessionStorage.getItem(`opd:${id}:${k}`); } catch { return null; } };
const jv = (id, k) => { try { return JSON.parse(sessionStorage.getItem(`opd:${id}:${k}`) || "null"); } catch { return null; } };

const ICON = {
  tooth: <path d="M7 3c-2 0-3 2-3 4 0 3 1 5 2 9 .4 1.6 2 1.6 2.4 0 .6-2 1-4 1.6-4s1 2 1.6 4c.4 1.6 2 1.6 2.4 0 1-4 2-6 2-9 0-2-1-4-3-4-1 0-2 .6-3 .6S8 3 7 3z" />,
  puzzle: <path d="M5 5h5a1.5 1.5 0 1 1 3 0h6v6a1.5 1.5 0 1 0 0 3v5h-6a1.5 1.5 0 1 0-3 0H5v-5a1.5 1.5 0 1 1 0-3z" />,
  flask: <path d="M9 3h6M10 3v5l-4 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-4-9V3" />,
  grid: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 3v18" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></>,
  clip: <><rect x="6" y="4" width="12" height="16" rx="2" /><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 10h6M9 14h6" /></>,
};

function build(id, data) {
  const done = jv(id, "done") || {};
  const jig = gv(id, "jig") === "1";
  const qx = jv(id, "q:xray") || {}; const qh = jv(id, "q:histo") || {}; const qt = jv(id, "q:treatment") || {};
  const cwSolved = (jv(id, "cwsolved") || []).length;
  const dxDone = gv(id, "dx") === "1";
  const xrayN = (data.xray_quiz || []).length;
  const histoN = (data.histo_quiz || []).length;
  const txN = (data.treatment_quiz || []).length;
  const matchOn = !!(data.histo_match && data.histo_match.enabled !== false && Array.isArray(data.histo_match.boxes) && data.histo_match.boxes.length);
  const matchN = matchOn ? data.histo_match.boxes.length : 0;
  const matchSolved = (jv(id, "match") || []).length;
  const cwOn = !matchOn && !!(data.histo_crossword && data.histo_crossword.enabled !== false && Array.isArray(data.histo_crossword.entries) && data.histo_crossword.entries.length);
  const cwN = cwOn ? data.histo_crossword.entries.length : 0;

  const items = [];
  // quiz items count ANSWERED (done when all answered, regardless of how many were correct)
  const quiz = (key, label, icon, locked, prog, total, goto) => {
    const a = Math.min(Number(prog.answered) || 0, total);
    items.push({ key, label, icon, goto, state: locked ? "locked" : a >= total && total > 0 ? "done" : "count", count: `${a}/${total}` });
  };
  items.push({ key: "clinical", label: "Clinical examination", icon: "tooth", goto: "room/clinical", state: done.clinical ? "done" : "todo" });
  items.push({ key: "jig", label: "X-ray reassembly", icon: "puzzle", goto: "room/xray", state: !done.clinical ? "locked" : (jig || done.xray) ? "done" : "todo" });
  if (xrayN > 0) quiz("qx", "X-ray lab quiz", "flask", !done.clinical, qx, xrayN, "room/xray");
  if (matchOn) items.push({ key: "match", label: "Histology labeling", icon: "grid", state: !done.xray ? "locked" : done.histo || matchSolved >= matchN ? "done" : "count", count: `${matchSolved}/${matchN}` });
  if (cwOn) items.push({ key: "cw", label: "Histology crossword", icon: "grid", bonus: true, action: !done.xray ? null : "crossword", state: !done.xray ? "locked" : cwSolved >= cwN ? "done" : "count", count: `${cwSolved}/${cwN}` });
  if (histoN > 0) quiz("qh", "Histology quiz", "flask", !done.xray, qh, histoN, "room/histo");
  items.push({ key: "dx", label: "Final diagnosis", icon: "search", goto: "diagnosis", state: !done.histo ? "locked" : dxDone ? "done" : "todo" });
  if (txN > 0) quiz("tx", "Treatment plan", "clip", !dxDone, qt, txN, "diagnosis");
  return items;
}

export default function QuestPanel({ open, onClose, id, data, tick, onOpenCrossword, onGo }) {
  const items = useMemo(() => (data ? build(id, data) : []), [id, data, tick, open]);
  const doneCount = items.filter((i) => i.state === "done").length;
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
  const panelRef = useRef(null);
  useDialogFocus(panelRef, open, onClose);

  return (
    <>
      {open && <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 1190, background: "var(--opd-scrim)", backdropFilter: "blur(2px)", animation: "opd-fade .2s ease both" }} />}
      <aside ref={panelRef} role="dialog" aria-modal="true" aria-label="Quests" aria-hidden={!open} inert={open ? undefined : ""} style={{ position: "fixed", top: 0, right: 0, bottom: 0, width: "min(340px, 90vw)", zIndex: 1200, background: "linear-gradient(180deg,#ffffff,#eef6fb)", borderLeft: "2px solid var(--opd-line)", boxShadow: "-12px 0 40px rgba(31,95,168,.25)", transform: open ? "translateX(0)" : "translateX(105%)", transition: "transform .28s cubic-bezier(.2,.8,.2,1)", display: "flex", flexDirection: "column" }}>
        {/* header */}
        <div style={{ background: "var(--opd-purple-d)", color: "#fff", padding: "18px 20px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
            <h2 style={{ fontSize: 19, letterSpacing: 1, flex: 1, margin: 0, fontWeight: "inherit" }}>QUESTS</h2>
            <button onClick={onClose} aria-label="Close quests" style={{ width: 44, height: 44, borderRadius: 10, border: "none", background: "rgba(255,255,255,.18)", color: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div style={{ marginTop: 12, fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, letterSpacing: 0.5 }}>{doneCount}/{items.length} COMPLETE</div>
          <div style={{ marginTop: 6, height: 8, borderRadius: 6, background: "rgba(255,255,255,.25)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg,#ffe49a,var(--opd-amber))", borderRadius: 6, transition: "width .4s ease" }} />
          </div>
        </div>

        {/* list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "14px 14px 22px", display: "flex", flexDirection: "column", gap: 9 }}>
          {items.map((it) => {
            const done = it.state === "done";
            const locked = it.state === "locked";
            const isCw = it.action === "crossword";
            const clickable = !locked && ((isCw && onOpenCrossword) || (!done && it.goto && onGo));
            const onClick = !clickable ? undefined : () => {
              onClose();
              if (isCw) onOpenCrossword(); else onGo(it.goto);
            };
            return (
              <button type="button" key={it.key} onClick={onClick} disabled={!clickable} aria-label={`${it.label}: ${done ? "done" : locked ? "locked" : it.state === "count" ? it.count : "to do"}`}
                style={{ width: "100%", textAlign: "left", fontFamily: "inherit", minHeight: 60, display: "flex", alignItems: "center", gap: 12, padding: "11px 13px", borderRadius: 14, background: done ? "#e9faf0" : "#fff", border: `2px solid ${done ? "#bfe8cf" : locked ? "#e6eef5" : "var(--opd-line)"}`, opacity: locked ? 0.7 : 1, cursor: clickable ? "pointer" : "default", boxShadow: done ? "none" : "0 4px 12px rgba(31,95,168,.07)" }}>
                <span style={{ width: 38, height: 38, flex: "none", borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", background: done ? "linear-gradient(180deg,#5fe0a0,#21b378)" : locked ? "#c3d2df" : "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))" }}>
                  {locked
                    ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                    : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICON[it.icon]}</svg>}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, color: "var(--opd-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.label}{it.bonus && <span style={{ fontSize: 11, color: "var(--opd-amber-text)", marginLeft: 6 }}>bonus</span>}</div>
                  {clickable && <div style={{ fontSize: 11.5, color: "var(--opd-purple-d)", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{isCw ? "Tap to open ▸" : "Go here ▸"}</div>}
                </div>
                {done ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--opd-ok)" strokeWidth="3" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                ) : it.state === "count" ? (
                  <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 14, color: "var(--opd-purple-d)", background: "#eef6fb", padding: "3px 10px", borderRadius: 20 }}>{it.count}</span>
                ) : locked ? null : (
                  <span style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid var(--opd-line)" }} />
                )}
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
}
