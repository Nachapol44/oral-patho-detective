"use client";

import { useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import LoadingScreen from "@/components/ui/LoadingScreen";

export default function Diagnosis() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { id } = useParams();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  if (loading || !user) return <LoadingScreen />;

  return (
    <main className="opd" style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="teeth-bg" />
      <div className="opd-card" style={{ maxWidth: 460, width: "90%", padding: "34px 28px", textAlign: "center", border: "3px solid var(--opd-line)" }}>
        <h1 style={{ fontSize: 30, color: "var(--opd-purple)", marginBottom: 12 }}>FINAL DIAGNOSIS</h1>
        <p style={{ color: "#6d6577", fontSize: 16, lineHeight: 1.5 }}>Type your final diagnosis here.</p>
        <p style={{ color: "#b09bc4", fontSize: 13, margin: "8px 0 24px" }}>(coming soon)</p>
        <button className="opd-btn btn-play" style={{ width: "auto", padding: "13px 30px", fontSize: 18, margin: "0 auto" }} onClick={() => router.push("/stages")}>
          Back to Cases
        </button>
      </div>
    </main>
  );
}
