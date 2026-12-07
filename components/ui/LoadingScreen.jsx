import GameIcon from "@/components/GameIcon";
// Reusable full-screen loading — detective "scanner" (no mascot).
export default function LoadingScreen({ label = "Investigating the case…" }) {
  return (
    <main
      className="opd"
      style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24 }}
    >
      <div className="teeth-bg" />
      <div style={{ width: 96, height: 96, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: "6px solid #dcefff", borderTopColor: "var(--opd-purple)", borderRightColor: "var(--opd-purple-l)", animation: "opd-spin .9s linear infinite" }} />
        <GameIcon name="hud/magnifier" size="xl" />
      </div>
      <div style={{ fontSize: 20, color: "var(--opd-purple-d)", letterSpacing: 1 }}>{label}</div>
    </main>
  );
}
