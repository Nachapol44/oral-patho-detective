import { getAllCases } from "@/lib/cases";
import HomeClient from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function Home() {
  const cases = await getAllCases();
  
  // 🚨 [จุดเช็กเด็ดขาด] พ่นดูเลยว่าตอนนี้เครื่องใช้ URL กับ Key ตัวไหนอยู่!
  console.log("📡 URL ที่ระบบกำลังใช้:", process.env.NEXT_PUBLIC_SUPABASE_URL);
  console.log("🔑 KEY ที่ระบบกำลังใช้:", process.env.SUPABASE_SERVICE_ROLE_KEY ? "มีค่า (ตื่นแล้ว)" : "ไม่มีค่า (ว่างเปล่า/undefined)");
  console.log("📦 จำนวนด่านที่เซิร์ฟเวอร์ดึงมาได้:", cases.length, "ด่าน");

  return <HomeClient cases={cases} />;
}