import { NextResponse } from "next/server";

export const runtime = "nodejs";

// 📥 ปรับ Prompt บังคับให้ AI ประเมินบทวิเคราะห์และแยกคะแนนตามข้อกำหนดใหม่
function buildSystemPrompt(caseData) {
  const actualCorrectAnswer = caseData.correct_answer || caseData.correct_diagnosis || caseData.correctDiagnosisLabel || caseData.correctDiagnosis || "ไม่ระบุข้อมูลเฉลย";

  return `คุณคือ "อาจารย์หมอพยาธิวิทยาช่องปาก" (AI Pathologist Instructor) ผู้เชี่ยวชาญ ทำหน้าที่ตรวจคำตอบและให้คะแนนแก่นักเรียนแพทย์ในเกมจำลองการวินิจฉัย

ข้อมูลเฉลยของเคสนี้:
- การวินิจฉัยที่ถูกต้อง: ${actualCorrectAnswer}
- หลักฐานสำคัญที่ควรถูกอ้างถึง: ${(caseData.keyEvidence || []).join(" / ")}

ภารกิจของคุณคืออ่านคำตอบและคำอธิบายหลักฐานสนับสนุนของนักศึกษา จากนั้นประเมินผลและตอบกลับมาในรูปแบบ JSON Object เท่านั้น (ห้ามมีข้อความอื่นหรือ markdown นอกเหนือจาก JSON) โดยมีเกณฑ์การให้คะแนนดังนี้:

[โครงสร้าง JSON ที่ต้องตอบกลับ]
{
  "diagnosisLabel": "ชื่อโรคที่นักศึกษาพิมพ์เข้ามา",
  "breakdown": {
    "dxPts": <ตัวเลข 0-50>,       // คะแนนความแม่นยำในการวินิจฉัยโรค (เต็ม 50 คะแนน พิจารณาตามความถูกต้องของชื่อโรคที่เลือกวินิจฉัย)
    "evidencePts": <ตัวเลข 0-30>   // คะแนนการประเมินคำอธิบายหลักฐานสนับสนุน (เต็ม 30 คะแนน)
  },
  "explanation": "<เขียนคำอธิบายเชิงพยาธิวิทยาช่องปากและบทวิเคราะห์อย่างละเอียดเป็นภาษาไทย เฉลยว่าโรคที่ถูกต้องคืออะไรเพราะเหตุใด เชื่อมโยงกับหลักฐานของเคส ชี้จุดดีจุดด้อย และอธิบาย key differential diagnosis สั้น ๆ>",
  "sources": ["<แหล่งอ้างอิง 1>", "<แหล่งอ้างอิง 2>", "..."]
}

[เกณฑ์การพิจารณาคะแนนส่วน "evidencePts" (เต็ม 30 คะแนน)]:
ให้คุณวิเคราะห์และประเมินผลจากข้อความ "คำอธิบายหลักฐานสนับสนุน (explanation)" ที่นักศึกษาพิมพ์ส่งเข้ามาโดยตรง ดูว่ามีการหยิบยกเหตุผลทางพยาธิวิทยา, อาการคลินิก, ภาพรังสี หรือผลแล็บชิ้นเนื้อมาอธิบายเชื่อมโยงได้ถูกต้องและสมเหตุสมผลเชิงวิชาการหรือไม่ ให้คะแนนตามความสมบูรณ์ของเนื้อหาคำอธิบายสูงสุด 30 คะแนน (ไม่ต้องพิจารณาจำนวนจุดที่คลิกสืบค้น)`;
}

function buildUserPrompt({ diagnosisLabel, reasoning }) {
  return `[ข้อมูลคำตอบจากนักศึกษา]
- โรคที่เลือกวินิจฉัย (chosenDiagnosis): "${diagnosisLabel}"
- คำอธิบายหลักฐานสนับสนุน (explanation): "${reasoning}"

โปรดประเมินผล ให้คะแนน และตอบกลับเป็น JSON Object ตามโครงสร้างที่กำหนดอย่างเคร่งครัด (ต้องเลือกจับคู่คัดลอกแหล่งอ้างอิงจาก references ในข้อมูลตัวเคสเสมอ)`;
}

async function callOpenAI(system, user) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.4,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

