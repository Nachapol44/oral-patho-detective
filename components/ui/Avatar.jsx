"use client";
import GameIcon from "@/components/GameIcon";

// Profile avatar = a user-uploaded image (src). No image → person icon fallback.
export default function Avatar({ src, size = 64, ring = true }) {
  return (
    <span
      style={{
        position: "relative", width: size, height: size, flex: "none", borderRadius: "50%",
        overflow: "hidden", background: "linear-gradient(180deg,#dcefff,#bfe0f6)",
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        border: ring ? `${Math.max(2, size / 22)}px solid #fff` : "none",
        boxShadow: "0 0 0 2px var(--opd-outline)",
      }}
    >
      {/* person fallback (shows when there's no image or it fails to load) */}
      <GameIcon name="exam/patient-avatar" size={Math.round(size * 0.9)} />
      {src && (
        <img src={src} alt="รูปโปรไฟล์" onError={(e) => { e.currentTarget.style.display = "none"; }}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      )}
    </span>
  );
}
