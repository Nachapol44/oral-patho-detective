"use client";

import { useGame, STEPS } from "@/context/GameContext";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

// 🎖️ สแตมป์คะแนนสไตล์ใบรับรองแพทย์
function ScoreStamp({ score }) {
  const r = 46;
  const cir = 2 * Math.PI * r;
  const offset = cir - (score / 100) * cir;
  const color = score >= 75 ? "#16a34a" : score >= 45 ? "#d97706" : "#dc2626";

  return (
    <div className="relative flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-5 min-w-[150px] bg-neutral-50/50" style={{ borderColor: color }}>
      <div className="absolute -top-3 bg-white px-2 text-[11px] font-mono uppercase tracking-widest text-neutral-400 font-bold">
        FINAL SCORE
      </div>
      <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#f3f4f6" strokeWidth="8" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={cir}
          strokeDashoffset={offset}
          transform="rotate(-90 60 60)"
          style={{ transition: "stroke-dashoffset 1s ease-out" }}
        />
        <text x="60" y="62" textAnchor="middle" fill={color} fontSize="32" fontWeight="800">
          {score}
        </text>
        <text x="60" y="82" textAnchor="middle" fill="#9ca3af" fontSize="11" fontWeight="600">
          {score >= 60 ? "PASSED" : "FAILED"}
        </text>
      </svg>
    </div>
  );
}

// 📊 เกจวัดคะแนนแบบ Minimalist 
function ReportBar({ label, value, max }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm font-mono text-neutral-600">
        <span className="font-medium">{label}</span>
        <span className="font-bold text-neutral-900 text-base">{value} / {max}</span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-sm bg-neutral-100 border border-neutral-200">
        <div
          className="h-full bg-neutral-700 transition-all duration-500"
          style={{ width: `${(value / max) * 100}%` }}
        />
      </div>
    </div>
  );
}

