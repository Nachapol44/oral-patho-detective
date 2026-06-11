"use client";

import { useState } from "react";
import { useGame, STEPS } from "@/context/GameContext";
import CaseImage from "@/components/CaseImage";

// ----------------------------------------------------
// 1. Component หน้าต่าง Popup สำหรับแสดงข้อมูลสืบค้น X-ray (ถอดมาจากหน้า Clinical)
// ----------------------------------------------------
function InvestigationModal({ invKey, onClose }) {
  const { c, runInvestigation, collected, ip } = useGame();
  const inv = c.investigations[invKey];
  const done = collected[invKey];
  const affordable = ip >= inv.cost;

  if (!inv) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl select-none">
        
        {/* ปุ่มปิดกากบาท X */}
        <button 
          onClick={onClose}
          className="absolute -right-3 -top-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-white shadow-lg transition hover:bg-red-500 hover:scale-110"
        >
          ✕
        </button>

        {/* หัวข้อข้อมูล */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="text-xl font-bold text-slate-900">{inv.label}</div>
            <div className="text-sm font-medium text-slate-500">{inv.sublabel}</div>
          </div>
          {!done && (
            <span className="shrink-0 rounded-full bg-purple-100 px-3 py-1 text-sm font-extrabold text-purple drop-shadow-sm">
              −{inv.cost} IP
            </span>
          )}
        </div>

        {/* แสดงผลเมื่อทำการสืบค้น (จ่ายแต้ม) เรียบร้อยแล้ว */}
        {done ? (
          <div className="animate-fade-up space-y-4">
            <div className="overflow-hidden rounded-xl border border-slate-200 shadow-sm bg-black/5">
               <CaseImage src={inv.image} alt={inv.label} caption={inv.caption} />
            </div>
            <p className="rounded-xl bg-amber-50 p-4 text-base font-medium leading-relaxed text-slate-800 border-l-4 border-amber-400">
              {inv.finding}
            </p>
          </div>
        ) : (
          /* หน้าต่างชวนจ่าย IP สแกนหาเบาะแส */
          <div className="py-6 text-center">
            <span className="text-5xl mb-4 block">🔍</span>
            <p className="text-slate-600 mb-6">คุณต้องการจ่าย IP เพื่อสืบค้นข้อมูลส่วนนี้หรือไม่?</p>
            <button
              onClick={() => runInvestigation(invKey)}
              disabled={!affordable}
              className="w-full rounded-xl bg-purple px-6 py-3.5 text-lg font-bold text-white shadow-glow transition-all hover:bg-purple-deep hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none disabled:hover:scale-100"
            >
              {affordable ? `ยืนยันการสืบค้น (−${inv.cost} IP)` : "IP ไม่เพียงพอ"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 2. หน้าจอหลัก StepXray
// ----------------------------------------------------
export default function StepXray() {
  const { c, collected, ip, goTo } = useGame();
  const inv = c.investigations.radiographic; 
  const revealed = collected.radiographic; 
  const [activeModal, setActiveModal] = useState(null);

  const bgImage = "https://hbukhggofgqkijtegnzo.supabase.co/storage/v1/object/public/image/background/xray.png";
  const cost = inv?.cost || 0;
  const affordable = ip >= cost;

  return (
    // 🌍 คอนเทนเนอร์หลัก เต็มหน้าจอ
    <div className="relative w-screen h-screen bg-[#111625] flex items-center justify-center overflow-hidden select-none">
      
      {/* 🖼️ ภาพพื้นหลังห้อง X-ray แบบ object-cover ยืดเต็มพื้นที่ */}
      <img 
        src={bgImage} 
        alt="Xray Room" 
        className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
      />

      {/* 🎯 ปุ่ม Hotspot แว่นขยาย สไตล์แก้วใสแบบ Clinical */}
      <div 
        style={{ top: "43.5%", left: "63.5%" }}
        className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
      >
        <button
          onClick={() => setActiveModal('radiographic')}
          className="group flex flex-col items-center justify-center transition-transform hover:scale-110 active:scale-95"
        >
          <div className={`relative flex h-16 w-16 items-center justify-center rounded-full border-4 shadow-lg backdrop-blur-md transition-colors ${
            revealed ? "border-grey-400 bg-grey-500/80 text-white" : "border-white/80 bg-white/40 text-slate-800"
          }`}>
            
            <span className="text-2xl">{revealed ? "🔍" : "🔍"}</span>

            {!revealed && affordable && (
              <span className="absolute -right-1 -top-1 flex h-5 w-5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex h-5 w-5 rounded-full bg-red-500 border-2 border-white"></span>
              </span>
            )}
          </div>
          
          <span className="mt-2 rounded-lg bg-slate-900/80 px-3 py-1 text-xs font-bold text-white shadow-sm backdrop-blur-sm opacity-0 transition-opacity group-hover:opacity-100 whitespace-nowrap">
            {revealed ? "คลิกเปิดดูภาพ X-ray" : "ตรวจสอบฟิล์ม X-ray"}
          </span>
        </button>
      </div>

      

      {/* 📌 ปุ่มลูกศร `>` เพียว ๆ ตัดขอบดำหนา อยู่มุมขวาล่างสุดของหน้าจอแบบเดียวกับ stepmicro */}
      <div className="absolute bottom-8 right-12 z-[9999]">
        <button 
          onClick={() => goTo(STEPS.EVIDENCE)} 
          className="group relative flex items-center justify-center w-16 h-16 transition-all duration-300 hover:scale-125 hover:translate-x-2 active:scale-95"
          style={{
            filter: "drop-shadow(2px 0 0 #000) drop-shadow(-2px 0 0 #000) drop-shadow(0 2px 0 #000) drop-shadow(0 -2px 0 #000) drop-shadow(0 4px 6px rgba(0,0,0,0.6))"
          }}
          title="กลับหน้าหลักหลักฐาน"
        >
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="white" 
            strokeWidth={3.5} 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            className="w-full h-full"
          >
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* 🖥️ หน้าต่างป๊อปอัปเมื่อกดเปิดดูข้อมูล */}
      {activeModal && (
        <InvestigationModal 
          invKey={activeModal} 
          onClose={() => setActiveModal(null)} 
        />
      )}

    </div>
  );
}