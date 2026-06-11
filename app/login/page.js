"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const { signIn, signUp, user, loading } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [user, loading, router]);

  async function submit() {
    if (!studentId || password.length < 6) {
      setMsg("กรุณากรอกรหัสนักศึกษาและรหัสผ่าน (อย่างน้อย 6 ตัวอักษร)");
      return;
    }
    setBusy(true);
    setMsg("");
    setOk("");

    const formattedEmail = studentId.includes("@") 
      ? studentId 
      : `${studentId}@student.chula.ac.th`;

    const fn = mode === "login" ? signIn : signUp;
    const { error, needsConfirm } = await fn(formattedEmail, password);
    
    setBusy(false);
    
    if (error) {
      setMsg(error.message || "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
      return;
    }
    
    if (needsConfirm) {
      setOk("สมัครสมาชิกสำเร็จ!");
      return;
    }
    
    router.replace("/");
  }

  return (
    // 🎨 [1] ปรับพื้นหลังเป็นสีฟ้าพาสเทล #89CFF0 (ผ่านสไตล์ inline เพื่อความชัวร์ของค่าสี)
    <main 
      className="grid min-h-screen place-items-center px-4" 
      style={{ backgroundColor: "#89CFF0" }}
    >
      {/* ⬜️ [2] ปรับกล่องเป็นสีขาวสะอาด (bg-white) และขอบเส้นเดี่ยวสีดำเข้มชัดเจน (border-2 border-black) */}
      <div className="w-full max-w-sm rounded-2xl border-2 border-black bg-white p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
        
        <div className="mb-6 text-center">
          {/* ⚕️ ปรับแต่งไอคอนให้ตัดกับขอบดำแบบเท่ๆ */}
          <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl border-2 border-black bg-purple text-xl text-white font-bold">
            ⚕
          </span>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Oral Patho <span className="text-purple">Detective</span>
          </h1>
          <p className="mt-1.5 text-xs font-medium text-slate-500">
            {mode === "login" ? "กรุณาเข้าสู่ระบบเพื่อเริ่มสืบคดี" : "ลงทะเบียนรหัสนักศึกษาใหม่"}
          </p>
        </div>

        <>
          {/* ช่องกรอกรหัสนักศึกษา */}
          <label className="mb-1 block font-semibold text-slate-800 text-sm">รหัสนักศึกษา</label>
          <input
            type="text"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            placeholder="เช่น 6510123"
            className="mb-4 w-full rounded-lg border-2 border-black bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:bg-slate-50 focus:ring-2 focus:ring-purple/20"
          />
          
          {/* ช่องกรอกรหัสผ่าน */}
          <label className="mb-1 block font-semibold text-slate-800 text-sm">รหัสผ่าน</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="อย่างน้อย 6 ตัวอักษร"
            className="mb-5 w-full rounded-lg border-2 border-black bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:bg-slate-50 focus:ring-2 focus:ring-purple/20"
          />

          {/* กล่องข้อความแจ้งเตือนสถานะ */}
          {msg && <p className="mb-4 text-sm font-semibold text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-lg">⚠ {msg}</p>}
          {ok && <p className="mb-4 text-sm font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg">✓ {ok}</p>}

          {/* ปุ่มหลัก - เพิ่มขอบดำให้เข้าเซ็ตกับกล่อง */}
          <button
            onClick={submit}
            disabled={busy}
            className="w-full rounded-lg border-2 border-black bg-purple py-3 font-bold text-white transition hover:translate-y-[-1px] active:translate-y-[1px] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          >
            {busy ? "กำลังดำเนินการ…" : mode === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
          </button>

          {/* ปุ่มสลับโหมด ล็อกอิน / สมัครสมาชิก */}
          <button
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setMsg("");
              setOk("");
            }}
            className="mt-5 w-full text-center text-xs font-bold text-slate-500 underline decoration-2 underline-offset-4 transition hover:text-black"
          >
            {mode === "login" ? "ยังไม่มีบัญชี? สมัครสมาชิกนักศึกษา" : "มีบัญชีอยู่แล้ว? กลับไปหน้าเข้าสู่ระบบ"}
          </button>
        </>
      </div>
    </main>
  );
}