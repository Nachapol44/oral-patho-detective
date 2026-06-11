import { createClient } from "@supabase/supabase-js";

// 📦 ฟังก์ชันช่วยสร้าง Client ข้างในเพื่อหลบเลี่ยงการรันตอนบิวด์
function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  
  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function getStorageImageUrl(folder, caseId) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const fileExtension = "png";
  return `${supabaseUrl}/storage/v1/object/public/image/${folder}/${caseId}_${folder}.${fileExtension}`;
}

function rowToCase(row) {
  if (!row) return null;

  try {
    const caseId = row.id ? row.id.toString() : "";
    if (!caseId) return null;

    const historyArray = row.description
      ? row.description.split("\n").filter((line) => line.trim() !== "")
      : ["ไม่มีข้อมูลประวัติผู้ป่วยในระบบ"];

    const correctAnswer = row.correct_answer || "ไม่ได้ตั้งค่าคำตอบไว้";

    return {
      id: caseId,
      title: row.name || `Case ${caseId}`,
      startingIP: 100,
      patient: {
        code: `PT-0${caseId}`,
        line1: row.description || "",
        chiefComplaint: row.clinical_desc || "พบรอยโรคบวมแปลกปลอมในช่องปาก",
        history: historyArray,
      },
      investigations: {
        clinical: {
          cost: 10,
          label: "Clinical Examination",
          image: getStorageImageUrl("clinical", caseId),
          finding: row.clinical_desc || "",
        },
        radiographic: {
          cost: 20,
          label: "Radiographic Findings",
          image: getStorageImageUrl("xray", caseId),
          finding: row.xray_desc || "",
        },
        microscopic: {
          cost: 30,
          label: "Microscopic Lab",
          image: getStorageImageUrl("histo", caseId),
          finding: row.histo_desc || "",
          hotspots: [],
        },
      },
      diagnosisOptions: [],
      correctDiagnosis: correctAnswer,
      correctDiagnosisLabel: correctAnswer,
      supportingEvidence: [],
      explanation: row.explanation || "",
      references: [],
    };
  } catch (err) {
    console.error(`❌ [rowToCase Error] เกิดปัญหากับด่าน ID ${row?.id}:`, err.message);
    return null;
  }
}

export async function getAllCases() {
  try {
    console.log("🔑 KEY:", process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(-10));
    console.log("🌐 URL:", process.env.NEXT_PUBLIC_SUPABASE_URL);

    // 🛠️ เรียกสร้าง Client ด้านในฟังก์ชันนี้แทน
    const supabaseAdmin = getSupabaseAdmin();

    const { data, error } = await supabaseAdmin
      .from("cases")
      .select("*")
      .order("id", { ascending: true });

    console.log("📦 rows:", data?.length, "| IDs:", data?.map(r => r.id));
    console.log("❌ error:", error);

    if (error) {
      console.error("[cases] getAllCases failed:", error.message);
      return [];
    }

    if (!data || data.length === 0) return [];

    return data.map((r) => rowToCase(r)).filter(Boolean);

  } catch (e) {
    console.error("[cases] getAllCases พัง:", e.message);
    return [];
  }
}

export async function getCase(id) {
  try {
    // 🛠️ เรียกสร้าง Client ด้านในฟังก์ชันนี้ด้วยเหมือนกัน
    const supabaseAdmin = getSupabaseAdmin();

    const { data, error } = await supabaseAdmin
      .from("cases")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !data) return null;
    return rowToCase(data);
  } catch (e) {
    console.error("[cases] getCase failed:", e.message);
    return null;
  }
}