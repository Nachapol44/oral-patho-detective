import { NextResponse } from "next/server";

export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  if (!apiKey) {
    return NextResponse.json(
      { ok: false, stage: "env", error: "ไม่พบ GEMINI_API_KEY ใน .env.local" },
      { status: 500 }
    );
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey, // ส่ง auth ผ่าน header เดียว เลี่ยงปัญหาคีย์ AQ.
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: "ตอบกลับสั้น ๆ ว่า: เชื่อมต่อสำเร็จ" }] }],
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          stage: "google",
          httpStatus: res.status,
          model,
          keyPrefix: apiKey.slice(0, 4), // โชว์แค่ขึ้นต้น ไม่เผยคีย์เต็ม
          error: data?.error?.message || "unknown error",
        },
        { status: 502 }
      );
    }

    const text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "(ไม่มีข้อความตอบกลับ)";

    return NextResponse.json({
      ok: true,
      model,
      keyPrefix: apiKey.slice(0, 4),
      reply: text.trim(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, stage: "network", error: err.message },
      { status: 500 }
    );
  }
}