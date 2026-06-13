import { createClient } from '@supabase/supabase-js';

// 🔌 สร้าง Supabase client แบบ lazy — จะสร้างก็ต่อเมื่อมีการเรียกใช้จริงตอนรันไทม์
// กันไม่ให้ build พังตอน Next.js import ไฟล์นี้ ถ้า env ยังไม่ถูกตั้ง
let _supabase = null;

function getSupabase() {
  if (_supabase) return _supabase;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    console.warn("⚠️ [caseData] ไม่พบ Supabase env — ข้ามการสร้าง client (build จะไม่พัง แต่จะดึงข้อมูลไม่ได้จนกว่าจะตั้ง env)");
    return null; // ไม่ throw → build ผ่าน
  }

  _supabase = createClient(url, key);
  return _supabase;
}

/**
 * 🛠️ ฟังก์ชันสมานรอยร้าว (Adapter)
 * แปลงข้อมูลจากคอลัมน์ในตาราง cases พร้อมหั่นประวัติเป็นข้อๆ
 */
function convertToGameSchema(raw) {
  console.log("🔥 ของสดจาก DB ก้อน raw:", raw);
  if (!raw) return null;

  const theAnswer = raw.correct_diagnosis || "ไม่ได้ตั้งค่าคำตอบไว้";
  const caseId = String(raw.id);

  // 🎯 ดึง Url ตัวจริงตอนรันไทม์มาทำ Base URL ถ้ารันจริงค่าจริงจะมา รูปจะไม่เอ๋อ
  const currentUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const storageBaseUrl = `${currentUrl}/storage/v1/object/public/image`;

  const rawHistory = raw['็history'] || raw.history;
  const safeHistory = Array.isArray(rawHistory)
    ? rawHistory
    : (typeof rawHistory === 'string' && rawHistory.trim() !== ''
        ? rawHistory.split('\n').map(item => item.trim().replace(/^- /, '')).filter(item => item !== '')
        : []);

  const safeDescription = raw.description || raw['อาการสำคัญ (Chief Complaint):'] || "ไม่มีคำอธิบายเคสคนไข้ในระบบ";

  return {
    id: raw.id,
    title: raw.title || raw.name || "เคสชันสูตร",
    description: safeDescription,
    history: safeHistory,
    patient: {
      name: raw.patient_name || "ไม่ระบุชื่อ",
      age: raw.patient_age || "ไม่ระบุอายุ",
      gender: raw.patient_gender || "ไม่ระบุเพศ",
      history: safeHistory,
      chiefComplaint: safeDescription
    },
    correct_answer: theAnswer,
    correctDiagnosis: theAnswer,
    correctDiagnosisLabel: theAnswer,
    correct_diagnosis: theAnswer,
    startingIP: Number(raw.startingIP) || 100,
    investigations: {
      clinical: {
        label: "ตรวจช่องปาก",
        sublabel: "Clinical Examination",
        cost: Number(raw.clinical_cost) || 10,
        finding: raw.clinical_desc || "ไม่พบข้อมูลลักษณะทางคลินิก",
        image: `${storageBaseUrl}/clinical/${caseId}_clinical.png`,
        caption: "Clinical View"
      },
      radiographic: {
        label: "ดูฟิล์ม X-Ray",
        sublabel: "Radiographic Examination",
        cost: Number(raw.xray_cost) || 15,
        finding: raw.xray_desc || "ไม่พบข้อมูลภาพถ่ายรังสี",
        image: `${storageBaseUrl}/xray/${caseId}_xray.png`,
        caption: "Radiographic View"
      },
      microscopic: {
        label: "เข้าห้องแล็บชิ้นเนื้อ",
        sublabel: "Microscopic Examination",
        cost: Number(raw.histo_cost) || 25,
        finding: raw.histo_desc || "ไม่พบข้อมูลผลตรวจทางจุลพยาธิวิทยา",
        image: `${storageBaseUrl}/histo/${caseId}_histo.png`,
        caption: "Microscopic View",
        hotspots: Array.isArray(raw.hotspots) ? raw.hotspots : []
      }
    },
    keyEvidence: Array.isArray(raw.keyEvidence) ? raw.keyEvidence : (Array.isArray(raw.supportingEvidence) ? raw.supportingEvidence : []),
    supportingEvidence: Array.isArray(raw.supportingEvidence) ? raw.supportingEvidence : (Array.isArray(raw.keyEvidence) ? raw.keyEvidence : []),
    explanation: raw.explanation || raw.feedback || "",
    references: Array.isArray(raw.references) ? raw.references : []
  };
}

/**
 * 📥 ฟังก์ชันยิงดึงข้อมูลคดีเดี่ยวจากตาราง cases
 */
export async function fetchCaseDataById(id) {
  const supabase = getSupabase();
  if (!supabase) return null; // env ไม่มี → คืน null เฉยๆ ไม่พัง

  try {
    const { data, error } = await supabase
      .from('cases')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error(`❌ ดึงข้อมูลจากตาราง cases (id: ${id}) ล้มเหลว:`, error.message);
      return null;
    }

    return convertToGameSchema(data);
  } catch (err) {
    console.error("🚨 ระบบขัดข้องในฟังก์ชัน fetchCaseDataById:", err.message);
    return null;
  }
}

/**
 * 📋 ดึงรายการเคสทั้งหมด (id + name) สำหรับหน้าเลือกด่าน
 * ใช้ anon key — อ่าน cases ได้ (RLS อนุญาต)
 */
export async function fetchAllCases() {
  const supabase = getSupabase();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from("cases")
      .select("id, name")
      .order("id", { ascending: true });

    if (error) {
      console.error("❌ ดึงรายการเคสล้มเหลว:", error.message);
      return [];
    }
    return data || [];
  } catch (err) {
    console.error("🚨 ระบบขัดข้องในฟังก์ชัน fetchAllCases:", err.message);
    return [];
  }
}