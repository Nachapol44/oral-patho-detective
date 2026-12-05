"use client";

import { useRef } from "react";
import { useDialogFocus, CloseButton } from "./Overlay";

// Central reusable dialog. Used across the whole app; size adapts to context.
// <Modal open onClose title icon footer size="sm|md|lg">body</Modal>
// Accessible: role="dialog", Esc closes, focus is kept inside and returned on close.
const SIZES = { sm: 360, md: 470, lg: 640 };

function ModalBody({ onClose, title, icon, children, footer, size, closable }) {
  const ref = useRef(null);
  useDialogFocus(ref, true, closable ? onClose : null);
  return (
    <div
      ref={ref}
      className="opd opd-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === "string" ? title : undefined}
      tabIndex={-1}
      onClick={(e) => { if (e.target === e.currentTarget && closable) onClose?.(); }}
      style={{ zIndex: 1000 }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: SIZES[size] || SIZES.md,
          background: "#fff",
          border: "3px solid var(--opd-line)",
          borderRadius: 26,
          boxShadow: "0 24px 60px rgba(var(--opd-shadow),.3)",
          padding: "28px 24px 24px",
          position: "relative",
          animation: "opd-pop .22s ease-out both",
        }}
      >
        {closable && <CloseButton onClick={onClose} style={{ background: "transparent", boxShadow: "none" }} />}

        {icon && (
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
            {icon}
          </div>
        )}

        {title && (
          <h2
            style={{
              textAlign: "center",
              fontSize: 24,
              color: "var(--opd-purple-d)",
              marginBottom: 10,
              padding: "0 40px",
            }}
          >
            {title}
          </h2>
        )}

        <div
          style={{
            fontFamily: "'IBM Plex Sans Thai', sans-serif",
            color: "var(--opd-muted)",
            textAlign: "center",
            fontSize: 16,
            lineHeight: 1.6,
            maxHeight: "min(66vh, 560px)",
            overflowY: "auto",
            paddingRight: 4,
          }}
        >
          {children}
        </div>

        {footer && (
          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 24, flexWrap: "wrap" }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Modal({ open, size = "md", closable = true, ...rest }) {
  if (!open) return null;
  return <ModalBody size={size} closable={closable} {...rest} />;
}

// Shared modal button styles (import where needed)
export const modalBtn = {
  ghost: {
    fontFamily: "inherit",
    fontSize: 16,
    minHeight: 44,
    padding: "11px 22px",
    borderRadius: 11,
    border: "2px solid var(--opd-line)",
    background: "#fff",
    color: "var(--opd-ink)",
    cursor: "pointer",
  },
  primary: {
    fontFamily: "inherit",
    fontSize: 16,
    minHeight: 44,
    padding: "11px 24px",
    borderRadius: 11,
    border: "none",
    background: "var(--opd-purple-d)",
    color: "#fff",
    cursor: "pointer",
    boxShadow: "0 6px 16px rgba(var(--opd-shadow),.3)",
  },
};
