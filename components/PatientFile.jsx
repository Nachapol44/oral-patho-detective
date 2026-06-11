"use client";

import { useState } from "react";
import { useGame } from "@/context/GameContext";
import { FaFolder, FaTimes } from "react-icons/fa";

export default function PatientFile() {
  const { c } = useGame();
  const [isOpen, setIsOpen] = useState(false);

  // 🎯 ลอจิกทะลวงข้อมูลดักทุกจุด
  const caseRoot = c?.cases || c || {}; 
  
  // 🏷️ ดึงข้อมูล ID และ Title (ชื่อเคส) เผื่อสลับตำแหน่งโครงสร้างในอนาคต
  const caseId = c?.id || caseRoot?.id || "UNKNOWN";
  const caseTitle = c?.title || caseRoot?.title || caseRoot?.name || "เคสชันสูตรลับ";

  // 📝 ดึงฟิลด์ description
  const descriptionText = c?.description || caseRoot?.description || "ไม่มีคำอธิบายเคสคนไข้ในระบบ";
  
  // 📜 ดึงประวัติคนไข้ (คัดกรองจากก้อน c หลักที่โดนหั่นจากหลังบ้านเรียบร้อยแล้ว)
  const historyList = Array.isArray(c?.history) 
    ? c.history 
    : (Array.isArray(caseRoot?.history) ? caseRoot.history : []);
  
  // 🚨 กำหนดอาการสำคัญ (Chief Complaint)
  const chiefComplaintText = c?.chiefComplaint || caseRoot?.chiefComplaint || descriptionText;

  // ส่อง Log ตรวจเช็คความถูกต้องใน Console (F12)
  console.log("=== 🔍 [PatientFile] ตรวจสอบข้อมูลหัวกระดาษ ===");
  console.log("Case ID:", caseId);
  console.log("Case Title:", caseTitle);
  console.log("History List:", historyList);

  return (
    <>
      {/* 📁 ปุ่มไอคอนแฟ้มสีแดง ขอบดำ 3D ยุบตามแรงกดได้สะใจ */}
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center justify-center transition-all hover:scale-110 active:scale-95 active:translate-y-1 focus:outline-none"
        title="เปิดดูประวัติคนไข้"
      >
        <FaFolder 
          size={68} 
          className="text-[#CD5C5C]" 
          style={{
            filter: "drop-shadow(2px 0px 0px #000) drop-shadow(-2px 0px 0px #000) drop-shadow(0px 2px 0px #000) drop-shadow(0px -2px 0px #000) drop-shadow(5px 5px 0px #000)"
          }}
        />
      </button>

      {/* 🎯 หน้าต่าง Pop-up สมุดบันทึกสืบสวนกาง 2 หน้า */}
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm">
          
          {/* ตัวเล่มหนังสือพื้นขาวขอบดำหนา Retro สไตล์การ์ตูน */}
          <div className="relative w-full max-w-3xl rounded-2xl border-4 border-black bg-white p-6 md:p-8 shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] animate-in fade-in zoom-in-95 duration-150 flex flex-col">
            
            {/* ❌ ปุ่มกดปิดมุมขวาบน */}
            <button
              onClick={() => setIsOpen(false)}
              className="absolute -right-3 -top-3 flex h-10 w-10 z-10 items-center justify-center rounded-xl border-4 border-black bg-red-400 font-black text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-red-500 active:translate-y-0.5 active:shadow-none"
            >
              <FaTimes size={18} />
            </button>

            {/* 📝 🌟 หัวกระดาษดีไซน์ใหม่สไตล์แฟ้มสืบสวนลับ 🌟 */}
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-4 border-black bg-amber-50 p-3 rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-mono">
              <div className="flex items-center gap-2">
                <span className="text-2xl">📁</span>
                <div>
                  <div className="text-[10px] font-black text-neutral-400 uppercase tracking-widest leading-none">CASE TITLE</div>
                  <h1 className="text-base md:text-lg font-black text-black uppercase tracking-wide">
                    {caseTitle}
                  </h1>
                </div>
              </div>
              <div className="flex sm:flex-col items-baseline sm:items-end justify-between border-t sm:border-t-0 border-black/10 pt-1 sm:pt-0">
                <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest sm:leading-none">CLASSIFIED ID</span>
                <span className="text-sm md:text-base font-black text-red-600 tracking-wider">
                  #{caseId}
                </span>
              </div>
            </div>

            {/* แผ่นเนื้อหากาง ซ้าย-ขวา */}
            <div className="grid grid-cols-2 gap-4 md:gap-8 divide-x-2 divide-dashed divide-gray-400 flex-1">
              
              {/* 📖 หน้าซ้าย: Medical History */}
              <div className="pr-2 md:pr-4 flex flex-col justify-between">
                <div>
                  <header className="mb-4 border-b-2 border-black pb-2">
                    <h2 className="text-sm md:text-base font-black text-black flex items-center gap-1.5 uppercase tracking-wider">
                      <span>📜</span> Medical History
                    </h2>
                  </header>

                  <div className="text-xs md:text-sm text-black font-bold">
                    <ul className="space-y-3 pl-1 pt-1">
                      {historyList.length > 0 ? (
                        historyList.map((h, i) => (
                          <li key={i} className="flex gap-2 items-start">
                            {/* บับเบิ้ลตัวเลขนำหน้าสไตล์เรโทร */}
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-black text-white text-[10px] font-black">
                              {i + 1}
                            </span>
                            <span className="font-bold text-neutral-800 leading-relaxed">{h}</span>
                          </li>
                        ))
                      ) : (
                        <li className="text-slate-400 font-bold italic list-none py-4 text-center border-2 border-dashed border-neutral-200 rounded-lg">
                          ไม่มีข้อมูลประวัติแยกย่อย
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
                
                <div className="text-center text-[10px] font-black text-slate-400 mt-6 uppercase tracking-wider">PAGE 1</div>
              </div>

              {/* 📖 หน้าขวา: Case Description / Chief Complaint */}
              <div className="pl-4 md:pl-8 flex flex-col justify-between">
                <div>
                  <header className="mb-4 border-b-2 border-black pb-2">
                    <h2 className="text-sm md:text-base font-black text-black flex items-center gap-1.5 uppercase tracking-wider">
                      <span>🚨</span> Chief Complaint
                    </h2>
                  </header>

                  {/* ข้อมูลฟิลด์ description ที่หั่นจากสระอึบั๊กเรียบร้อย */}
                  <div className="text-xs md:text-sm text-neutral-800 font-bold pt-1 leading-relaxed whitespace-pre-line bg-neutral-50 p-3 rounded-xl border border-black/10 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
                    {chiefComplaintText}
                  </div>
                </div>

                <div className="text-center text-[10px] font-black text-slate-400 mt-6 uppercase tracking-wider">PAGE 2</div>
              </div>

            </div>
          </div>
        </div>
      )}
    </>
  );
}