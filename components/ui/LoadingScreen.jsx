import ToothMascot from "./ToothMascot";

// Reusable full-screen loading — segmented ring with a colour-chase + cute tooth.
export default function LoadingScreen({ label = "Loading…" }) {
  return (
    <main
      className="opd"
      style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28 }}
    >
      <div className="teeth-bg" />
      <div className="opd-spinner">
        {Array.from({ length: 12 }).map((_, i) => (
          <span
            key={i}
            className="seg"
            style={{
              transform: `rotate(${i * 30}deg) translateY(-48px)`,
              animationDelay: `${(i * 1.1) / 12}s`,
              background: `hsl(${290 - i * 7}, 72%, 58%)`,
            }}
          />
        ))}
        <ToothMascot type="incisor" size={56} blush={false} />
      </div>
      <div style={{ fontSize: 22, color: "var(--opd-purple)", letterSpacing: 1 }}>{label}</div>
    </main>
  );
}
