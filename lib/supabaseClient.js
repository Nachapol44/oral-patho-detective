import { createClient } from "@supabase/supabase-js";

// ดึงค่าจากไฟล์ .env.local 
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// บังคับสร้าง Client เสมอ (ถ้าหาคีย์ไม่เจอ จะใส่ค่า dummy หลอกไว้ก่อนเพื่อไม่ให้เว็บพังเพราะค่า null)
export const supabase = createClient(
  url || "https://dummy.supabase.co", 
  anonKey || "dummy-key"
);

// ตัวแปรเช็กว่าใส่คีย์จริงหรือยัง (เก็บไว้เผื่อส่วนอื่นของเว็บเรียกใช้)
export const supabaseEnabled = Boolean(url && anonKey);