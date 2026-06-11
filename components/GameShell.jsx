"use client";

import { GameProvider } from "@/context/GameContext";
import AuthGate from "@/components/AuthGate";
import PatientFile from "@/components/PatientFile";
import IPTracker from "@/components/IPTracker";
import MainViewport from "@/components/MainViewport";
import EvidenceLog from "@/components/EvidenceLog";

export default function GameShell({ caseData }) {
  return (
    <AuthGate>
      <GameProvider caseData={caseData}>
        {/* 🚀 ตอกหมุดหน้าจอนี้ให้ติดขอบเบราว์เซอร์ทั้ง 4 ด้าน 100% ไม่มีช่องว่างให้ขอบขาวเกิดได้อีก! */}
        <main className="fixed inset-0 m-0 p-0 overflow-hidden bg-slate-900 select-none">
          
          {/* 🎮 หน้าจอเกมหลักเรนเดอร์อยู่เลเยอร์ฐาน */}
          <div className="h-full w-full m-0 p-0 relative z-10">
            <MainViewport />
          </div>

          {/* 🕹️ คอนเทนเนอร์ปุ่มลอย - ดัน z-50 บังคับเหนือ MainViewport แน่นอน + ป้องกันพิกัดเพี้ยน */}
          <div className="absolute top-6 left-6 z-50 flex items-center gap-5 pointer-events-auto">
            <PatientFile />
            <EvidenceLog />
          </div>

          {/* ❤️ หลอดเลือด HP ลอยอยู่มุมซ้ายล่าง ดัน z-50 ไม่ให้โดนฉากบัง */}
          <div className="absolute bottom-6 left-6 z-50 pointer-events-auto">
            <IPTracker />
          </div>

        </main>
      </GameProvider>
    </AuthGate>
  );
}