"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import LoadingScreen from "@/components/ui/LoadingScreen";
import LogoutButton from "@/components/ui/LogoutButton";
import Modal, { modalBtn } from "@/components/ui/Modal";
import Avatar from "@/components/ui/Avatar";
import { compressImage, IMAGE_PRESETS } from "@/lib/compressImage";

export default function Home() {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();
  const [totalPts, setTotalPts] = useState(0);
  const [rank, setRank] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [open, setOpen] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [avatarInput, setAvatarInput] = useState(null); // URL of uploaded picture
  const [avatar, setAvatar] = useState(null);
  const [avBusy, setAvBusy] = useState(false);
  const [avErr, setAvErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
      .then(({ data }) => setIsAdmin(["admin", "editor"].includes((data?.role || "").toLowerCase())));
    // avatar fetched separately so a missing column never breaks the page
    supabase.from("profiles").select("avatar").eq("id", user.id).maybeSingle()
      .then(({ data }) => { if (data?.avatar) setAvatar(data.avatar); });
  }, [user]);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase.from("student_progress").select("user_id, case_id, score"),
      supabase.from("profiles").select("id, role"),
    ]).then(([{ data }, { data: profRows }]) => {
      // ranking counts only students (role "User") — exclude admins / editors
      const blocked = new Set();
      (profRows || []).forEach((p) => { if (["admin", "editor"].includes((p.role || "").toLowerCase())) blocked.add(p.id); });
      const totals = {};
      let playedAny = false; // any case (tutorial or a real stage) → no longer a newcomer
      (data || []).forEach((r) => {
        if (r.user_id === user.id) playedAny = true;
        if (Number(r.case_id) === 0) return; // tutorial doesn't count toward points
        if (blocked.has(r.user_id) && r.user_id !== user.id) return;
        totals[r.user_id] = (totals[r.user_id] || 0) + (Number(r.score) || 0);
      });
      const mine = totals[user.id] || 0;
      setTotalPts(mine);
      setRank(Object.values(totals).filter((v) => v > mine).length + 1);
      setIsNew(!playedAny); // only nudge to the tutorial if they've never played anything
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const dn0 = user.user_metadata?.display_name;
    const nm = dn0 && dn0 !== "-" ? dn0 : user.email ? user.email.split("@")[0] : "Player";
    supabase.from("profiles").upsert({ id: user.id, display_name: nm }).then(() => {});
  }, [user]);

  if (loading || !user) return <LoadingScreen />;

  const dn = user.user_metadata?.display_name;
  const playerName = dn && dn !== "-" ? dn : user.email ? user.email.split("@")[0] : "Player";

  function openEdit() { setNameInput(dn && dn !== "-" ? dn : ""); setAvatarInput(avatar); setAvErr(""); setOpen(true); }
  async function onPickAvatar(e) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const file = await compressImage(picked, IMAGE_PRESETS.avatar); // phone photos → ~20 KB WebP
    setAvBusy(true); setAvErr("");
    const path = `avatar/${user.id}.png`;
    const { error } = await supabase.storage.from("image").upload(path, file, { upsert: true, contentType: file.type });
    if (error) { setAvErr(error.message); setAvBusy(false); return; }
    const url = supabase.storage.from("image").getPublicUrl(path).data.publicUrl + `?t=${Date.now()}`;
    setAvatarInput(url);
    setAvBusy(false);
  }
  async function save() {
    setSaving(true);
    const nm = nameInput.trim() || (user.email ? user.email.split("@")[0] : "Player");
    await supabase.auth.updateUser({ data: { display_name: nameInput.trim() || "-" } });
    await supabase.from("profiles").upsert({ id: user.id, display_name: nm });
    try { await supabase.from("profiles").update({ avatar: avatarInput }).eq("id", user.id); } catch {}
    setAvatar(avatarInput);
    setSaving(false);
    setOpen(false);
  }

  return (
    <main className="opd" style={{ position: "fixed", inset: 0 }}>
      <div className="teeth-bg" />
      <div className="opd-corner home-version" style={{ right: 24, top: 16, color: "var(--opd-muted)", fontSize: 13 }}>v1.0.0 · build 2026</div>

      {isAdmin && (
        <Link href="/admin" title="Admin panel" style={{ position: "fixed", left: 24, top: 18, zIndex: 10, display: "inline-flex", alignItems: "center", gap: 8, textDecoration: "none", padding: "9px 16px", borderRadius: 14, background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff", fontSize: 15, boxShadow: "0 5px 0 var(--opd-purple-d), 0 10px 20px rgba(31,95,168,.35)" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 4v5c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V7z" /><path d="M9.5 12l1.8 1.8L15 10" /></svg>
          Admin
        </Link>
      )}

      <div className="home-main" style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", overflowY: "auto", padding: "16px" }}>
        <div className="opd-logo" style={{ marginBottom: "5vh" }}>
          <div className="l1">
            <span className="dec">
              O
              {/* detective deerstalker hat, tipped over the O */}
              <svg className="hat" viewBox="0 0 80 60" xmlns="http://www.w3.org/2000/svg">
                <ellipse cx="40" cy="44" rx="36" ry="11" fill="#6f5436" />
                <ellipse cx="40" cy="42" rx="24" ry="8" fill="#8a6843" />
                <path d="M12 44 Q12 14 40 11 Q68 14 68 44 Z" fill="#9c7a4f" />
                <path d="M40 11 V44" stroke="#7a5c3a" strokeWidth="2.5" />
                <path d="M22 24 Q40 18 58 24" stroke="#7a5c3a" strokeWidth="2" fill="none" />
                <circle cx="40" cy="11" r="4.5" fill="#6b4f33" />
              </svg>
            </span>
            RAL PATHO
          </div>
          <div className="l2">
            <span className="word">
              DETECTIVE
              {/* magnified copy of the word — clipped to the travelling lens circle */}
              <span className="mag" aria-hidden="true">DETECTIVE</span>
              {/* magnifying glass: convex (domed) glass, mostly clear so the enlarged letters show through */}
              <svg className="roam-lens" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <radialGradient id="lensGlass" cx="36%" cy="28%" r="80%">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.5)" />
                    <stop offset="38%" stopColor="rgba(210,236,255,0.14)" />
                    <stop offset="100%" stopColor="rgba(150,200,245,0.1)" />
                  </radialGradient>
                </defs>
                <line x1="29" y1="29" x2="44" y2="44" stroke="#b9701a" strokeWidth="7" strokeLinecap="round" />
                <line x1="29" y1="29" x2="44" y2="44" stroke="#f5a623" strokeWidth="4" strokeLinecap="round" />
                <circle cx="19" cy="19" r="15" fill="url(#lensGlass)" stroke="#f5a623" strokeWidth="4.5" />
                <circle cx="19" cy="19" r="15" fill="none" stroke="#fff" strokeWidth="1.4" opacity="0.85" />
                {/* convex shine */}
                <ellipse cx="13" cy="11.5" rx="4.5" ry="2.6" fill="rgba(255,255,255,0.85)" transform="rotate(-32 13 11.5)" />
              </svg>
            </span>
          </div>
          <div><span className="sub">CLINICAL CASE FILES</span></div>
        </div>

        <div style={{ width: "min(440px, 100%)", display: "flex", flexDirection: "column", gap: 12 }}>
          <Link href="/stages" className="opd-btn btn-play">
            <svg className="ic" viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z" fill="currentColor" /></svg>
            PLAY
          </Link>
          <Link href="/play/0" className={"opd-btn btn-2" + (isNew ? " tut-glow" : "")} style={{ position: "relative" }}>
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M7 9v5c0 1.5 2.2 3 5 3s5-1.5 5-3V9" /></svg>
            Tutorial
            {isNew && <span className="home-new" style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", fontSize: 12, background: "var(--opd-amber)", color: "#5a3a00", padding: "4px 11px", borderRadius: 20, boxShadow: "0 3px 8px rgba(245,144,20,.4)" }}>New? Start here!</span>}
          </Link>
          <div style={{ display: "flex", gap: 12 }}>
            <Link href="/leaderboard" className="opd-btn btn-sm">
              <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M9 18h6M10 20h4M12 13v5" /></svg>
              Leaderboard
            </Link>
            <button onClick={openEdit} className="opd-btn btn-sm">
              <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
              Profile
            </button>
          </div>
          {/* phones: the profile card sits here, under the buttons, instead of floating over them */}
          <div className="home-profile-inline">
            <ProfileCard avatar={avatar} playerName={playerName} rank={rank} totalPts={totalPts} onEdit={openEdit} />
          </div>
        </div>
      </div>

      <LogoutButton />

      {/* profile card — avatar + name + stats, all in one (fixed bottom-right on wide screens) */}
      <div className="home-profile-fixed" style={{ position: "fixed", right: 28, bottom: 22, width: 226 }}>
        <ProfileCard avatar={avatar} playerName={playerName} rank={rank} totalPts={totalPts} onEdit={openEdit} />
      </div>

      {/* profile popup — avatar + name, account */}
      <Modal open={open} onClose={() => !saving && setOpen(false)} title="Profile" size="md"
        footer={
          <>
            <button style={modalBtn.ghost} onClick={() => setOpen(false)} disabled={saving}>Cancel</button>
            <button style={modalBtn.primary} onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          </>
        }>
        <div style={{ textAlign: "left", fontFamily: "'IBM Plex Sans Thai',sans-serif" }}>
          {/* profile picture upload */}
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 18 }}>
            <Avatar src={avatarInput} size={72} />
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, letterSpacing: 0.5, color: "var(--opd-purple-d)", marginBottom: 8 }}>PROFILE PICTURE</div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <label className="opd-btn btn-2" style={{ width: "auto", padding: "8px 16px", fontSize: 14, cursor: avBusy ? "default" : "pointer" }}>
                  {avBusy ? "Uploading…" : "Upload image"}
                  <input type="file" accept="image/*" onChange={onPickAvatar} disabled={avBusy} style={{ display: "none" }} />
                </label>
                {avatarInput && <button onClick={() => setAvatarInput(null)} style={{ background: "none", border: "none", color: "var(--opd-bad)", cursor: "pointer", fontSize: 14, minHeight: 44, padding: "0 8px" }}>Remove</button>}
              </div>
              {avErr && <div role="alert" style={{ color: "var(--opd-bad)", fontSize: 13, marginTop: 6 }}>{avErr}</div>}
            </div>
          </div>

          <label htmlFor="pf-name" style={{ fontSize: 13, color: "var(--opd-muted)", display: "block", marginBottom: 6 }}>Display name</label>
          <input id="pf-name" className="opd-input" value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder={user.email ? user.email.split("@")[0] : "Your name"} style={{ marginBottom: 16 }} />

          <div style={{ fontSize: 13, color: "var(--opd-muted)", display: "block", marginBottom: 6 }}>Account</div>
          <div className="opd-input" style={{ background: "#f4f8fc", color: "var(--opd-muted)", userSelect: "all" }}>{user.email}</div>
        </div>
      </Modal>
    </main>
  );
}

