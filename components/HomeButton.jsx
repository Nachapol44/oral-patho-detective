"use client";

import { useState } from "react";
import { useGame } from "@/context/GameContext";
import { useRouter } from "next/navigation"; // 🔌 นำเข้า Router ของ Next.js
import { FaHome, FaGamepad, FaDoorOpen } from "react-icons/fa";

export default function HomeButton() {
  const router = useRouter(); // 🎯 ประกาศใช้งาน router
  const [showConfirm, setShowConfirm] = useState(false); 

  return (
    <>
      {/* 🏠 ตัวปุ่ม Home หลัก */}
      <button
        onClick={() => setShowConfirm(true)} 
        className="group flex h-14 w-14 items-center justify-center rounded-xl border-4 border-black bg-[#FFDE4D] text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#FFB200] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-[4px] active:shadow-none"
        title="กลับหน้าหลัก"
      >
        <FaHome size={26} className="transition-transform group-hover:scale-110 active:scale-95" />
      </button>

      {/* ⚠️ เลเยอร์ Popup ยืนยัน */}
      {showConfirm && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm animate-in fade-in duration-150">
          
          <div className="w-full max-w-sm rounded-2xl border-4 border-black bg-white p-6 text-center text-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] animate-in zoom-in-95 duration-150">
            
            <div className="text-5xl mb-3">🚪🏃‍♂️</div>
            <h3 className="text-xl font-black mb-2">คุณกำลังจะออกจากคดี?</h3>
            <p className="text-sm font-bold text-neutral-500 mb-6 leading-relaxed">
              หากกลับสู่หน้าหลัก ความคืบหน้าที่สืบสวนมาในหน้านี้จะหายไป
            </p>

            <div className="flex flex-col gap-3">
              
              {/* ปุ่มเล่นต่อ */}
              <button
                type="button"
                onClick={() => setShowConfirm(false)} 
                className="flex items-center justify-center gap-2 w-full rounded-xl border-3 border-black bg-[#4ADE80] py-3 text-base font-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition hover:bg-[#22C55E] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
              >
                <FaGamepad size={18} />
                สืบสวนคดีต่อเลย!
              </button>

              {/* ปุ่มกลับหน้าหลัก */}
              <button
                type="button"
                onClick={() => {
                  setShowConfirm(false);
                  
                  // 🎯 มึงเช็ก Path URL ของมึงตรงนี้:
                  // ถ้านั่นคือหน้าแรกสุด (Root) ให้ใส่ "/" 
                  // แต่ถ้าหน้าของมึงอยู่ที่ url/homeclient ให้แก้เป็น "/homeclient"
                  router.push("/"); 
                }}
                className="flex items-center justify-center gap-2 w-full rounded-xl border-3 border-black bg-neutral-200 py-3 text-sm font-black text-neutral-700 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition hover:bg-red-400 hover:text-black hover:border-black hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
              >
                <FaDoorOpen size={16} />
                ออกไปหน้าแรก
              </button>

            </div>

          </div>
        </div>
      )}
    </>
  );
}