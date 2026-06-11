"use client";

import { useGame } from "@/context/GameContext";

export default function IPTracker() {
  const { c, ip, ipPulse } = useGame();

  if (!c || typeof ip === "undefined") return null;

  const startingIP = c.startingIP || 100;
  const pct = Math.max(0, Math.min(100, (ip / startingIP) * 100));

  // 🎮 คำนวณสีหลอด HP Bar ตามเปอร์เซ็นต์ที่เหลือ
  let barColor = "bg-emerald-400";   // เขียวเซฟๆ
  let textClass = "text-black";

  if (pct <= 25) {
    barColor = "bg-rose-500";        // แดงวิกฤต
    textClass = "text-rose-600";
  } else if (pct <= 50) {
    barColor = "bg-amber-400";       // เหลืองเตือน
    textClass = "text-amber-600";
  }

  return (
    // 📍 fixed bottom-6 left-6 เพื่อตรึงไว้ที่มุมซ้ายล่างตลอดเวลา
    <div className="fixed bottom-6 left-6 z-40 w-72 rounded-2xl border-4 border-black bg-white p-4 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] select-none animate-in fade-in slide-in-from-bottom-5 duration-200">
      
      {/* ส่วนหัวข้อ และ ตัวเลขแต้ม */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-lg">❤️</span>
          <span className="font-black text-black text-xs uppercase tracking-wider">
            Investigation Points
          </span>
        </div>
        
        {/* ตัวเลขแต้มสไตล์เกม */}
        <div className="flex items-baseline gap-0.5 font-black">
          <span 
            key={ipPulse} 
            className={`text-2xl tabular-nums transition-colors ${
              pct <= 25 ? "animate-pulse text-rose-600" : textClass
            }`}
          >
            {ip}
          </span>
          <span className="text-xs text-slate-400">/{startingIP}</span>
        </div>
      </div>

      {/* 📊 หลอด HP Bar มีขอบหนาแบบมิติการ์ตูน */}
      <div className="h-6 w-full rounded-xl border-4 border-black bg-slate-100 overflow-hidden p-0.5 shadow-[inner_2px_2px_0px_rgba(0,0,0,0.15)]">
        <div
          className={`h-full rounded-lg transition-all duration-500 ease-out border-r-2 border-black/20 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* คำเตือนด้านล่าง */}
      <p className="mt-2 text-[10px] font-black text-slate-400 leading-tight uppercase tracking-wide">
        ⚠️ บริหารทรัพยากร — ส่งตรวจสะเปะสะปะแต้มจะหมดเร็ว
      </p>
    </div>
  );
}