async function callGemini(system, user) {
  const model = process.env.GEMINI_MODEL || "gemini-1.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

function fallbackEvaluate({ diagnosisLabel, reasoning, caseData }) {
  const text = (reasoning || "").toLowerCase();
  const cues = ["duct", "ดักท์", "ท่อ", "myoepithelial", "โตช้า", "slow", "benign", "ไม่ร้าย", "ขอบเขตชัด"];
  const hits = cues.filter((c) => text.includes(c)).length;
  
  let simulatedEvScore = Math.min(30, 10 + (hits * 4));
  if (text.length < 15) simulatedEvScore = Math.max(5, simulatedEvScore - 10);

  const actualCorrectAnswer = caseData.correct_answer || caseData.correctDiagnosisLabel || caseData.correctDiagnosis || "ไม่ระบุข้อมูลเฉลย";
  const userDx = (diagnosisLabel || "").trim().toLowerCase();
  const correctDx = actualCorrectAnswer.trim().toLowerCase();
  const dxPts = userDx === correctDx ? 50 : 20;

  return { 
    breakdown: { dxPts, evidencePts: simulatedEvScore },
    explanation: `เฉลย: การวินิจฉัยที่ถูกต้องคือ ${actualCorrectAnswer}`, 
    sources: caseData.references || [] 
  };
}

function safeParse(raw, caseData) {
  try {
    const cleaned = raw.replace(/```json|```/g, "").trim();
    const obj = JSON.parse(cleaned);
    
    const dxPts = Math.max(0, Math.min(50, Math.round(Number(obj.breakdown?.dxPts))));
    const evidencePts = Math.max(0, Math.min(30, Math.round(Number(obj.breakdown?.evidencePts))));
    
    if (Number.isNaN(dxPts) || Number.isNaN(evidencePts) || typeof obj.explanation !== "string") {
      return null;
    }
    
    let sources = Array.isArray(obj.sources) ? obj.sources.filter(Boolean) : [];
    if (sources.length === 0) sources = caseData.references || [];
    
    return { breakdown: { dxPts, evidencePts }, explanation: obj.explanation, sources };
  } catch {
    return null;
  }
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const { diagnosisLabel, reasoning, collected = {}, ip = 0, caseData } = body || {};
  
  if (!caseData) {
    return NextResponse.json({ error: "missing caseData" }, { status: 400 });
  }

  const system = buildSystemPrompt(caseData);
  const user = buildUserPrompt({ diagnosisLabel, reasoning });

  let aiEvaluation = null;
  let source = "fallback";

  try {
    let raw = "";
    if (process.env.OPENAI_API_KEY) {
      raw = await callOpenAI(system, user);
      source = "ai";
    } else if (process.env.GEMINI_API_KEY) {
      raw = await callGemini(system, user);
      source = "ai";
    }
    if (raw) aiEvaluation = safeParse(raw, caseData);
  } catch (e) {
    console.error("[evaluate] LLM failed:", e.message);
  }

  if (!aiEvaluation) {
    aiEvaluation = fallbackEvaluate({ diagnosisLabel, reasoning, caseData });
    source = "fallback";
  }

  const dxPts = aiEvaluation.breakdown.dxPts;
  const evidencePts = aiEvaluation.breakdown.evidencePts;

  // =========================================================================
  // 3. คะแนนบริหารทรัพยากรพลังงาน IP (เต็ม 20 แต้ม)
  // เกณฑ์ใหม่: หากใช้พลังงานไปไม่เกิน 10 IP ดีดคะแนนให้เต็ม 20 ทันที
  // =========================================================================
  const startingIP = caseData.startingIP || 100;
  const ipUsed = startingIP - ip; 
  
  let ipPts = 20;

  if (ipUsed <= 10) {
    ipPts = 20; 
  } else {
    const totalCostOfAll = Object.values(caseData.investigations || {}).reduce(
      (sum, inv) => sum + (inv.cost || 0), 
      0
    );
    const minPossibleIP = Math.max(0, startingIP - totalCostOfAll);

    if (startingIP > minPossibleIP) {
      const baseIPScore = 14; 
      const bonusRange = 20 - baseIPScore; 
      const efficiencyRatio = (ip - minPossibleIP) / (startingIP - minPossibleIP);
      ipPts = baseIPScore + Math.round(efficiencyRatio * bonusRange);
      ipPts = Math.max(0, Math.min(20, ipPts));
    } else {
      ipPts = 14;
    }
  }
  // =========================================================================

  const totalScore = dxPts + evidencePts + ipPts;

  const totalPossibleEv = Object.keys(collected).length || 3;
  const openedEvCount = Object.values(collected).filter(Boolean).length;

  return NextResponse.json({
    total: totalScore,
    correctDx: dxPts >= 35, 
    diagnosisLabel: diagnosisLabel,
    chosenCorrect: openedEvCount,
    correctCount: totalPossibleEv,
    chosenWrong: 0,
    breakdown: {
      dxPts,
      evidencePts, 
      ipPts,
    },
    // 🌟 ส่งเบิ้ลกระจายคีย์คำเฉลยละเอียด ดักหน้าบ้านทุกรูปแบบไม่มีโหว่แน่นอน
    note: aiEvaluation.explanation,
    explanation: aiEvaluation.explanation,
    feedback: aiEvaluation.explanation,
    commentary: aiEvaluation.explanation,
    
    source,
  });
}