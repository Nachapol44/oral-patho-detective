"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/context/AuthContext";
import LoadingScreen from "@/components/ui/LoadingScreen";

export default function AdminLayout({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [role, setRole] = useState("checking"); // checking | admin | editor | denied

  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/login"); return; }
    let alive = true;
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        if (!alive) return;
        const r = (data?.role || "").toLowerCase();
        setRole(r === "admin" || r === "editor" ? r : "denied");
      });
    return () => { alive = false; };
  }, [user, loading, router]);

  // editors may manage cases but not roles
  useEffect(() => {
    if (role === "editor" && pathname.startsWith("/admin/roles")) router.replace("/admin");
  }, [role, pathname, router]);

  if (loading || role === "checking") return <LoadingScreen />;

  if (role === "denied") {
    return (
      <main className="opd" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
        <div className="teeth-bg" />
        <div className="opd-card" style={{ maxWidth: 420, width: "100%", padding: "34px 28px", textAlign: "center" }}>
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="var(--opd-purple)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ margin: "0 auto 10px" }}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          <h1 style={{ fontSize: 24, color: "var(--opd-purple)", marginBottom: 8 }}>STAFF ONLY</h1>
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "#6d6577", fontSize: 15, marginBottom: 22 }}>This area is restricted to admins and editors.</p>
          <Link href="/" className="opd-btn btn-play" style={{ width: "auto", padding: "12px 30px", fontSize: 17, margin: "0 auto" }}>Back to Home</Link>
        </div>
      </main>
    );
  }

  const tabs = [
    { href: "/admin", label: "Cases", exact: true },
    { href: "/admin/stats", label: "Statistics" },
    ...(role === "admin" ? [{ href: "/admin/trash", label: "Trash" }, { href: "/admin/settings", label: "Settings" }, { href: "/admin/roles", label: "Roles" }] : []),
  ];
  const isActive = (t) => (t.exact ? pathname === t.href : pathname.startsWith(t.href));

  return (
    <main className="opd" style={{ minHeight: "100vh", position: "relative" }}>
      <div className="teeth-bg" />
      <header style={{ display: "flex", alignItems: "center", gap: 16, padding: "16px 26px", borderBottom: "2px solid var(--opd-line)", background: "rgba(255,255,255,.7)", backdropFilter: "blur(6px)", position: "sticky", top: 0, zIndex: 20 }}>
        <Link href="/admin" style={{ display: "inline-flex", alignItems: "center", gap: 9, textDecoration: "none" }}>
          <span style={{ width: 38, height: 38, borderRadius: 11, background: "linear-gradient(180deg,var(--opd-purple-l),var(--opd-purple))", display: "inline-flex", alignItems: "center", justifyContent: "center", boxShadow: "0 5px 12px rgba(31,95,168,.35)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h18M3 12h18M3 17h18" /></svg>
          </span>
          <span style={{ fontSize: 20, color: "var(--opd-purple)", letterSpacing: 0.5 }}>OPD Admin</span>
        </Link>
        <nav style={{ display: "flex", gap: 8, marginLeft: 10 }}>
          {tabs.map((t) => (
            <Link key={t.href} href={t.href} style={{ textDecoration: "none", fontSize: 15, padding: "8px 16px", borderRadius: 11, color: isActive(t) ? "#fff" : "var(--opd-ink)", background: isActive(t) ? "var(--opd-purple)" : "transparent", border: isActive(t) ? "none" : "2px solid var(--opd-line)" }}>
              {t.label}
            </Link>
          ))}
        </nav>
        <Link href="/" style={{ marginLeft: "auto", textDecoration: "none", fontSize: 14, color: "var(--opd-purple)" }}>← Exit to game</Link>
      </header>
      <div style={{ maxWidth: 1000, margin: "0 auto", padding: "26px 26px 60px" }}>{children}</div>
    </main>
  );
}
