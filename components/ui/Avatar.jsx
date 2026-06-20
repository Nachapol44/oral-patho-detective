"use client";

// Profile avatar = a user-uploaded image (src). No image → person icon fallback.
export default function Avatar({ src, size = 64, ring = true }) {
  return (
    <span
      style={{
        position: "relative", width: size, height: size, flex: "none", borderRadius: "50%",
        overflow: "hidden", background: "linear-gradient(180deg,#dcefff,#bfe0f6)",
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        border: ring ? `${Math.max(2, size / 22)}px solid #fff` : "none",
        boxShadow: "0 6px 16px rgba(31,95,168,.3)",
      }}
    >
      {/* person fallback (shows when there's no image or it fails to load) */}
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.95 }}>
        <circle cx="12" cy="9" r="3.6" /><path d="M5 20a7 7 0 0 1 14 0" />
      </svg>
      {src && (
        <img src={src} alt="avatar" onError={(e) => { e.currentTarget.style.display = "none"; }}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      )}
    </span>
  );
}