// avatar + name + rank / points — one component, placed fixed (desktop) or inline (phones)
function ProfileCard({ avatar, playerName, rank, totalPts, onEdit }) {
  return (
    <div className="opd-card" style={{ width: "100%", padding: 0, overflow: "hidden" }}>
      <div className="pc-band" style={{ height: 58, background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", position: "relative" }}>
        <button onClick={onEdit} aria-label="Edit profile" title="Edit profile"
          style={{ position: "absolute", top: 7, right: 7, width: 44, height: 44, borderRadius: 11, border: "none", background: "rgba(255,255,255,.92)", color: "var(--opd-purple-d)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 3px 8px rgba(0,0,0,.18)" }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
        </button>
      </div>
      <div className="pc-row">
        <div className="pc-av" style={{ display: "flex", justifyContent: "center", marginTop: -38 }}>
          <div style={{ borderRadius: "50%", border: "4px solid #fff", background: "#fff", boxShadow: "0 6px 16px rgba(31,95,168,.25)" }}>
            <Avatar src={avatar} size={72} ring={false} />
          </div>
        </div>
        <div className="pc-name" style={{ textAlign: "center", padding: "8px 14px 4px", minWidth: 0 }}>
          <div title={playerName} style={{ fontSize: 18, color: "var(--opd-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{playerName}</div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 4, marginTop: 3, fontSize: 12, letterSpacing: 0.5, color: "var(--opd-muted)" }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg>
            Detective
          </div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "stretch", marginTop: 10, borderTop: "1px solid var(--opd-line)" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "11px 4px" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--opd-purple-d)", fontSize: 18 }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M9 18h6M10 20h4M12 13v5" /></svg>
            #{rank ?? "—"}
          </span>
          <span style={{ fontSize: 11, letterSpacing: 1.2, color: "var(--opd-muted)" }}>RANK</span>
        </div>
        <div style={{ width: 1, background: "var(--opd-line)", margin: "9px 0" }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "11px 4px" }}>
          <span style={{ fontSize: 18, color: "var(--opd-amber-text)" }}>{totalPts.toLocaleString()}</span>
          <span style={{ fontSize: 11, letterSpacing: 1.2, color: "var(--opd-muted)" }}>POINTS</span>
        </div>
      </div>
    </div>
  );
}
