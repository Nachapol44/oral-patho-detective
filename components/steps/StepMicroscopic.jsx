"use client";

import { useState } from "react";
import { useGame, STEPS } from "@/context/GameContext";
import MicroscopeViewer from "@/components/MicroscopeViewer";

export default function StepMicroscopic() {
  const { c, runInvestigation, collected, ip, goTo, discovered, discoverFeature } = useGame();
  const inv = c.investigations.microscopic;
  const revealed = collected.microscopic;   // = ปลดล็อกผลการตรวจแล้ว
  const affordable = ip >= inv.cost;

  const [boxOpen, setBoxOpen] = useState(true);

  const hotspots = inv.hotspots || [];
  const foundAll = hotspots.length > 0 && hotspots.every((h) => discovered.includes(h.feature));

  const handleUnlock = () => {
    if (revealed) return;
    runInvestigation("microscopic");
  };

  const bgImage = "https://hbukhggofgqkijtegnzo.supabase.co/storage/v1/object/public/image/background/microscopic.png";

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-cover bg-center"
      style={{ backgroundImage: `url('${bgImage}')` }}
    >

      {/* 🎯 เลนส์กล้อง - ส่องดู/หา feature ได้ฟรี ไม่เสีย IP */}
      <div className="absolute top-[50%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-0">
        <div
          className="relative w-[174vmin] h-[174vmin] overflow-hidden rounded-full"
          style={{
            clipPath: 'circle(50% at 50% 50%)',
            WebkitClipPath: 'circle(50% at 50% 50%)'
          }}
        >
          <div className="w-full h-full overflow-hidden rounded-full">
            <MicroscopeViewer
              src={inv.image}
              alt="Histopathology slide"
              caption={inv.caption}
              hotspots={hotspots}
              discovered={discovered}
              onDiscover={discoverFeature}
            />
          </div>
        </div>
      </div>

      {/* 🔻 แถบล่าง: ผลการตรวจ/คำอธิบาย (ปิดได้) */}
      <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-40 w-full max-w-md px-4">
        {!boxOpen ? (
          // 🔁 ปุ่มเล็กเรียกกล่องกลับมา
          <button
            onClick={() => setBoxOpen(true)}
            className="mx-auto flex items-center gap-1.5 rounded-xl border-[3px] border-black bg-white px-4 py-2 text-xs font-black text-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
          >
            🔬 {revealed ? "ดูผลตรวจชิ้นเนื้อ" : "ปลดล็อกผลตรวจ"}
          </button>
        ) : revealed ? (
          // ✅ จ่ายแล้ว — กล่องผลตรวจ พื้นขาว ขอบดำ
          <div className="relative animate-fade-up rounded-2xl border-4 border-black bg-white p-4 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <button
              onClick={() => setBoxOpen(false)}
              className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-lg border-[3px] border-black bg-red-400 text-sm font-black text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition hover:bg-red-500 active:translate-y-0.5 active:shadow-none"
            >
              ✕
            </button>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-neutral-700">
              <span className="text-base">🔬</span> ผลการตรวจชิ้นเนื้อ (Histological Findings)
            </div>
            <p className="text-sm font-bold leading-relaxed text-neutral-900">
              {inv.finding}
            </p>
          </div>
        ) : (
          // 🔐 ยังไม่จ่าย — การ์ดปลดล็อก พื้นขาว ขอบดำ
          <div className="relative mx-auto max-w-sm animate-fade-in rounded-2xl border-4 border-black bg-white p-5 text-center shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <button
              onClick={() => setBoxOpen(false)}
              className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-lg border-[3px] border-black bg-red-400 text-sm font-black text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition hover:bg-red-500 active:translate-y-0.5 active:shadow-none"
            >
              ✕
            </button>
            <span className="mb-2 block text-4xl">{foundAll ? "🎉" : "🔬"}</span>
            <p className="mb-4 text-sm font-bold leading-relaxed text-neutral-800">
              <br />
              <span className="text-neutral-600">จ่าย IP เพื่อปลดล็อก</span>{" "}
              <span className="text-purple-700">ผลการตรวจเชิงลึก</span>
            </p>
            <button
              onClick={handleUnlock}
              disabled={!affordable}
              className="w-full rounded-xl border-[3px] border-black bg-[#8B5CF6] px-5 py-3 text-sm font-black text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition hover:bg-[#7C3AED] active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:bg-neutral-400 disabled:text-neutral-100 disabled:shadow-none"
            >
              {affordable ? `🔍 ปลดล็อกผลการตรวจ (−${inv.cost} IP)` : "❌ IP ไม่เพียงพอ"}
            </button>
          </div>
        )}
      </div>

      {/* 📌 ปุ่มไอคอนหัวลูกศร `>` กลับหน้าหลักฐาน */}
      <div className="absolute bottom-8 right-12 z-[9999]">
        <button
          onClick={() => goTo(STEPS.EVIDENCE)}
          className="group relative flex items-center justify-center w-16 h-16 transition-all duration-300 hover:scale-125 hover:translate-x-2 active:scale-95"
          style={{
            filter: "drop-shadow(2px 0 0 #000) drop-shadow(-2px 0 0 #000) drop-shadow(0 2px 0 #000) drop-shadow(0 -2px 0 #000) drop-shadow(0 4px 6px rgba(0,0,0,0.6))"
          }}
          title="กลับหน้าหลักฐาน"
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

    </div>
  );
}