"use client";

import { useGame, STEPS } from "@/context/GameContext";
import { useState, useEffect } from "react";
import HomeButton from "@/components/HomeButton"; // 🏠 นำเข้าปุ่มโฮมขวาล่าง

export default function StepCrimeScene() {
  const { c, goTo } = useGame();
  
  // 🕹️ ระบบคุมการจางหายของป๊อปอัพคำแนะนำ
  const [isInstructionVisible, setIsInstructionVisible] = useState(true);
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    // ⏳ สั่งให้เริ่ม "ค่อยๆ จางหาย" หลังผ่านไป 1 วินาที
    const fadeTimer = setTimeout(() => {
      setIsFading(true);
    }, 3000);

    // ⏳ พอจางหายสนิท สั่งซ่อน Element ไปเลย
    const hideTimer = setTimeout(() => {
      setIsInstructionVisible(false);
    }, 4000);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  // 🎯 ดักจับชื่อเคสทุกวิถีทาง เผื่อมึงดีไซน์โครงสร้างข้อมูลไว้คนละชั้นสัส
  const caseName = c?.name || c?.cases?.name || c?.title || "เคสพยาธิสภาพช่องปาก";

  return (
    <div 
      className="relative flex h-full w-full min-h-screen flex-col items-center justify-center p-6 text-center transition-all duration-500"
      style={{ backgroundColor: '#89CFF0' }} // 🎨 พื้นหลังสีฟ้าสดใส
    >
      
      {/* 📦 โซนแสดงข้อความหลักกลางจอ */}
      <div className="animate-fade-up flex flex-col items-center z-10 max-w-xl">
        <span className="mb-4 rounded-full border border-blue-400 bg-white/60 px-3 py-1 text-[11px] font-semibold text-blue-700 backdrop-blur-sm">
          Step 1 · The Crime Scene
        </span>
        
        <h2 className="text-4xl font-black text-slate-900 tracking-tight animate-pulse">
          รับเคสคนไข้
        </h2>

        {/* 🎯 แสดงชื่อเคสที่ดึงมา สไตล์ Pop-Art สีขาวขอบดำหนาปึ้ก */}
        <div 
          className="mt-3 text-3xl font-black text-white uppercase tracking-wide drop-shadow-[3px_3px_0px_rgba(0,0,0,1)] px-4 py-2"
          style={{ WebkitTextStroke: '1px #000000' }}
        >
          {caseName}
        </div>

        {/* ปุ่มกดเริ่มสืบสวน */}
        <button
          onClick={() => goTo(STEPS.EVIDENCE)}
          className="group mt-10 rounded-xl bg-purple px-10 py-4 font-bold text-white shadow-glow transition-all duration-300 hover:bg-purple-deep hover:scale-105 active:scale-95"
        >
          เริ่มสืบสวนเคสนี้
          <span className="ml-2 inline-block transition group-hover:translate-x-1">→</span>
        </button>
      </div>

      {/* 🏠 ปุ่ม HomeButton แปะไว้ขวาล่างสะใจโจ๋ */}
      <div className="absolute bottom-6 right-6 z-30">
        <HomeButton />
      </div>

      {/* 🚨 Pop-up Instruction ลอยทับตอนเริ่ม */}
      {isInstructionVisible && (
        <div 
          className={`absolute inset-0 flex items-center justify-center bg-slate-900/20 backdrop-blur-sm p-4 transition-opacity duration-1000 z-50 ${
            isFading ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          <div className="max-w-sm rounded-2xl bg-white p-6 shadow-2xl border-2 border-purple text-center">
            <span className="text-4xl mb-2 block animate-bounce">💡</span>
            <h3 className="text-lg font-extrabold text-slate-900 mb-2">ภารกิจและคำแนะนำ</h3>
            
            <p className="text-sm leading-relaxed text-slate-600">
              คุณมีงบสำหรับใช้สืบสวนสอบสวนทั้งหมด <span className="font-bold text-purple text-base">{c?.startingIP || 100} IP</span>
              <br />
              โปรดเลือกส่งตรวจอย่างชาญฉลาด และเก็บหลักฐานให้ครบถ้วนก่อนเปิดโต๊ะตัดสินวินิจฉัยโรค!
            </p>
            
            <div className="mt-4 text-[10px] text-slate-400 italic">
              (ข้อความแจ้งเตือนนี้จะจางหายไปเองสักครู่...)
            </div>
          </div>
        </div>
      )}

    </div>
  );
}