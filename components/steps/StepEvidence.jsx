"use client";

import { useState } from "react";
import { useGame, STEPS } from "@/context/GameContext";
import CaseImage from "@/components/CaseImage";
import HomeButton from "@/components/HomeButton";
import { FaFolder, FaTimes, FaExclamationTriangle, FaCheckCircle, FaLock } from "react-icons/fa";

// 1. หน้าต่าง Popup สำหรับแสดงข้อมูลสืบค้น (สไตล์การ์ตูน)
// ภาพ = ดูฟรี / คำอธิบาย (finding) = เสีย IP
function InvestigationModal({ invKey, onClose }) {
  const { c, runInvestigation, collected, ip } = useGame();
  const inv = c?.investigations?.[invKey];
  const done = collected[invKey];
  const affordable = ip >= inv?.cost;

  if (!inv) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-2xl border-4 border-black bg-[#FCFAF2] p-6 md:p-8 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] max-h-[95vh] overflow-y-auto animate-in zoom-in-95 duration-150 font-sans text-black">

        <button
          onClick={onClose}
          className="absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-xl border-4 border-black bg-red-400 text-black font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition hover:bg-red-500 hover:rotate-12 active:translate-y-0.5 active:shadow-none"
        >
          <FaTimes size={16} />
        </button>

        <div className="mb-5 flex items-start justify-between gap-3 border-b-4 border-dashed border-black pb-4">
          <div className="min-w-0">
            <div className="truncate text-xl md:text-2xl font-black uppercase tracking-wide text-neutral-900">
              {inv.label}
            </div>
            <div className="text-xs font-bold uppercase tracking-widest text-neutral-500">
              {inv.sublabel}
            </div>
          </div>
       
        </div>

        <div className="relative mb-5 overflow-hidden rounded-xl border-4 border-black bg-black/5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <CaseImage src={inv.image} alt={inv.label}  />
        </div>

        {done ? (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-neutral-700">
              <FaCheckCircle className="text-emerald-600" /> ผลการตรวจ (Findings)
            </div>
            <p className="rounded-xl border-[3px] border-black bg-amber-100 p-4 text-base font-bold leading-relaxed text-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
              {inv.finding}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border-[3px] border-dashed border-black bg-white/70 p-5 text-center">
            <span className="mb-2 flex justify-center text-3xl text-neutral-700">
              <FaLock />
            </span>
            <p className="mb-4 text-sm font-bold leading-relaxed text-neutral-700">
              จ่าย IP เพื่อปลดล็อก{" "}
              <span className="text-purple-700">ผลการตรวจและคำอธิบายเชิงลึก</span>
            </p>
            <button
              onClick={() => runInvestigation(invKey)}
              disabled={!affordable}
              className="w-full rounded-xl border-[3px] border-black bg-[#8B5CF6] px-6 py-3 text-base font-black text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition hover:bg-[#7C3AED] active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:bg-neutral-400 disabled:text-neutral-100"
            >
              {affordable ? `🔍 ปลดล็อกผลการตรวจ (−${inv.cost} IP)` : "❌ IP ไม่เพียงพอ"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// 2. ปุ่ม Hotspot แจ้งเตือนบนรูปภาพ
function Hotspot({ top, left, onClick, label, isDone, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="group absolute flex flex-col items-center justify-center transition-transform hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
      style={{ top, left, transform: 'translate(-50%, -50%)' }}
    >
      <div className={`relative flex h-14 w-14 items-center justify-center rounded-full border-4 shadow-lg backdrop-blur-md transition-colors ${
        isDone ? "border-grey-400 bg-grey-500/80 text-white" : "border-white/80 bg-white/40 text-slate-800"
      }`}>
        <span className="text-2xl">{isDone ? "🔍" : "🔍"}</span>

        {!isDone && !disabled && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex h-5 w-5 rounded-full bg-red-500 border-2 border-white"></span>
          </span>
        )}
      </div>

      <span className="mt-2 rounded-lg bg-slate-900/80 px-3 py-1 text-xs font-bold text-white shadow-sm backdrop-blur-sm opacity-0 transition-opacity group-hover:opacity-100">
        {label}
      </span>
    </button>
  );
}

// 3. หน้าหลัก StepEvidence (Point-and-Click)
export default function StepEvidence() {
  const { goTo, collected, c, ip, setResult } = useGame();
  const [activeModal, setActiveModal] = useState(null);
  const [showDiag, setShowDiag] = useState(false);

  const [diagnosisInput, setDiagnosisInput] = useState("");
  const [explanationInput, setExplanationInput] = useState("");

  const [isChecking, setIsChecking] = useState(false);

  const ready = collected.clinical || collected.radiographic;
  const microDone = collected.microscopic;
  const bgImage = "https://hbukhggofgqkijtegnzo.supabase.co/storage/v1/object/public/image/background/patient.png";

  const caseRoot = c?.cases || c || {};
  const caseId = c?.id || caseRoot?.id || "UNKNOWN";

  const handleSubmitDiagnosis = async (e) => {
    e.preventDefault();
    if (!diagnosisInput.trim() || !explanationInput.trim() || isChecking) return;

    try {
      setIsChecking(true);

      const response = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseData: c,
          diagnosis: c.correctDiagnosis || c.correct_answer,
          diagnosisLabel: diagnosisInput.trim(),
          reasoning: explanationInput.trim(),
          collected: collected,
          ip: ip,
          startingIP: c.startingIP || 100,
        }),
      });

      const raw = await response.text();

      if (!response.ok) {
        console.error("evaluate failed:", response.status, raw);
        alert(`ตรวจคำวินิจฉัยล้มเหลว (HTTP ${response.status})\n\n${raw.slice(0, 400)}`);
        return;
      }

      let gameResult;
      try {
        gameResult = JSON.parse(raw);
      } catch {
        alert(`เซิร์ฟเวอร์ตอบกลับไม่ใช่ JSON:\n\n${raw.slice(0, 400)}`);
        return;
      }

      console.log("evaluate result:", gameResult);

      setResult(gameResult);
      setShowDiag(false);
      goTo(STEPS.SUMMARY);

    } catch (error) {
      console.error("Error evaluating diagnosis:", error);
      alert("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้: " + error.message);
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div
      className="relative flex h-full w-full flex-col p-6 overflow-hidden transition-all duration-500 bg-cover bg-center"
      style={{ backgroundImage: `url('${bgImage}')` }}
    >

      <div className="absolute top-6 right-6 z-20">
        <button
          onClick={() => setShowDiag(true)}
          disabled={!ready}
          className={`group relative bg-transparent p-0 border-none transition-all duration-150 select-none outline-none ${
            ready
              ? "hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer drop-shadow-[4px_4px_0px_rgba(0,0,0,1)] hover:drop-shadow-[6px_6px_0px_rgba(0,0,0,1)] active:drop-shadow-none"
              : "cursor-not-allowed opacity-40"
          }`}
        >
          <svg width="46" height="58" viewBox="0 0 44 56" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M4 4H28L40 16V52H4V4Z" fill={ready ? "#FFFFFF" : "#E5E5E5"} stroke="#000000" strokeWidth="4" strokeLinejoin="round" />
            <path d="M28 4V16H40" stroke="#000000" strokeWidth="4" strokeLinejoin="round" />
            <path d="M22 23V35M16 29H28" stroke={ready ? "#DC2626" : "#A3A3A3"} strokeWidth="4" strokeLinecap="round" />
            <path d="M12 42H32M12 47H24" stroke="#000000" strokeWidth="3" strokeLinecap="round" />
          </svg>

         
        </button>
      </div>

      <div className="absolute inset-0 z-0">

        <Hotspot
          top="55%"
          left="38%"
          label="ตรวจช่องปาก"
          isDone={collected.clinical}
          onClick={() => setActiveModal('clinical')}
        />

        <Hotspot
          top="22%"
          left="41%"
          label="ดูฟิล์ม X-Ray"
          isDone={collected.radiographic}
          onClick={() => goTo(STEPS.XRAY)}
        />

        {/* จุดที่ 3: Microscopic (กล้องจุลทรรศน์) - เข้าได้เลย ไม่ต้องสำรวจเบาะแสก่อน */}
        <button
          onClick={() => goTo(STEPS.MICROSCOPIC)}
          className="group absolute flex flex-col items-center justify-center transition-transform hover:scale-110"
          style={{ top: '45%', left: '9.5%', transform: 'translate(-50%, -50%)' }}
        >
          <div className={`relative flex h-16 w-16 items-center justify-center rounded-full border-4 shadow-xl backdrop-blur-md transition-all tracking-wide border-grey text-white ${
            microDone ? "bg-grey-500/90 border-grey-400 animate-none" : "bg-grey-500/95"
          }`}>
            <span className="text-3xl">{microDone ? "🔍" : "🔍"}</span>

            {!microDone && (
              <span className="absolute -right-2 -top-2 flex h-6 w-6">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex h-6 w-6 rounded-full bg-amber-500 border-2 border-white"></span>
              </span>
            )}
          </div>
          <span className="mt-2 rounded-lg bg-grey-900/90 px-3 py-1 text-sm font-bold text-white shadow-md backdrop-blur-sm opacity-0 transition-opacity group-hover:opacity-100 whitespace-nowrap">
            {microDone ? "ตรวจสอบแล็บชิ้นเนื้อแล้ว" : "เข้าห้องแล็บชิ้นเนื้อ →"}
          </span>
        </button>

      </div>

      <div className="absolute bottom-6 left-6 z-10">
        <button
          onClick={() => goTo(STEPS.CRIME_SCENE)}
          className="text-base font-bold text-slate-800 bg-white/70 px-5 py-2.5 rounded-xl backdrop-blur-md drop-shadow-sm transition hover:bg-white hover:-translate-x-1 flex items-center shadow-lg border border-white"
        >
          ← ย้อนกลับ
        </button>
      </div>

      <div className="absolute bottom-6 right-6 z-30">
        <HomeButton />
      </div>

      {showDiag && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm animate-in fade-in duration-200">

          <div className="relative w-full max-w-lg rounded-2xl border-4 border-black bg-[#FCFAF2] p-6 md:p-8 shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] max-h-[95vh] overflow-y-auto animate-in zoom-in-95 duration-150 font-sans text-black">

            <button
              type="button"
              onClick={() => setShowDiag(false)}
              disabled={isChecking}
              className="absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-xl border-4 border-black bg-red-400 text-black font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition hover:bg-red-500 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
            >
              <FaTimes size={16} />
            </button>

            <div className="text-center mb-6 border-b-4 border-black border-dashed pb-4 relative">
              <div className="absolute top-0 right-0 rounded border-2 border-red-600 bg-red-50 px-2 py-0.5 text-[10px] font-black text-red-600 tracking-wider uppercase rotate-6 shadow-[2px_2px_0px_0px_rgba(220,38,38,0.15)]">
                CLASSIFIED
              </div>
              <span className="text-5xl mb-1 block">📄</span>
              <h3 className="text-xl md:text-2xl font-black uppercase tracking-wide text-neutral-900">ใบรายงานคำวินิจฉัย</h3>
              <p className="text-xs font-black text-neutral-400 uppercase tracking-widest mt-0.5">Medical Verdict & Reasoning Report</p>
              <div className="text-[10px] font-bold text-neutral-500 mt-2">CASE REFERENCE: #{caseId}</div>
            </div>

            <form onSubmit={handleSubmitDiagnosis} className="space-y-5">

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-black text-neutral-700 uppercase tracking-wider">
                  <FaCheckCircle className="text-emerald-600" /> 1. ระบุชื่อโรคที่วินิจฉัย (Diagnosis Name)
                </label>
                <input
                  type="text"
                  placeholder="ตัวอย่างเช่น Pleomorphic Adenoma"
                  value={diagnosisInput}
                  onChange={(e) => setDiagnosisInput(e.target.value)}
                  disabled={isChecking}
                  className="w-full rounded-xl border-[3px] border-black bg-white px-4 py-3 text-base font-bold text-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition placeholder:text-neutral-400 focus:bg-emerald-50/30 focus:outline-none disabled:bg-neutral-100 disabled:cursor-not-allowed"
                  autoFocus
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-black text-neutral-700 uppercase tracking-wider">
                  <FaExclamationTriangle className="text-amber-500" /> 2. หลักฐานสนับสนุนทางการแพทย์ (Clinical Evidence)
                </label>
                <textarea
                  placeholder="เขียนอธิบายเหตุผลอ้างอิงจากเบาะแสที่เจอ (เช่น ลักษณะก้อนบวมในปาก, ขอบเขตพยาธิสภาพจาก X-Ray หรือลักษณะเซลล์ที่เจอจากแล็บชิ้นเนื้อ) เพื่อให้อาจารย์หมอ AI ตรวจประเมินให้คะแนนหลักฐาน..."
                  value={explanationInput}
                  onChange={(e) => setExplanationInput(e.target.value)}
                  disabled={isChecking}
                  rows={5}
                  className="w-full rounded-xl border-[3px] border-black bg-white px-4 py-3 text-sm font-bold text-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition placeholder:text-neutral-400/80 focus:bg-amber-50/20 focus:outline-none disabled:bg-neutral-100 disabled:cursor-not-allowed resize-none leading-relaxed"
                  required
                />
              </div>

              <div className="flex gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDiag(false)}
                  disabled={isChecking}
                  className="w-1/3 rounded-xl border-[3px] border-black bg-neutral-200 px-4 py-3 text-sm font-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition hover:bg-neutral-300 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
                >
                  ยกเลิก
                </button>

                <button
                  type="submit"
                  disabled={isChecking}
                  className="w-2/3 rounded-xl border-[3px] border-black bg-[#8B5CF6] px-4 py-3 text-sm font-black text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition hover:bg-[#7C3AED] active:translate-y-0.5 active:shadow-none disabled:bg-neutral-400 disabled:cursor-not-allowed"
                >
                  {isChecking ? "🧠 อาจารย์หมอกำลังประเมิน..." : "ส่งผลการวินิจฉัยคดี"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {activeModal && (
        <InvestigationModal
          invKey={activeModal}
          onClose={() => setActiveModal(null)}
        />
      )}

      {isChecking && (
        <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-gradient-to-br from-sky-400 to-blue-500 px-4 text-white animate-in fade-in duration-300">
          <div className="text-7xl sm:text-8xl mb-6 animate-bounce drop-shadow-xl">👩‍⚕️</div>
          <div className="flex items-center gap-4 mb-3">
            <svg className="animate-spin h-8 w-8 text-white drop-shadow-md" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <h2 className="text-2xl sm:text-3xl font-black tracking-wide drop-shadow-md">
              กำลังประเมินผล...
            </h2>
          </div>
          <p className="text-sky-100 font-medium text-sm sm:text-base animate-pulse">
            AI กำลังอ่านและประเมินคะแนนจากคำอธิบายของคุณ กรุณารอสักครู่ (ประมาณ 10-15 วินาที)
          </p>
        </div>
      )}

    </div>
  );
}