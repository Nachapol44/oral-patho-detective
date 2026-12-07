"use client";

import { useMemo } from "react";
import GameIcon from "@/components/GameIcon";

// Objective tracker — reads live progress from sessionStorage for the case.
// `tick` is bumped by the page whenever progress changes so this recomputes.
const gv = (id, k) => { try { return sessionStorage.getItem(`opd:${id}:${k}`); } catch { return null; } };
const jv = (id, k) => { try { return JSON.parse(sessionStorage.getItem(`opd:${id}:${k}`) || "null"); } catch { return null; } };

// quest row icons (generated PNGs in public/icons; "tooth" uses /tooth.png)
const QICON = { puzzle: "exam/puzzle-piece", flask: "exam/flask", grid: "exam/crossword-grid", search: "hud/magnifier", clip: "hud/quests" };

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

  return (
    <>
      {open && <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 1190, background: "rgba(8,28,52,.35)", backdropFilter: "blur(2px)", animation: "opd-fade .2s ease both" }} />}
      <aside style={{ position: "fixed", top: 0, right: 0, bottom: 0, width: "min(340px, 90vw)", zIndex: 1200, background: "linear-gradient(180deg,#ffffff,#eef6fb)", borderLeft: "2px solid var(--opd-line)", boxShadow: "-12px 0 40px rgba(31,95,168,.25)", transform: open ? "translateX(0)" : "translateX(105%)", transition: "transform .32s cubic-bezier(.4,1.3,.5,1)", display: "flex", flexDirection: "column" }}>
        {/* header */}
        <div style={{ background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", padding: "18px 20px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <GameIcon name="hud/quests" size={22} />
            <span style={{ fontSize: 19, letterSpacing: 1, flex: 1 }}>QUESTS</span>
            <button onClick={onClose} aria-label="Close" style={{ width: 32, height: 32, borderRadius: 9, border: "none", background: "rgba(255,255,255,.2)", color: "#fff", fontSize: 19, cursor: "pointer" }}>×</button>
          </div>
          <div style={{ marginTop: 12, fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, letterSpacing: 0.5, opacity: 0.9 }}>{doneCount}/{items.length} COMPLETE</div>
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
              <div key={it.key} onClick={onClick}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 13px", borderRadius: 14, background: done ? "#e9faf0" : "#fff", border: `2px solid ${done ? "#bfe8cf" : locked ? "#e6eef5" : "var(--opd-line)"}`, opacity: locked ? 0.55 : 1, cursor: clickable ? "pointer" : "default", boxShadow: done ? "none" : "0 4px 12px rgba(31,95,168,.07)" }}>
                <span style={{ width: 38, height: 38, flex: "none", borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", background: done ? "linear-gradient(180deg,#5fe0a0,#21b378)" : locked ? "#c3d2df" : "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))" }}>
                  {locked
                    ? <GameIcon name="feedback/lock" size={18} />
                    : (it.icon === "tooth"
                      ? <img src="/tooth.png" alt="" width={22} height={22} style={{ objectFit: "contain" }} />
                      : <GameIcon name={QICON[it.icon] || "hud/quests"} size={22} />)}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, color: "var(--opd-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.label}{it.bonus && <span style={{ fontSize: 11, color: "var(--opd-amber-d)", marginLeft: 6 }}>bonus</span>}</div>
                  {clickable && <div style={{ fontSize: 11.5, color: "var(--opd-purple)", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{isCw ? "Tap to open ▸" : "Go here ▸"}</div>}
                </div>
                {done ? (
                  <GameIcon name="feedback/check" size={22} />
                ) : it.state === "count" ? (
                  <span style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 14, color: "var(--opd-purple)", background: "#eef6fb", padding: "3px 10px", borderRadius: 20 }}>{it.count}</span>
                ) : locked ? null : (
                  <span style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid var(--opd-line)" }} />
                )}
              </div>
            );
          })}
        </div>
      </aside>
    </>
  );
}
