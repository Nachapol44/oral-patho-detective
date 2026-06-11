export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// 📦 ย้ายตัวแปรต่อเชื่อม Supabase ไปไว้ข้างในฟังก์ชัน POST ทั้งแผงแล้วสัส!

export async function POST(request) {
  try {
    // 🛠️ ประกาศสร้าง Client ข้างในนี้ เพื่อไม่ให้พังตอน Vercel บิวด์ออนไลน์
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await request.json();
    const { user_id, case_id, score } = body;

    console.log("📥 [API] ข้อมูลที่ได้รับจากหน้าบ้าน:", body);

    if (!user_id || !case_id) {
      return NextResponse.json({ success: false, error: "ขาดข้อมูล user_id หรือ case_id" }, { status: 400 });
    }

    // 🔎 1. ดึงคะแนนเก่าของด่านนี้ของผู้ใช้คนนี้มาดูก่อน (ถ้ามี)
    const { data: existingProgress, error: fetchError } = await supabase
      .from('student_progress')
      .select('score')
      .eq('user_id', user_id)
      .eq('case_id', case_id)
      .maybeSingle(); // ใช้ maybeSingle เผื่อกรณีที่ยังไม่เคยเล่นเลยจะได้ไม่พัง

    if (fetchError) {
      console.error("❌ [Fetch Error]:", fetchError);
      return NextResponse.json({ success: false, error: fetchError.message }, { status: 500 });
    }

    // 🧠 2. เช็คเงื่อนไขคะแนนที่ดีที่สุด
    if (existingProgress) {
      console.log(`📊 ด่านนี้เคยเล่นแล้ว คะแนนเก่าคือ: ${existingProgress.score}, คะแนนใหม่คือ: ${score}`);
      
      if (score <= existingProgress.score) {
        console.log("⏭️ คะแนนใหม่น้อยกว่าหรือเท่ากับคะแนนเดิม ไม่ทำการบันทึกทับ");
        return NextResponse.json({ 
          success: true, 
          message: "คะแนนเดิมดีกว่าหรือเท่ากัน ไม่บันทึกทับ", 
          isNewHighScore: false 
        });
      }
    }

    // 💾 3. ใช้ .upsert() บันทึกข้อมูล (ถ้าคะแนนดีกว่า หรือยังไม่เคยเล่น)
    const { data, error } = await supabase
      .from('student_progress')
      .upsert(
        {
          user_id: user_id,
          case_id: case_id,
          score: score,
          updated_at: new Date() // แถมเวลาอัปเดตล่าสุดให้ด้วย
        }, 
        { onConflict: 'user_id,case_id' } 
      );

    if (error) {
      console.error("❌ [Supabase Upsert Error]:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    console.log("✅ [API] บันทึก/อัปเดตคะแนนที่ดีที่สุดลง student_progress สำเร็จ!");
    return NextResponse.json({ success: true, message: "บันทึกคะแนนที่ดีที่สุดสำเร็จ!", isNewHighScore: true });

  } catch (error) {
    console.error("❌ [API Catch Error]:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}