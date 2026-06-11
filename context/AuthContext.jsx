"use client";

import { createContext, useContext, useEffect, useState } from "react";
// 💡 เปลี่ยนแปลง: ดึงมาแค่ supabase ส่วน supabaseEnabled เราไม่ใช้แล้วครับ
import { supabase } from "@/lib/supabaseClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // 💡 เปลี่ยนแปลง: บังคับให้เป็น true ไปเลย เพื่อให้ระบบตรวจสอบล็อกอินตอนเริ่มเว็บเสมอ
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // ลบการเช็ก if (!supabaseEnabled) ออก เพื่อบังคับให้ดึงข้อมูลจาก Supabase ทันที
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });

    return () => data.subscription?.unsubscribe();
  }, []);

  const value = {
    user,
    loading,
    // 💡 เปลี่ยนแปลง: บังคับให้เป็น true เพื่อบอกให้หน้าเว็บอื่นๆ รู้ว่า "ระบบล็อกอินเปิดแล้วนะ"
    authEnabled: true,

    async signUp(email, password) {
      // ลบตัวบล็อกการทำงานออก
      const { data, error } = await supabase.auth.signUp({ email, password });
      return { data, error, needsConfirm: !error && !data?.session };
    },

    async signIn(email, password) {
      // ลบตัวบล็อกการทำงานออก
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      return { data, error };
    },

    async signOut() {
      // ลบตัวบล็อกการทำงานออก
      await supabase.auth.signOut();
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}