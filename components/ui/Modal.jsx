"use client";

import { useEffect } from "react";

// Central reusable dialog. Used across the whole app; size adapts to context.
// <Modal open onClose title icon footer size="sm|md|lg">body</Modal>
const SIZES = { sm: 360, md: 470, lg: 640 };

export default function Modal({
  open,
  onClose,
  title,
  icon,
  children,
  footer,
  size = "md",
  closable = true,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape" && closable) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, closable]);

  if (!open) return null;

  return (
    <div
      className="opd"
      onClick={() => closable && onClose?.()}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(59,42,68,.45)",
        backdropFilter: "blur(3px)",
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: SIZES[size] || SIZES.md,
          background: "#fff",
          border: "3px solid var(--opd-line)",
          borderRadius: 26,
          boxShadow: "0 24px 60px rgba(113,1,147,.3)",
          padding: 28,
          position: "relative",
          animation: "opd-pop .22s ease-out both",
        }}
      >
        {closable && (
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              position: "absolute",
              top: 14,
              right: 14,
              width: 30,
              height: 30,
              borderRadius: 8,
              border: "none",
              background: "transparent",
              color: "#b9a6c7",
              cursor: "pointer",
              fontSize: 20,
              lineHeight: 1,
            }}
          >
            ×
          </button>
        )}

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
              color: "var(--opd-purple)",
              marginBottom: 10,
            }}
          >
            {title}
          </h2>
        )}

        <div
          style={{
            fontFamily: "'IBM Plex Sans Thai', sans-serif",
            color: "#6d6577",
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
          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 24 }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// Shared modal button styles (import where needed)
export const modalBtn = {
  ghost: {
    fontFamily: "inherit",
    fontSize: 16,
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
    padding: "11px 24px",
    borderRadius: 11,
    border: "none",
    background: "var(--opd-purple)",
    color: "#fff",
    cursor: "pointer",
    boxShadow: "0 6px 16px rgba(113,1,147,.3)",
  },
};
