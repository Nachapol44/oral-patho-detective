import { notFound } from "next/navigation";
// ❌ ลบของเก่าออก: import { getCase } from "@/lib/cases";
//  เปลี่ยนมาเรียกใช้ฟังก์ชันแปลง schéma ตัวจริงจาก caseData.js
import { fetchCaseDataById } from "@/lib/caseData"; 
import GameShell from "@/components/GameShell";

export const dynamic = "force-dynamic";

export default async function PlayPage({ params }) {
  // 🔄 เปลี่ยนมาใช้ฟังก์ชัน fetchCaseDataById ที่มีท่อกรองคีย์ correct_diagnosis
  const caseData = await fetchCaseDataById(params.id);
  
  if (!caseData) notFound();

  // 🛠️ ดู Log รอบนี้ได้เลย คีย์เฉลยจะถูกจับยัดเข้ากล่องอย่างถูกต้องสมบูรณ์!
  console.log("==========================================");
  console.log("🔥 เช็คข้อมูลเคสที่ Server ดึงมาได้ (PlayPage ตัวแก้ไขใหม่):");
  console.log(caseData);
  console.log("==========================================");

  return <GameShell caseData={caseData} />;
}