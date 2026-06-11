"use client";

import { useState, useEffect } from "react";
import { useGame } from "@/context/GameContext";
import { FaClipboardList, FaTimes } from "react-icons/fa";

function timeStr(d) {
  if (!d) return "";
  const dateObj = d instanceof Date ? d : new Date(d);
  return dateObj.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function EvidenceLog() {
  const { evidence } = useGame();
  const [isOpen, setIsOpen] = useState(false);
  const [lastSeenCount, setLastSeenCount] = useState(0);

  // 🔴 เช็คว่ามีหลักฐานใหม่เพิ่มขึ้นมาหรือยัง
  const hasNewEvidence = evidence.length > lastSeenCount;

  // ถ้าเปิดหน้าต่างหลักฐาน ให้รีเซ็ตจำนวนที่เคยเห็น ให้จุดแจ้งเตือนหายไป
  const handleOpen = () => {
    setIsOpen(true);
    setLastSeenCount(evidence.length);
  };

  // กันเหนียว: ถ้าเปิดค้างไว้แล้วมีหลักฐานใหม่เด้งเข้ามาพอดี ให้เคลียร์คิวไปเลย
  useEffect(() => {
    if (isOpen) {
      setLastSeenCount(evidence.length);
    }
  }, [evidence.length, isOpen]);

  return (
    <>
      {/* 📋 ปุ่มไอคอนบันทึกหลักฐาน (สไตล์เดียวกับแฟ้มคนไข้ เอาไปวางข้างกันได้เลย) */}
      <button
        onClick={handleOpen}
        className="relative flex items-center justify-center transition-all hover:scale-110 active:scale-95 active:translate-y-1 focus:outline-none"
        title="เปิดดูบันทึกหลักฐาน"
      >
        <FaClipboardList 
          size={64} 
          className="text-[#E6A23C]" // สีเหลืองทอง/ส้มหลักฐาน
          style={{
            filter: "drop-shadow(2px 0px 0px #000) drop-shadow(-2px 0px 0px #000) drop-shadow(0px 2px 0px #000) drop-shadow(0px -2px 0px #000) drop-shadow(5px 5px 0px #000)"
          }}
        />

        {/* 🔴 จุด Notification สีแดงกระพริบเมื่อมีหลักฐานใหม่ */}
        {hasNewEvidence && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 border-2 border-black"></span>
          </span>
        )}
      </button>

      {/* 🎯 หน้าต่าง Pop-up แสดงรายการหลักฐาน */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm">
          
          <div className="relative w-full max-w-xl rounded-2xl border-4 border-black bg-white p-6 shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[80vh]">
            
            {/* ❌ ปุ่มกดปิด */}
            <button
              onClick={() => setIsOpen(false)}
              className="absolute -right-3 -top-3 flex h-10 w-10 z-10 items-center justify-center rounded-xl border-4 border-black bg-red-400 font-black text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-red-500 active:translate-y-0.5 active:shadow-none"
            >
              <FaTimes size={18} />
            </button>

            {/* หัวข้อรายงาน */}
            <header className="mb-4 border-b-4 border-black pb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🔍</span>
                <h2 className="text-xl font-black text-black uppercase tracking-wider">Evidence Log</h2>
              </div>
              <span className="rounded-md border-2 border-black bg-amber-200 px-2 py-0.5 text-xs font-black text-black">
                {evidence.length} ENTRIES
              </span>
            </header>

            {/* รายการหลักฐาน (เลื่อน Scroll ได้ถ้ามีเยอะ) */}
            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {evidence.length === 0 ? (
                <p className="text-sm font-bold text-slate-400 text-center py-8">
                  ยังไม่มีหลักฐาน — เริ่มสืบสวนเพื่อบันทึกข้อมูลที่ค้นพบ
                </p>
              ) : (
                evidence.map((e) => (
                  <article
                    key={e.id}
                    className={`rounded-xl border-2 border-black p-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-transform ${
                      e.key
                        ? "bg-amber-100 border-amber-500"
                        : "bg-purple-50"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between border-b border-black/10 pb-1">
                      <span
                        className={`text-xs font-black ${e.key ? "text-amber-600" : "text-purple-700"}`}
                      >
                        {e.key ? "★ " : ""}
                        {e.title}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">{timeStr(e.ts)}</span>
                    </div>
                    <p className="text-xs font-bold leading-relaxed text-black/80">{e.text}</p>
                  </article>
                ))
              )}
            </div>

          </div>
        </div>
      )}
    </>
  );
}