"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Modal, { modalBtn } from "@/components/ui/Modal";
import ToothMascot from "@/components/ui/ToothMascot";

// Logout icon (bottom-left) + confirmation modal.
export default function LogoutButton() {
  const { signOut } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function doLogout() {
    setBusy(true);
    await signOut();
    router.replace("/login");
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Log out"
        style={{
          position: "fixed",
          left: 20,
          bottom: 20,
          width: 54,
          height: 54,
          borderRadius: 14,
          background: "#fff",
          border: "2px solid var(--opd-line)",
          color: "var(--opd-purple)",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 5px 14px rgba(113,1,147,.12)",
          zIndex: 10,
        }}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="M16 17l5-5-5-5" />
          <path d="M21 12H9" />
        </svg>
      </button>

      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        size="sm"
        title="Log Out?"
        icon={<ToothMascot type="incisor" size={64} />}
        footer={
          <>
            <button style={modalBtn.ghost} onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </button>
            <button style={modalBtn.primary} onClick={doLogout} disabled={busy}>
              {busy ? "Logging out…" : "Log Out"}
            </button>
          </>
        }
      >
        You&apos;ll need to sign in again to continue.
      </Modal>
    </>
  );
}
