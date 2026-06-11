import { createClient } from "@supabase/supabase-js";

// 📦 ฟังก์ชันเช็กพลังงานภายในแบบ Dynamic (เช็กตอนรันจริงเท่านั้น ไม่ล็อกตอนบิวด์)
function getSupabaseInstance() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const supabaseEnabled = Boolean(url && anonKey);

  if (!supabaseEnabled) return null;
  return createClient(url, anonKey);
}

// แอบสร้างตัวแปรหลอก Next.js ไว้ข้างนอกให้เรียกใช้ได้เหมือนเดิมโดยไม่พังตอนบิวด์
export const supabaseEnabled = () => {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
};

/**
 * Save one finished game session.
 * Returns { saved: boolean, error?: string }.
 * Never throws — a missing DB should not break the game.
 */
export async function saveSession(row) {
  // 🛠️ เรียกเช็กสถานะและการเชื่อมต่อ "ข้างในฟังก์ชันนี้" แทนสัส!
  if (!supabaseEnabled()) {
    console.info("[supabase] disabled (no env vars) — session not persisted:", row);
    return { saved: false, error: "supabase-disabled" };
  }
  
  try {
    const supabase = getSupabaseInstance();
    if (!supabase) return { saved: false, error: "supabase-init-failed" };

    const { error } = await supabase.from("game_sessions").insert([row]);
    if (error) {
      console.error("[supabase] insert error:", error.message);
      return { saved: false, error: error.message };
    }
    return { saved: true };
  } catch (e) {
    console.error("[supabase] unexpected error:", e);
    return { saved: false, error: String(e) };
  }
}