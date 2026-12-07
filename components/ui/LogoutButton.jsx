"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Modal, { modalBtn } from "@/components/ui/Modal";
import GameIcon from "@/components/GameIcon";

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
        <GameIcon name="hud/logout" size={26} />
      </button>

      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        size="sm"
        title="Log Out?"
        icon={<span style={{ width: 64, height: 64, borderRadius: "50%", background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", display: "inline-flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 18px rgba(31,95,168,.4)" }}><GameIcon name="hud/logout" size={32} /></span>}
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
