"use client";

import { useEffect, useRef } from "react";

// Shared full-screen overlay for every in-game popup (patient record, clinical report,
// x-ray jigsaw, quiz intro, …) so they all behave the same:
//   • role="dialog" + aria-modal, labelled by `label`
//   • Esc and a click on the backdrop call onClose (only when onClose is given)
//   • focus moves inside on open, Tab stays inside, focus returns to the opener on close
//   <Overlay label="Patient record" onClose={close} z={1000}>…card…</Overlay>
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function useDialogFocus(ref, active = true, onClose) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!active) return;
    const el = ref.current;
    if (!el) return;
    const opener = document.activeElement;
    const items = () => [...el.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null || n === document.activeElement);
    // first focusable control (skip the close button when there is a better target)
    const first = items().find((n) => !n.classList.contains("opd-close")) || items()[0] || el;
    try { first.focus({ preventScroll: true }); } catch {}
    const onKey = (e) => {
      if (e.key === "Escape" && closeRef.current) { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== "Tab") return;
      const list = items();
      if (!list.length) { e.preventDefault(); return; }
      const i = list.indexOf(document.activeElement);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); list[list.length - 1].focus(); }
      else if (!e.shiftKey && i === list.length - 1) { e.preventDefault(); list[0].focus(); }
    };
    el.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("keydown", onKey);
      try { opener && opener.focus && opener.focus({ preventScroll: true }); } catch {}
    };
  }, [ref, active]);
}

export function CloseButton({ onClick, label = "Close", style }) {
  return (
    <button type="button" className="opd-close" onClick={onClick} aria-label={label} title={label} style={style}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  );
}

export default function Overlay({ label, onClose, z = 1000, children, style, scrim = true }) {
  const ref = useRef(null);
  useDialogFocus(ref, true, onClose);
  return (
    <div ref={ref} className="opd opd-overlay" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
      onClick={onClose ? (e) => { if (e.target === e.currentTarget) onClose(); } : undefined}
      style={{ zIndex: z, ...(scrim ? null : { background: "transparent", backdropFilter: "none" }), ...style }}>
      {children}
    </div>
  );
}