export default function StepSummary() {
  const { c, result, reset, goTo } = useGame();
  const hasSavedScore = useRef(false);
  const [dbStatus, setDbStatus] = useState("⏳ กำลังเตรียมบันทึกคะแนน...");

  const currentCaseId = parseInt(c?.id || "1");
  const nextCaseId = currentCaseId + 1;
  const maxCases = 3; 
  const hasNextCase = nextCaseId <= maxCases;

  // 🛠️ ดึงค่าจาก API หลังบ้านตรงๆ
  const rawBreakdown = result?.breakdown || { dxPts: 0, evidencePts: 0, ipPts: 0 };
  const finalDxPts = rawBreakdown.dxPts ?? 0;
  const finalEvidencePts = rawBreakdown.evidencePts ?? 0;
  const finalIpPts = rawBreakdown.ipPts ?? 0;
  
  const totalScore = result?.total ?? (finalDxPts + finalEvidencePts + finalIpPts);
  const isCorrectMatch = result?.correctDx ?? (finalDxPts >= 35);

  // ดึงคำอธิบายจากคีย์หลักบ้าน
  const aiExplanationText = result?.explanation || result?.note || result?.feedback || result?.commentary;

  useEffect(() => {
    if (result && c && !hasSavedScore.current) {
      hasSavedScore.current = true; 

      const saveScoreToDatabase = async () => {
        try {
          setDbStatus("🔍 กำลังตรวจสอบ Session ของคุณ...");
          const { data: { session }, error: sessionError } = await supabase.auth.getSession();
          
          if (sessionError) {
            setDbStatus(`❌ ข้อผิดพลาดของระบบล็อกอิน: ${sessionError.message}`);
            return;
          }

          if (!session || !session.user) {
            setDbStatus("⚠️ ตรวจไม่พบประวัติล็อกอิน คะแนนรอบนี้จะไม่ถูกบันทึก");
            return;
          }

          const userUUID = session.user.id;
          setDbStatus("💾 กำลังส่งคะแนนที่ดีที่สุดไปที่เซิร์ฟเวอร์...");

          const response = await fetch('/api/save-progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user_id: userUUID,        
              case_id: parseInt(c.id),  
              score: totalScore
            })
          });

          const resData = await response.json();

          if (!response.ok) {
            setDbStatus(`❌ หลังบ้านปฏิเสธการเซฟ: ${resData.error || 'พังไม่ทราบสาเหตุ'}`);
            return;
          }

          if (resData.isNewHighScore) {
            setDbStatus("🏆 ยอดเยี่ยม! ทำลายสถิติและบันทึกคะแนนใหม่สำเร็จ");
          } else {
            setDbStatus("✅ เล่นเสร็จสิ้น (ใช้สถิติคะแนนเดิมที่ดีกว่าในระบบ)");
          }

        } catch (error) {
          console.error("❌ Save Progress Error:", error);
          setDbStatus("❌ ระบบเชื่อมต่อฐานข้อมูลขัดข้อง");
        }
      };

      saveScoreToDatabase();
    }
  }, [totalScore, result, c]);

  if (!result) {
    return (
      /* 🎨 เปลี่ยนสีพื้นหลังหน้าโหลดเป็น #89CFF0 และปรับตัวหนังสือเข้มให้อ่านง่าย */
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center bg-[#89CFF0] text-neutral-800">
        <span className="text-6xl mb-6 animate-bounce drop-shadow-lg">📄</span>
        <h3 className="text-2xl font-bold mb-2">กำลังพิมพ์ใบรายงานผลตรวจ...</h3>
        <p className="text-sm text-neutral-700 mb-8 max-w-sm">ระบบกำลังรวบรวมหลักฐานและส่งตัวพยาธิสภาพให้ AI ประเมินผลคำอธิบายของคุณ</p>
        <button
          onClick={() => goTo(STEPS.EVIDENCE)}
          className="rounded-xl border border-neutral-400 bg-white/40 px-6 py-3 text-sm font-bold text-neutral-800 hover:bg-white/60 transition shadow-md backdrop-blur-md"
        >
          ← กลับไปตรวจสอบเบาะแส
        </button>
      </div>
    );
  }

  const reportDate = new Date().toLocaleDateString("th-TH", {
    year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit"
  });

  return (
    /* 🎨 เปลี่ยนสีพื้นหลังหน้าสรุปผลหลักเป็น #89CFF0 */
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-start bg-[#89CFF0] overflow-y-auto p-4 sm:p-8">
      <div className="relative w-full max-w-3xl shrink-0 bg-white shadow-2xl text-neutral-800 font-sans rounded-xl mt-2 sm:mt-6">
        <div className="p-6 sm:p-10 space-y-6">
          
          <div className="text-center text-xs font-mono py-1.5 px-3 bg-neutral-100 rounded-md border border-neutral-200 text-neutral-600">
            Database Sync Status: <span className="font-bold text-neutral-900">{dbStatus}</span>
          </div>

          <div className="border-b-2 border-neutral-800 pb-5 text-center">
            <h1 className="text-xs sm:text-sm font-mono uppercase tracking-widest text-neutral-500 font-bold">
              Oral Pathology Simulation Flight
            </h1>
            <h2 className="text-2xl sm:text-3xl font-serif font-black tracking-wide text-neutral-900 mt-1 uppercase">
              Clinical Assessment Report
            </h2>
            <div className="mt-4 flex flex-wrap items-center justify-between text-xs font-mono text-neutral-500 px-1">
              <span>REPORT ID: #ORAL-{c?.id || "001"}</span>
              <span>DATE: {reportDate}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 py-4 border-b border-dashed border-neutral-300 text-sm bg-neutral-50/70 p-4 rounded-sm">
            <div><span className="text-neutral-400 font-mono font-bold">CASE SUBJECT:</span> <span className="font-bold text-neutral-900 text-base">{c?.name || "เคสจำลองปริศนา"}</span></div>
            <div><span className="text-neutral-400 font-mono font-bold">INITIAL IP:</span> <span className="font-mono text-neutral-900 font-bold">{c?.startingIP || 100} Points</span></div>
            <div><span className="text-neutral-400 font-mono font-bold">STATUS:</span> <span className="text-green-700 font-black">COMPLETED / EVALUATED</span></div>
            <div><span className="text-neutral-400 font-mono font-bold">EXAMINER:</span> <span className="font-bold text-neutral-900">Student Physician</span></div>
          </div>

          <div className="flex flex-col sm:flex-row gap-6 items-center py-2">
            <div className="flex-1 w-full space-y-4">
              <div className="border-l-4 border-neutral-800 pl-4">
                <div className="text-xs font-mono uppercase tracking-wider text-neutral-400 font-bold">Your Diagnosis</div>
                <div className="text-lg sm:text-xl font-black flex flex-wrap items-center gap-2 mt-1">
                  <span className={isCorrectMatch ? "text-green-700" : "text-red-600"}>
                    {result.diagnosisLabel || "ไม่ระบุ"}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-sm font-mono font-black ${isCorrectMatch ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-600 border border-red-200"}`}>
                    {isCorrectMatch ? "CORRECT" : "INCORRECT"}
                  </span>
                </div>
              </div>

              <div className="border-l-4 border-emerald-500 bg-emerald-50/60 p-4 rounded-r-md space-y-1">
                <div className="text-xs font-mono uppercase tracking-wider text-emerald-700 font-bold">เฉลย</div>
                <div className="text-sm font-bold text-emerald-900">
                  {c?.correct_answer || c?.correctDiagnosisLabel || c?.correctDiagnosis || "กำลังโหลดข้อมูลโครงสร้างเฉลย..."}
                </div>
              </div>
            </div>

            <ScoreStamp score={totalScore} />
          </div>

          <div className="border border-neutral-200 rounded-sm p-5 bg-neutral-50/40 space-y-4">
            <div className="text-xs font-mono uppercase tracking-wider text-neutral-400 border-b border-neutral-200 pb-1.5 mb-2 font-bold">
              Metrics Breakdown (เกณฑ์การประเมินผลคะแนน)
            </div>
            <ReportBar label="ความแม่นยำในการวินิจฉัยโรค" value={finalDxPts} max={50} />
            <ReportBar label="การประเมินคำอธิบายหลักฐานสนับสนุนโดย AI" value={finalEvidencePts} max={30} />
            <ReportBar label="ประสิทธิภาพการบริหารทรัพยากรพลังงาน (IP)" value={finalIpPts} max={20} />
          </div>

          <div className="space-y-2 animate-in fade-in duration-500">
            <div className="text-xs font-mono uppercase tracking-wider text-neutral-400 border-b border-neutral-200 pb-1 font-bold">
              Pathologist Commentary & Feedback (บันทึกวิเคราะห์ผลเชิงพยาธิวิทยาอย่างละเอียด)
            </div>
            <div className="text-sm sm:text-base leading-relaxed text-neutral-700 font-sans bg-slate-50 p-4 rounded-xl border border-neutral-200/70 whitespace-pre-line">
              {aiExplanationText || "🚨 ตรวจพบโครงสร้างคำเฉลยว่างเปล่า กรุณาตรวจสอบการตั้งค่า API Key หรือตรวจสอบการเชื่อมต่ออินเทอร์เน็ต"}
            </div>
          </div>

          {c?.references?.length > 0 || result?.sources?.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs font-mono uppercase tracking-wider text-neutral-400 border-b border-neutral-200 pb-1 font-bold">
                Medical Literature & References
              </div>
              <ul className="space-y-1.5 px-1">
                {(result?.sources || c?.references || []).map((s, i) => (
                  <li key={i} className="flex gap-2 text-xs leading-relaxed text-neutral-500 font-mono">
                    <span className="font-bold">[{i + 1}]</span>
                    <span className="font-sans text-neutral-600 text-sm">{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="pt-6 border-t border-dashed border-neutral-300 flex flex-wrap gap-4 justify-between items-end text-xs font-mono text-neutral-400">
            <div>
              <div>SYSTEM: COMPILER v2.6.4 (SOURCE: {result?.source || "unknown"})</div>
              <div>VERIFIED BY: AI PATHOLOGIST SYSTEM</div>
            </div>
            <div className="text-center w-44">
              <div className="h-9 border-b border-neutral-400 flex items-center justify-center font-serif text-sm italic text-neutral-600 font-bold tracking-wide">
                AI Instructor
              </div>
              <div className="mt-1 text-[11px] font-bold">Attending Pathologist</div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 mb-8 flex w-full max-w-3xl shrink-0 flex-col sm:flex-row justify-center items-center gap-3">
        <Link
          href="/"
          className="w-full sm:flex-1 text-center rounded-xl bg-white px-6 py-4 text-sm font-bold text-neutral-700 shadow-xl hover:bg-neutral-50 transition active:scale-95"
        >
          🏠 กลับหน้าหลัก
        </Link>

        <button
          onClick={reset}
          className="w-full sm:flex-1 rounded-xl bg-neutral-800 px-6 py-4 text-sm font-bold tracking-wider uppercase text-white shadow-xl transition hover:bg-neutral-900 active:scale-95"
        >
          เล่นซ้ำเคสนี้ ↺
        </button>

        {hasNextCase ? (
          <Link
            href={`/play/${nextCaseId}`}
            className="w-full sm:flex-1 text-center rounded-xl bg-emerald-500 px-6 py-4 text-sm font-bold text-white shadow-xl transition hover:bg-emerald-600 active:scale-95"
          >
            ด่านต่อไป ➔
          </Link>
        ) : (
          <button
            disabled
            className="w-full sm:flex-1 rounded-xl bg-white/20 border border-white/30 px-6 py-4 text-sm font-bold text-neutral-100 shadow-sm cursor-not-allowed backdrop-blur-sm"
          >
            🎉 จบทุกด่านในระบบแล้ว
          </button>
        )}
      </div>
    </div>
  );
}