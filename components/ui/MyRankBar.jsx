"use client";

import Avatar from "@/components/ui/Avatar";

// "Your rank" bar pinned under a ranking list (always visible, like a game's
// leaderboard). rank = null → not played yet. staff = admins/editors, who are
// never listed on the board: they still see where their score would place them.
export default function MyRankBar({ rank, name, avatar, value, extra = [], staff = false, compact = false }) {
  const played = rank != null;
  return (
    <div style={{ flex: "none", marginTop: compact ? 10 : 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, margin: compact ? "0 4px 6px" : "0 6px 8px", fontFamily: "'IBM Plex Mono',monospace", fontSize: 11.5, letterSpacing: 1.2, color: "var(--opd-purple)" }}>
        YOUR RANK
        <span style={{ flex: 1, borderTop: "2px dashed var(--opd-line)" }} />
        {staff && <span style={{ fontSize: 10.5, letterSpacing: 0.8, color: "#8a7a98" }}>STAFF · NOT LISTED</span>}
      </div>
      <div style={{
        display: "flex", alignItems: "center", gap: compact ? 11 : 6, padding: compact ? "10px 14px" : "14px 18px", borderRadius: compact ? 14 : 18,
        background: "linear-gradient(135deg,var(--opd-purple-l),var(--opd-purple))", color: "#fff",
        border: "3px solid #fff", boxShadow: "0 10px 24px rgba(31,95,168,.35)",
      }}>
        <div style={{ width: compact ? 30 : 48, display: "flex", justifyContent: compact ? "center" : "flex-start" }}>
          <span style={{ minWidth: compact ? 30 : 38, height: compact ? 30 : 38, padding: "0 6px", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", fontSize: compact ? 15 : 17, color: "var(--opd-purple)", background: "#fff" }}>
            {played ? rank : "–"}
          </span>
        </div>
        <Avatar src={avatar} size={compact ? 34 : 40} ring={false} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: compact ? 15 : 17, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {name} <span style={{ fontSize: compact ? 12 : 13, opacity: 0.85 }}>(you)</span>
          </div>
          {!played && <div style={{ fontSize: 12, opacity: 0.85 }}>Not played yet</div>}
        </div>
        <span style={{ width: compact ? "auto" : 78, textAlign: "right", fontSize: compact ? 18 : 20 }}>{played ? Number(value || 0).toLocaleString() : "–"}</span>
        {extra.map((x, i) => (
          <span key={i} style={{ width: x.width, textAlign: "right", fontSize: x.size || 15, fontVariantNumeric: "tabular-nums", opacity: 0.9 }}>{played ? x.text : "–"}</span>
        ))}
      </div>
    </div>
  );
}
