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
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--opd-purple-d)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" />
        </svg>
      </div>
      <div style={{ fontSize: 20, color: "var(--opd-purple-d)", letterSpacing: 1 }}>{label}</div>
    </main>
  );
}
