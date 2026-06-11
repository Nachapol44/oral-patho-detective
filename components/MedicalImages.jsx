"use client";

import { useGame } from "@/context/GameContext";

// eslint-disable-next-line @next/next/no-img-element
export default function MedicalImages({ query }) {
  // 📥 ดึงข้อมูล Case Data (`c`) จาก Context มาใช้งานตรงๆ
  const { c } = useGame();

  // 💡 ตัวช่วยสืบสวน: เปิด F12 (Console) ดูได้เลยว่าได้รับคำว่าอะไรมาดึงรูป
  console.log("ต้องการดึงรูปภาพ DB สำหรับคำว่า:", query);

  // 🔎 ค้นหารูปภาพใน Database ตาม query โดยสมมติโครงสร้าง DB ไว้ดังนี้:
  // c = {
  //   ...,
  //   medicalImages: {
  //     "เงาที่รากฟัน": ["/image/cases/c1/xray1.png", "/image/cases/c1/xray2.png"],
  //     "รอยโรคสีแดง": ["/image/cases/c1/clinical1.png"],
  //     "microscopic": ["/image/cases/c1/histo1.png"]
  //   }
  // }
  // (ถ้าโครงสร้างจริงของพี่เก็บไว้ที่อื่น เช่น c.background แก้ไขตรง medicalImages ได้เลยครับ)
  const dbImages = c.medicalImages?.[query] || [];

  // ❌ กรณีไม่พบรูปภาพใน Database สำหรับ query นี้
  if (!dbImages || dbImages.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-line bg-page/50 p-4 text-center text-sm text-muted">
        ⚠️ ไม่พบรูปภาพประกอบสำหรับ &ldquo;{query}&rdquo; ใน Database ของเคสนี้
      </div>
    );
  }

  // ✅ กรณีพบรูปภาพใน Database: แสดงผลเป็น Grid 3 คอลัมน์ (แสดงเฉพาะรูปที่มีอยู่จริง)
  return (
    <div>
      {/* ปรับ Grid ให้ยืดหยุ่น ถ้ามี 1 รูปก็เต็มช่อง ถ้ามีเยอะก็เรียงกัน */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {dbImages.map((imgPath, i) => (
          <div 
            key={i} 
            className="aspect-square overflow-hidden rounded-xl border-2 border-slate-100 bg-white shadow-inner"
          >
            <img
              src={imgPath} // Path รูปภาพภายในโปรเจกต์ (e.g., /image/...)
              alt={`${query} - Image ${i + 1}`}
              loading="lazy"
              className="h-full w-full object-cover" // object-cover เพื่อให้รูปตัดเต็มช่องสวยงาม
            />
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted italic">
        * รูปภาพจริงจาก Database เคสคนไข้
      </p>
    </div>
  );
}