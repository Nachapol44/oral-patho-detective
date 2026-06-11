"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import AuthGate from "@/components/AuthGate";
import { FaStar } from "react-icons/fa";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function HomeClient({ cases }) {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [caseScores, setCaseScores] = useState({});

  useEffect(() => {
    console.log("👤 user:", user?.id);
    if (!user) return;

    const fetchUserScores = async () => {
      try {
        const { data, error } = await supabase
          .from("student_progress")
          .select("case_id, score")
          .eq("user_id", user.id);

        console.log("📦 data:", data);
        console.log("❌ error:", error);

        if (error) {
          console.error("Error fetching progress:", error.message);
          return;
        }

        if (data) {
          const scoreMap = {};
          data.forEach((row) => {
            scoreMap[row.case_id] = row.score;
          });
          console.log("🗺️ scoreMap:", scoreMap);
          setCaseScores(scoreMap);
        }
      } catch (err) {
        console.error("Fetch scores error:", err);
      }
    };

    fetchUserScores();
  } , [user]);

  const playRandom = () => {
    if (!cases || !cases.length) return;
    const c = cases[Math.floor(Math.random() * cases.length)];
    router.push(`/play/${c.id}`);
  };

  const handleLogout = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <AuthGate>
      {/* 📜 💡 ใส่ h-screen, flex flex-col และ overflow-y-auto เพื่อให้หน้านี้เลื่อนขึ้น-ลงได้อิสระเมื่อด่านเยอะๆ */}
      <main className="mx-auto h-screen w-full bg-[#89CFF0] px-4 py-10 overflow-y-auto">
        <div className="mx-auto max-w-4xl pb-10">

          {user && (
            <div className="mb-8 flex items-center justify-between bg-white p-3 rounded-2xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-black">👤 Student:</span>
                <span className="text-purple-600 font-extrabold text-sm">
                  {user.email?.split("@")[0]}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-xl border-2 border-black bg-red-400 px-3 py-1.5 text-xs font-bold text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all hover:bg-red-500 active:translate-y-1 active:shadow-none"
              >
                ออกจากระบบ
              </button>
            </div>
          )}

          <header className="mb-10 text-center">
            <h1 className="text-4xl font-black tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">
              Oral Patho <span className="text-purple-600 drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]">Detective</span>
            </h1>
            <p className="mt-2 font-bold text-black bg-white/70 inline-block px-4 py-1 rounded-full border-2 border-black">
              เลือกระดับหรือเคสเพื่อเริ่มวินิจฉัย
            </p>
          </header>

          {/* 🎯 💡 ปรับโค้ดตรงนี้ บังคับให้จอใหญ่ (md ขึ้นไป) แบ่งเป็น 4 คอลัมน์เป๊ะๆ (grid-cols-4) พอตัวที่ 5 มาจะหล่นไปใต้ตัวที่ 1 ทันที */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 md:grid-cols-4 justify-items-center">
            {cases && cases.length > 0 ? (
              cases.map((c) => {
                const currentScore = caseScores[c.id] ?? caseScores[parseInt(c.id)] ?? 0;

                let yellowStarsCount = 0;
                if (currentScore >= 80) yellowStarsCount = 3;
                else if (currentScore >= 70) yellowStarsCount = 2;
                else if (currentScore >= 60) yellowStarsCount = 1;
                else yellowStarsCount = 0;

                return (
                  <div key={c.id} className="flex flex-col items-center w-full">
                    <Link
                      href={`/play/${c.id}`}
                      className="group relative flex aspect-square w-full max-w-[160px] sm:max-w-[180px] items-center justify-center rounded-[2rem] border-[4px] border-black bg-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all hover:scale-105 active:translate-y-2 active:shadow-[0px_0px_0px_0px_rgba(0,0,0,1)]"
                    >
                      <span className="text-5xl font-black text-black group-hover:text-purple-600">
                        {c.id}
                      </span>
                    </Link>

                    <div className="mt-4 flex gap-1">
                      {[1, 2, 3].map((starIdx) => {
                        const isYellow = starIdx <= yellowStarsCount;
                        return (
                          <FaStar
                            key={starIdx}
                            className={isYellow ? "text-[#FFD700]" : "text-[#D1D5DB]"}
                            size={24}
                            style={{
                              stroke: "black",
                              strokeWidth: "20px",
                              paintOrder: "stroke fill",
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-full py-10 text-center">
                <p className="text-lg font-bold text-white bg-red-500 border-4 border-black p-4 rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] inline-block">
                  ❌ ไม่พบข้อมูลด่านในระบบ (DB)
                </p>
              </div>
            )}
          </div>

          <div className="mt-16 flex justify-center">
            <button
              onClick={playRandom}
              className="rounded-full border-[4px] border-black bg-[#FF90E8] px-8 py-4 text-xl font-black text-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all hover:bg-[#FF65D7] active:translate-y-2 active:shadow-[0px_0px_0px_0px_rgba(0,0,0,1)]"
            >
              🎲 สุ่มด่าน (Random)
            </button>
          </div>

        </div>
      </main>
    </AuthGate>
  );
}