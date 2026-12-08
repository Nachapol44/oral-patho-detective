"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  // motion only: steps finished since the panel was last opened pop once
  const seenDone = useRef(null);
  const [fresh, setFresh] = useState([]);
  useEffect(() => {
    if (!open) return;
    const now = items.filter((i) => i.state === "done").map((i) => i.key);
    setFresh(seenDone.current ? now.filter((k) => !seenDone.current.includes(k)) : []);
    seenDone.current = now;
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const nextIdx = items.findIndex((i) => i.state !== "done" && i.state !== "locked"); // the step to do now

  return (
    <>
      {open && <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 1190, background: "rgba(8,28,52,.35)", backdropFilter: "blur(2px)", animation: "opd-fade .2s ease both" }} />}
      <aside style={{ position: "fixed", top: 0, right: 0, bottom: 0, width: "min(340px, 90vw)", zIndex: 1200, background: "var(--opd-page)", borderLeft: "var(--opd-border)", boxShadow: "-4px 0 0 var(--opd-outline)", transform: open ? "translateX(0)" : "translateX(105%)", transition: "transform .32s cubic-bezier(.4,1.3,.5,1)", display: "flex", flexDirection: "column" }}>
        {/* header */}
        <div style={{ background: "var(--opd-accent-bar)", color: "#fff", padding: "18px 20px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <GameIcon name="hud/quests" size="md" />
            <span style={{ fontSize: 19, letterSpacing: 1, flex: 1 }}>QUESTS</span>
            <button onClick={onClose} aria-label="Close" className="opd-close">×</button>
          </div>
          <div style={{ marginTop: 12, fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, letterSpacing: 0.5, opacity: 0.9 }}>{doneCount}/{items.length} COMPLETE</div>
          <div style={{ marginTop: 6, height: 8, borderRadius: 6, background: "rgba(255,255,255,.25)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg,#ffe49a,var(--opd-amber))", borderRadius: 6, transition: "width .4s ease" }} />
          </div>
        </div>

        {/* list — a vertical stepper: the rail and numbered nodes show the order, the next step stands out */}
        <ol style={{ flex: 1, overflowY: "auto", listStyle: "none", margin: 0, padding: "16px 14px 22px 12px", display: "flex", flexDirection: "column" }}>
          {items.map((it, idx) => {
            const done = it.state === "done";
            const locked = it.state === "locked";
            const isCw = it.action === "crossword";
            const clickable = !locked && ((isCw && onOpenCrossword) || (!done && it.goto && onGo));
            const isNext = idx === nextIdx;
            const prevDone = idx > 0 && items[idx - 1].state === "done";
            const onClick = !clickable ? undefined : () => {
              onClose();
              if (isCw) onOpenCrossword(); else onGo(it.goto);
            };
            const Tag = clickable ? "button" : "div";
            const rail = (on) => ({ flex: 1, width: 3, borderRadius: 2, background: on ? "var(--opd-success)" : "var(--opd-disabled)" });
            return (
              <li key={it.key} style={{ display: "flex", gap: 10, alignItems: "stretch" }}>
                {/* rail + step node */}
                <div aria-hidden style={{ width: 28, flex: "none", display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <span style={{ height: 14, ...rail(prevDone), visibility: idx === 0 ? "hidden" : "visible", flex: "none" }} />
                  <span className={"quest-node" + (open && isNext ? " is-next" : "") + (open && done && fresh.includes(it.key) ? " just-done" : "")} style={{ width: 28, height: 28, flex: "none", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontFamily: "'IBM Plex Mono',monospace", fontWeight: 600, border: "var(--opd-border)", background: done ? "var(--opd-success)" : isNext ? "var(--opd-accent)" : "var(--opd-surface)", color: done || isNext ? "#fff" : locked ? "var(--opd-muted)" : "var(--opd-ink)" }}>{idx + 1}</span>
                  <span style={{ ...rail(done), visibility: idx === items.length - 1 ? "hidden" : "visible" }} />
                </div>
                {/* step card */}
                <Tag onClick={onClick} type={clickable ? "button" : undefined} className={clickable ? "quest-go" : undefined}
                  style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, margin: "4px 0", padding: isNext ? "12px 13px" : "9px 12px", minHeight: 48, textAlign: "left", font: "inherit", color: "inherit", borderRadius: "var(--opd-radius)", background: done ? "var(--opd-success-bg)" : locked ? "var(--opd-surface-2)" : "var(--opd-surface)", border: clickable ? "var(--opd-border)" : done ? "2px solid #bfe8cf" : locked ? "2px dashed var(--opd-disabled)" : "var(--opd-chip-border)", boxShadow: clickable ? "var(--opd-shadow-1)" : "none", cursor: clickable ? "pointer" : "default" }}>
                  <span style={{ width: 38, height: 38, flex: "none", borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", background: done ? "var(--opd-surface)" : locked ? "var(--opd-disabled)" : "var(--opd-page)", opacity: locked ? 0.7 : 1 }}>
                    {locked
                      ? <GameIcon name="feedback/lock" size="md" />
                      : (it.icon === "tooth"
                        ? <img src="/tooth.png" alt="" aria-hidden width={24} height={24} style={{ objectFit: "contain" }} />
                        : <GameIcon name={QICON[it.icon] || "hud/quests"} size="md" />)}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: isNext ? 15.5 : 14.5, fontWeight: isNext ? 600 : 500, color: locked ? "var(--opd-muted)" : "var(--opd-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.label}{it.bonus && <span style={{ fontSize: 14, color: "var(--opd-score-text)", marginLeft: 6 }}>bonus</span>}</div>
                    {clickable && <div style={{ fontSize: 14, color: "var(--opd-accent-text)", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>{isCw ? "Tap to open" : "Go here"}</div>}
                  </div>
                  {done ? (
                    <GameIcon alt="เสร็จแล้ว" name="feedback/check" size="md" />
                  ) : it.state === "count" ? (
                    <span className="opd-chip" style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, color: "var(--opd-accent-text)", padding: "2px 9px" }}>{it.count}</span>
                  ) : null}
                  {clickable && <span aria-hidden style={{ flex: "none", fontSize: 16, color: "var(--opd-accent-text)" }}>▸</span>}
                </Tag>
              </li>
            );
          })}
        </ol>
      </aside>
    </>
  );
}
