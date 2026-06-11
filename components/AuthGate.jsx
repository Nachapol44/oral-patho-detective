"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function AuthGate({ children }) {
  const { user, loading, authEnabled } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (authEnabled && !loading && !user) router.replace("/login");
  }, [authEnabled, loading, user, router]);

  if (authEnabled && (loading || !user)) {
    return (
      <div className="grid min-h-screen place-items-center text-sm text-muted">
        กำลังตรวจสอบสิทธิ์…
      </div>
    );
  }
  return children;
}
