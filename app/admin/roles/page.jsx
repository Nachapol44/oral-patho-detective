"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import Modal, { modalBtn } from "@/components/ui/Modal";

const norm = (r) => { const v = (r || "").toLowerCase(); return v === "admin" ? "admin" : v === "editor" ? "editor" : "User"; };
const BADGE = {
  admin: { label: "ADMIN", color: "#fff", bg: "var(--opd-purple)", border: "none" },
  editor: { label: "EDITOR", color: "#5a3a00", bg: "var(--opd-amber)", border: "none" },
  User: { label: "USER", color: "#6d6577", bg: "#eef3f9", border: "1px solid var(--opd-line)" },
};

async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export default function AdminRoles() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");
  const [confirm, setConfirm] = useState(null); // { user, role } pending demotion from admin

  async function load() {
    setMsg("");
    const res = await fetch("/api/admin/users", { headers: await authHeaders() });
    const json = await res.json();
    if (!res.ok) { setMsg("✗ " + (json.error || res.status)); setRows([]); return; }
    setRows(json.users || []);
  }
  useEffect(() => { load(); }, []);

  async function setRole(userId, role) {
    setBusy(userId); setMsg("");
    const res = await fetch("/api/admin/role", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ userId, role }),
    });
    const json = await res.json();
    setBusy("");
    if (!res.ok) { setMsg("✗ " + (json.error || res.status)); return; }
    setMsg("✓ Updated");
    load();
  }

  function onChangeRole(u, newRole) {
    if (norm(u.role) === "admin" && newRole !== "admin") setConfirm({ user: u, role: newRole }); // confirm demotion
    else setRole(u.id, newRole);
  }

  const filtered = (rows || []).filter((u) => u.email.toLowerCase().includes(q.trim().toLowerCase()));
  const cell = { fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 14, padding: "9px 12px", borderRadius: 10, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-ink)", outline: "none" };

  return (
    <div>
      <h1 style={{ fontSize: 28, color: "var(--opd-purple)", marginBottom: 4 }}>Roles</h1>
      <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "#6d6577", fontSize: 14, marginBottom: 18 }}>
        <b>User</b> = play only · <b>Editor</b> = build &amp; edit cases · <b>Admin</b> = everything incl. roles. New accounts default to User.
      </p>

      {msg && <div style={{ background: msg[0] === "✓" ? "#eafaf0" : "#fdeef2", border: `1px solid ${msg[0] === "✓" ? "#bfe8cf" : "#f6c9d6"}`, color: msg[0] === "✓" ? "#15803d" : "#b91c4b", borderRadius: 12, padding: "10px 14px", marginBottom: 14, fontSize: 14 }}>{msg}</div>}

      <input style={{ ...cell, width: "100%", marginBottom: 14 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by email…" />

      {rows === null ? (
        <div style={{ color: "#9a8aa6", padding: 20 }}>Loading…</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((u) => {
            const cur = norm(u.role);
            const isSelf = user && u.id === user.id;
            const b = BADGE[cur];
            return (
              <div key={u.id} className="opd-card" style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 16px" }}>
                <span style={{ width: 40, height: 40, flex: "none", borderRadius: "50%", background: "#eef6fb", color: "var(--opd-purple)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>{(u.email || "?")[0].toUpperCase()}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 15, color: "var(--opd-ink)", wordBreak: "break-all" }}>{u.email} {isSelf && <span style={{ fontSize: 12, color: "#8a98a8" }}>(you)</span>}</div>
                  <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, color: "#8a98a8", wordBreak: "break-all" }}>{u.id}</div>
                </div>
                <span style={{ fontSize: 12, letterSpacing: 1, color: b.color, background: b.bg, border: b.border, padding: "3px 10px", borderRadius: 20 }}>{b.label}</span>
                <select
                  value={cur}
                  disabled={busy === u.id || (isSelf && cur === "admin")}
                  title={isSelf && cur === "admin" ? "You can't change your own admin" : ""}
                  onChange={(e) => onChangeRole(u, e.target.value)}
                  style={{ ...cell, padding: "8px 10px", cursor: "pointer", opacity: isSelf && cur === "admin" ? 0.5 : 1 }}
                >
                  <option value="User">User</option>
                  <option value="editor">Editor</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            );
          })}
          {filtered.length === 0 && <div className="opd-card" style={{ padding: 24, textAlign: "center", color: "#6d6577" }}>No users found.</div>}
        </div>
      )}

      <Modal open={!!confirm} onClose={() => setConfirm(null)} size="sm" title="Demote admin?"
        icon={<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#e0356b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg>}
        footer={<>
          <button style={modalBtn.ghost} onClick={() => setConfirm(null)}>Cancel</button>
          <button style={{ ...modalBtn.primary, background: "#e0356b", boxShadow: "0 6px 16px rgba(224,53,107,.35)" }} onClick={() => { const c = confirm; setConfirm(null); setRole(c.user.id, c.role); }}>Change to {confirm?.role}</button>
        </>}>
        Change <b style={{ color: "var(--opd-ink)" }}>{confirm?.user?.email}</b> from <b>Admin</b> to <b>{confirm?.role}</b>?
      </Modal>
    </div>
  );
}
