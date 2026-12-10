import { createClient } from "@supabase/supabase-js";

// ดึงค่าจากไฟล์ .env.local 
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// บังคับสร้าง Client เสมอ (ถ้าหาคีย์ไม่เจอ จะใส่ค่า dummy หลอกไว้ก่อนเพื่อไม่ให้เว็บพังเพราะค่า null)
// Reads (GET/HEAD) retry with exponential backoff on 429 / 5xx / network errors, so a busy
// moment with a whole class online slows a request down instead of breaking the page.
// Writes and auth calls (POST/PATCH/…) are never retried here: repeating them could double
// a save or burn more of the sign-in rate limit.
const RETRY_DELAYS = [400, 1200, 3000];
async function retryingFetch(input, init) {
  const method = (init?.method || (input && input.method) || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") return fetch(input, init);
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(input, init);
      if ((res.status === 429 || res.status >= 500) && i < RETRY_DELAYS.length) {
        await new Promise((r) => setTimeout(r, RETRY_DELAYS[i] + Math.random() * 250));
        continue;
      }
      return res;
    } catch (e) {
      if (init?.signal?.aborted || i >= RETRY_DELAYS.length) throw e;
      await new Promise((r) => setTimeout(r, RETRY_DELAYS[i] + Math.random() * 250));
    }
  }
}

export const supabase = createClient(
  url || "https://dummy.supabase.co",
  anonKey || "dummy-key",
  { global: { fetch: retryingFetch } }
);

// ตัวแปรเช็กว่าใส่คีย์จริงหรือยัง (เก็บไว้เผื่อส่วนอื่นของเว็บเรียกใช้)
export const supabaseEnabled = Boolean(url && anonKey);