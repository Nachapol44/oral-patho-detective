export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request) {
  try {
    // 📦 ย้ายตัวแปรและการสร้าง Client เข้ามาไว้ข้างในฟังก์ชันเรียบร้อยสัส!
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    // ระบบจะสร้างตัวเชื่อมต่อเฉพาะตอนที่มีคนกดเรียกใช้จริงเท่านั้น ตอนบิวด์จะไม่พังแล้ว
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await request.json();
    const { case_id, case_name, score } = body;

    console.log("📥 ข้อมูลที่ได้รับจากหน้าบ้าน:", body);

    // 1. ดึงข้อมูลเดิมจากตาราง case_analytics ของเคสนี้
    const { data: currentData, error: fetchError } = await supabase
      .from('case_analytics')
      .select('total_players, average_score')
      .eq('case_id', case_id)
      .single();

    // กรณีที่ไม่ใช่ error หาข้อมูลไม่เจอ (PGRST116 = ไม่มีเรคคอร์ดเดิม) ให้ throw error ออกไป
    if (fetchError && fetchError.code !== 'PGRST116') {
      throw fetchError;
    }

    let newTotalPlayers = 1;
    let newAverageScore = score;

    // 2. ถ้ามีข้อมูลเดิมอยู่แล้ว ให้เอามาคำนวณค่าเฉลี่ยใหม่
    if (currentData) {
      const oldTotal = currentData.total_players || 0;
      const oldAvg = currentData.average_score || 0;
      
      newTotalPlayers = oldTotal + 1;
      // สูตรคำนวณค่าเฉลี่ย: ((ค่าเฉลี่ยเดิม * คนเดิม) + คะแนนใหม่) / จำนวนคนทั้งหมด
      newAverageScore = ((oldAvg * oldTotal) + score) / newTotalPlayers;
    }

    // 3. บันทึก/อัปเดต ลงฐานข้อมูล (Upsert = มีอยู่แล้วให้อัปเดต, ไม่มีให้สร้างใหม่)
    const { data, error: upsertError } = await supabase
      .from('case_analytics')
      .upsert({
        case_id: case_id,
        case_name: case_name,
        total_players: newTotalPlayers,
        average_score: Number(newAverageScore.toFixed(2)) // ปัดทศนิยม 2 ตำแหน่ง
      }, { onConflict: 'case_id' }); // กำหนดว่าถ้า case_id ซ้ำให้อัปเดตทับ

    if (upsertError) {
      console.error("❌ Supabase Upsert Error:", upsertError);
      throw upsertError;
    }

    return NextResponse.json({ success: true, message: "อัปเดตสถิติสำเร็จ" });

  } catch (error) {
    console.error("❌ API Route Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}