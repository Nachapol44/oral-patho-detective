"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import ToothMascot, { EYE_TYPES, MOUTH_TYPES } from "@/components/ui/ToothMascot";
import LoadingScreen from "@/components/ui/LoadingScreen";
import LogoutButton from "@/components/ui/LogoutButton";
import Modal, { modalBtn } from "@/components/ui/Modal";
import { HexColorPicker, HexColorInput } from "react-colorful";

const TYPES = ["incisor", "canine", "premolar", "molar"];
const SWATCHES = ["#710193", "#2563eb", "#e0509a", "#16a37b", "#f0820e"];

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [totalPts, setTotalPts] = useState(0);

  const [open, setOpen] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [skinType, setSkinType] = useState("incisor");
  const [skinColor, setSkinColor] = useState("#710193");
  const [skinEyes, setSkinEyes] = useState("dot");
  const [skinMouth, setSkinMouth] = useState("smile");
  const [saving, setSaving] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [hex, setHex] = useState("710193");

  function applyHex(v) {
    const clean = v.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
    setHex(clean);
    if (clean.length === 6) setSkinColor("#" + clean);
  }

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("student_progress")
      .select("score")
      .eq("user_id", user.id)
      .then(({ data }) => setTotalPts((data || []).reduce((s, r) => s + (Number(r.score) || 0), 0)));
  }, [user]);

  // ensure this user has a profile row (so they appear on the leaderboard with a name)
  useEffect(() => {
    if (!user) return;
    const dn0 = user.user_metadata?.display_name;
    const nm = dn0 && dn0 !== "-" ? dn0 : user.email ? user.email.split("@")[0] : "Player";
    supabase.from("profiles").upsert({ id: user.id, display_name: nm }).then(() => {});
  }, [user]);

  if (loading || !user) return <LoadingScreen />;

  const dn = user.user_metadata?.display_name;
  const playerName = dn && dn !== "-" ? dn : user.email ? user.email.split("@")[0] : "Player";
  const curType = user.user_metadata?.tooth_type || "incisor";
  const curColor = user.user_metadata?.tooth_color || "#710193";
  const curEyes = user.user_metadata?.tooth_eyes || "dot";
  const curMouth = user.user_metadata?.tooth_mouth || "smile";

  function openEdit() {
    setNameInput(dn && dn !== "-" ? dn : "");
    setSkinType(curType);
    setSkinColor(curColor);
    setSkinEyes(curEyes);
    setSkinMouth(curMouth);
    setHex(curColor.replace("#", ""));
    setCustomOpen(false);
    setOpen(true);
  }
  async function save() {
    setSaving(true);
    await supabase.auth.updateUser({
      data: { display_name: nameInput.trim() || "-", tooth_type: skinType, tooth_color: skinColor, tooth_eyes: skinEyes, tooth_mouth: skinMouth },
    });
    await supabase.from("profiles").upsert({ id: user.id, display_name: nameInput.trim() || (user.email ? user.email.split("@")[0] : "Player") });
    setSaving(false);
    setOpen(false);
  }

  return (
    <main className="opd" style={{ position: "fixed", inset: 0 }}>
      <div className="teeth-bg" />
      <div className="opd-corner" style={{ right: 24, top: 16, color: "#c2afd0", fontSize: 13 }}>v1.0.0 · build 2026</div>

      <div style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div className="opd-logo" style={{ marginBottom: "5vh" }}>
          <div className="l1">ORAL PATHO</div>
          <div className="l2">DETECTIVE</div>
          <div><span className="sub">CLINICAL CASE FILES</span></div>
        </div>

        <div style={{ width: 440, display: "flex", flexDirection: "column", gap: 12 }}>
          <Link href="/stages" className="opd-btn btn-play">
            <svg className="ic" viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z" fill="currentColor" /></svg>
            PLAY
          </Link>
          <Link href="/stages" className="opd-btn btn-2">
            <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></svg>
            Example Case
          </Link>
          <div style={{ display: "flex", gap: 12 }}>
            <Link href="/leaderboard" className="opd-btn btn-sm">
              <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M9 18h6M10 20h4M12 13v5" /></svg>
              Leaderboard
            </Link>
            <Link href="/settings" className="opd-btn btn-sm">
              <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3.2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></svg>
              Settings
            </Link>
          </div>
        </div>
      </div>

      <LogoutButton />

      {/* profile card */}
      <div style={{ position: "fixed", right: 34, bottom: 20, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <div style={{ color: "var(--opd-purple)", fontSize: 17 }}>{playerName}</div>
        <div className="opd-card" style={{ width: 122, height: 152, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", background: "linear-gradient(180deg,#fff,#f4e9fa)" }}>
          <button
            onClick={openEdit}
            title="Edit profile"
            style={{ position: "absolute", top: 8, right: 8, width: 32, height: 32, borderRadius: 9, border: "2px solid var(--opd-line)", background: "#fff", color: "var(--opd-purple)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 3px 8px rgba(113,1,147,.15)" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
          </button>
          <ToothMascot type={curType} color={curColor} eyes={curEyes} mouth={curMouth} size={84} />
        </div>
        <Link href="/profile" className="opd-card" style={{ padding: "11px 20px", fontSize: 15, color: "var(--opd-ink)", textDecoration: "none", boxShadow: "0 5px 14px rgba(113,1,147,.10)" }}>
          Profile · {totalPts.toLocaleString()} pts
        </Link>
      </div>

      {/* edit / customize modal */}
      <Modal
        open={open}
        onClose={() => !saving && setOpen(false)}
        title="Profile"
        size="md"
        icon={<ToothMascot type={skinType} color={skinColor} eyes={skinEyes} mouth={skinMouth} size={84} />}
        footer={
          <>
            <button style={modalBtn.ghost} onClick={() => setOpen(false)} disabled={saving}>Cancel</button>
            <button style={modalBtn.primary} onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          </>
        }
      >
        <div style={{ textAlign: "left" }}>
          {/* display name */}
          <label style={{ fontSize: 13, color: "#6d6577", display: "block", marginBottom: 6 }}>Display Name</label>
          <input
            className="opd-input"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={user.email ? user.email.split("@")[0] : "Your name"}
            style={{ marginBottom: 20 }}
          />

          {/* tooth type */}
          <label style={{ fontSize: 13, color: "#6d6577", display: "block", marginBottom: 8 }}>Tooth</label>
          <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
            {TYPES.map((t) => (
              <button
                key={t}
                onClick={() => setSkinType(t)}
                style={{
                  flex: 1, padding: 6, borderRadius: 12, cursor: "pointer", background: "#fff",
                  border: skinType === t ? "2px solid var(--opd-purple)" : "2px solid var(--opd-line)",
                  boxShadow: skinType === t ? "0 4px 12px rgba(113,1,147,.2)" : "none",
                }}
              >
                <ToothMascot type={t} color={skinColor} size={48} withFace={false} />
              </button>
            ))}
          </div>

          {/* color */}
          <label style={{ fontSize: 13, color: "#6d6577", display: "block", marginBottom: 8 }}>Color</label>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {SWATCHES.map((c) => (
              <span
                key={c}
                onClick={() => { setSkinColor(c); setHex(c.replace("#", "")); }}
                style={{ width: 30, height: 30, borderRadius: "50%", background: c, cursor: "pointer", border: "3px solid #fff", boxShadow: skinColor === c ? `0 0 0 3px ${c}` : "0 0 0 2px var(--opd-line)" }}
              />
            ))}
            {/* custom color: same circle style with a + inside */}
            <button
              onClick={() => setCustomOpen((o) => !o)}
              title="Custom color"
              style={{ width: 30, height: 30, borderRadius: "50%", background: "#fff", cursor: "pointer", color: "var(--opd-purple)", display: "flex", alignItems: "center", justifyContent: "center", border: "3px solid #fff", boxShadow: customOpen ? "0 0 0 3px var(--opd-purple)" : "0 0 0 2px var(--opd-line)" }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            </button>
          </div>

          {customOpen && (
            <div className="opd-card" style={{ marginTop: 12, padding: 14, display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
              {/* visual palette to pick a color */}
              <HexColorPicker color={skinColor} onChange={setSkinColor} style={{ width: "100%", height: 160 }} />
              {/* hex code field (no RGB) */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, alignSelf: "stretch" }}>
                <span style={{ width: 26, height: 26, borderRadius: "50%", background: skinColor, flex: "none", border: "2px solid var(--opd-line)" }} />
                <HexColorInput
                  color={skinColor}
                  onChange={setSkinColor}
                  prefixed
                  className="opd-input"
                  style={{ flex: 1, fontFamily: "monospace", letterSpacing: 1, textTransform: "uppercase" }}
                />
              </div>
            </div>
          )}

          {/* eyes */}
          <label style={{ fontSize: 13, color: "#6d6577", display: "block", margin: "20px 0 8px" }}>Eyes</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {EYE_TYPES.map((e) => (
              <button key={e} onClick={() => setSkinEyes(e)}
                style={{ padding: 4, borderRadius: 12, cursor: "pointer", background: "#fff", border: skinEyes === e ? "2px solid var(--opd-purple)" : "2px solid var(--opd-line)", boxShadow: skinEyes === e ? "0 4px 12px rgba(113,1,147,.2)" : "none" }}>
                <ToothMascot type={skinType} color={skinColor} eyes={e} mouth={skinMouth} size={46} blush={false} />
              </button>
            ))}
          </div>

          {/* mouth */}
          <label style={{ fontSize: 13, color: "#6d6577", display: "block", margin: "20px 0 8px" }}>Mouth</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {MOUTH_TYPES.map((m) => (
              <button key={m} onClick={() => setSkinMouth(m)}
                style={{ padding: 4, borderRadius: 12, cursor: "pointer", background: "#fff", border: skinMouth === m ? "2px solid var(--opd-purple)" : "2px solid var(--opd-line)", boxShadow: skinMouth === m ? "0 4px 12px rgba(113,1,147,.2)" : "none" }}>
                <ToothMascot type={skinType} color={skinColor} eyes={skinEyes} mouth={m} size={46} blush={false} />
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </main>
  );
}
