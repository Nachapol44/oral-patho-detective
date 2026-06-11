"use client";

import { useRef, useState, useEffect } from "react";
// นำเข้าฟังก์ชันและสเตตัสเพื่อสั่งเปลี่ยนหน้าข้ามไฟล์ได้โดยตรง
import { useGame, STEPS } from "@/context/GameContext";

export default function MicroscopeViewer({
  src,
  alt,
  caption,
  hotspots = [],
  discovered = [],
  onDiscover,
  zoom = 2.4,
}) {
  const containerRef = useRef(null);
  const { goTo } = useGame(); // ดึงคำสั่งเปลี่ยนหน้ามาใช้ในนี้
  const [failed, setFailed] = useState(false);
  const [hint, setHint] = useState(false);
  
  // 📍 เก็บพิกัดการลากรูปภาพ (Offset)
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const IMAGE_SCALE = 1.6; 

  // --- ระบบคลิกลากรูปภาพ (Drag & Pan) ---
  const handleStart = (clientX, clientY) => {
    setIsDragging(true);
    setDragStart({ x: clientX - offset.x, y: clientY - offset.y });
  };

  const handleMove = (clientX, clientY) => {
    if (!isDragging) return;
    
    let newX = clientX - dragStart.x;
    let newY = clientY - dragStart.y;

    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const maxOffsetX = (rect.width * (IMAGE_SCALE - 1)) / 2;
      const maxOffsetY = (rect.height * (IMAGE_SCALE - 1)) / 2;
      
      newX = Math.max(-maxOffsetX, Math.min(maxOffsetX, newX));
      newY = Math.max(-maxOffsetY, Math.min(maxOffsetY, newY));
    }

    setOffset({ x: newX, y: newY });
  };

  const handleEnd = () => {
    setIsDragging(false);
  };

  // --- ระบบตรวจจับ Hotspots ---
  useEffect(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const centerXOnImage = (rect.width / 2) - offset.x;
    const centerYOnImage = (rect.height / 2) - offset.y;

    const px = (centerXOnImage / rect.width) * 100;
    const py = (centerYOnImage / rect.height) * 100;

    let hit = null;
    for (const h of hotspots) {
      const d = Math.hypot(px - h.x, py - h.y);
      if (d <= (h.radius || 12)) {
        hit = h;
        break;
      }
    }

    if (hit && onDiscover && !discovered.includes(hit.feature)) {
      onDiscover(hit.feature);
    }
  }, [offset, hotspots, discovered, onDiscover]);

  const foundCount = hotspots.filter((h) => discovered.includes(h.feature)).length;

  if (failed) {
    return (
      <div className="w-full h-full bg-white/95 flex items-center justify-center p-4">
        <p className="text-xs text-slate-400">ไม่สามารถโหลดภาพสไลด์ชิ้นเนื้อได้</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col justify-center items-center relative select-none">
      
      {/* ส่วนหัว UI: ปุ่มใบ้และตัวนับคะแนน */}
      <div className="absolute top-4 left-4 right-4 z-30 flex items-center justify-between pointer-events-none">
        <span className="text-xs font-black text-purple bg-white/90 border border-purple/20 px-3 py-1 rounded-full shadow-md backdrop-blur-sm pointer-events-auto">
          พบ Key Features: {foundCount}/{hotspots.length}
        </span>
        <button
          onClick={() => setHint((v) => !v)}
          className="pointer-events-auto rounded-full border border-purple bg-purple text-white px-3 py-1 text-[11px] font-bold transition hover:bg-purple-deep shadow-md active:scale-95"
        >
          💡 {hint ? "ซ่อนตำแหน่ง" : "ใบ้ตำแหน่ง"}
        </button>
      </div>

      {/* 🖼️ พื้นที่กระดานส่องกล้องหลัก */}
      <div
        ref={containerRef}
        className={`relative w-full h-full overflow-hidden ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onMouseDown={(e) => handleStart(e.clientX, e.clientY)}
        onMouseMove={(e) => handleMove(e.clientX, e.clientY)}
        onMouseUp={handleEnd}
        onMouseLeave={handleEnd}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) handleStart(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) handleMove(t.clientX, t.clientY);
        }}
        onTouchEnd={handleEnd}
      >
        
        {/* แผ่นรูปภาพสไลด์ชิ้นเนื้อเยื่อ */}
        <div 
          className="w-full h-full will-change-transform"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${IMAGE_SCALE})`,
            transformOrigin: 'center center'
          }}
        >
          <img
            src={src}
            alt={alt}
            className="w-full h-full object-cover"
            draggable={false}
          />

          {/* วงกลมใบ้พิกัด */}
          {hint && containerRef.current &&
            hotspots
              .filter((h) => !discovered.includes(h.feature))
              .map((h, i) => (
                <span
                  key={`hint-${i}`}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-purple"
                  style={{ left: `${h.x}%`, top: `${h.y}%`, width: 30, height: 30 }}
                />
              ))}

          {/* หมุดฟีเจอร์ที่เจอแล้ว */}
          {containerRef.current && hotspots
            .filter((h) => discovered.includes(h.feature))
            .map((h, i) => (
              <span
                key={`pin-${i}`}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber bg-amber/30 animate-fade-in"
                style={{ left: `${h.x}%`, top: `${h.y}%`, width: 24, height: 24 }}
              />
            ))}
        </div>

        {/* ป้ายกล่องข้อความสีส้ม แจ้งเตือนเมื่อลากตรงจุด */}
        {hotspots.find(h => {
          if (!containerRef.current) return false;
          const rect = containerRef.current.getBoundingClientRect();
          const px = (((rect.width / 2) - offset.x) / rect.width) * 100;
          const py = (((rect.height / 2) - offset.y) / rect.height) * 100;
          return Math.hypot(px - h.x, py - h.y) <= (h.radius || 12);
        }) && (
          <span className="pointer-events-none absolute left-1/2 bottom-16 -translate-x-1/2 rounded-full bg-amber-500 border border-black/20 px-4 py-1.5 text-xs font-black text-white shadow-lg animate-bounce z-30">
            ★ {hotspots.find(h => {
              const rect = containerRef.current.getBoundingClientRect();
              const px = (((rect.width / 2) - offset.x) / rect.width) * 100;
              const py = (((rect.height / 2) - offset.y) / rect.height) * 100;
              return Math.hypot(px - h.x, py - h.y) <= (h.radius || 12);
            }).feature}
          </span>
        )}

        {/* 📌 ↪️ [ย้ายมาฝังตรงนี้] ปุ่มลูกศรโค้งย้อนกลับ ขวาล่างสุด ลอยค้ำฟ้าเหนือรูปแน่นอน 100% */}
        <div className="absolute bottom-6 right-6 z-40 pointer-events-auto">
          <button 
            onClick={() => goTo(STEPS.EVIDENCE)} 
            className="group relative flex items-center justify-center w-14 h-14 transition-all duration-300 hover:scale-110 active:scale-95 filter drop-shadow-[0_3px_5px_rgba(0,0,0,0.8)]"
            title="กลับหน้าหลักหลักฐาน"
          >
            <svg 
              xmlns="http://www.w3.org/2000/svg" 
              viewBox="0 0 24 24" 
              fill="white" 
              stroke="black" 
              strokeWidth={0.9} 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              className="w-full h-full transition-transform group-hover:-translate-x-1 group-hover:rotate-[-6deg]"
            >
              <path d="M9 14L4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11" />
            </svg>
          </button>
        </div>

        {/* คำแนะนำวิธีการเล่น */}
        <span className="pointer-events-none absolute left-1/2 bottom-4 -translate-x-1/2 rounded-full bg-slate-900/80 backdrop-blur-sm px-4 py-1 text-[10px] font-bold text-white tracking-wider select-none z-30">
          🤚 คลิกค้างแล้วลากแผ่นสไลด์เพื่อตรวจหาชิ้นเนื้อ
        </span>
      </div>
    </div>
  );
}