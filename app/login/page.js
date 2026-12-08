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
      setMsg("Enter your student ID and a password (at least 6 characters).");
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
      // Supabase limits sign-ins / sign-ups per network (one campus WiFi = one address):
      // say so plainly instead of the raw error, so a busy class knows to wait, not retype
      const limited = error.status === 429 || /rate limit|too many/i.test(error.message || "");
      setMsg(limited
        ? "Too many sign-ins from this network right now. Please wait about a minute, then try again."
        : error.message || "Something went wrong. Please try again.");
      return;
    }
    if (needsConfirm) {
      setOk("Account created! Please check your email to confirm, then log in.");
      return;
    }
    router.replace("/");
  }

  return (
    <main className="opd" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20 }}>
      <div className="teeth-bg" />

      <div className="opd-card" style={{ width: "100%", maxWidth: 380, padding: 32 }}>
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 6 }}>
            <span style={{ width: 72, height: 72, borderRadius: "50%", background: "linear-gradient(180deg,#5fb0ee,#2f86d6)", display: "inline-flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 20px rgba(47,134,214,.4)" }}>
              <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg>
            </span>
          </div>
          <div style={{ fontSize: 26, color: "var(--opd-purple)", lineHeight: 1 }}>
            ORAL PATHO DETECTIVE
          </div>
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "#9a8aa6", fontSize: 13, marginTop: 8 }}>
            {mode === "login" ? "Log in to start investigating" : "Register a new student account"}
          </p>
        </div>

        <label style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#6d6577", display: "block", marginBottom: 6 }}>
          Student ID
        </label>
        <input
          type="text"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          placeholder="e.g. 6510123"
          className="opd-input"
          style={{ marginBottom: 14 }}
        />

        <label style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#6d6577", display: "block", marginBottom: 6 }}>
          Password
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="At least 6 characters"
          className="opd-input"
          style={{ marginBottom: 18 }}
        />

        {msg && (
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#b91c4b", background: "#fdeef2", border: "1px solid #f6c9d6", padding: 10, borderRadius: 10, marginBottom: 14 }}>
            ⚠ {msg}
          </p>
        )}
        {ok && (
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "#15803d", background: "#eafaf0", border: "1px solid #bfe8cf", padding: 10, borderRadius: 10, marginBottom: 14 }}>
            ✓ {ok}
          </p>
        )}

        <button
          onClick={submit}
          disabled={busy}
          className="opd-btn btn-play"
          style={{ fontSize: 18, padding: 14, opacity: busy ? 0.7 : 1 }}
        >
          {busy ? "Please wait…" : mode === "login" ? "Log In" : "Sign Up"}
        </button>

        <button
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setMsg("");
            setOk("");
          }}
          style={{
            marginTop: 16,
            width: "100%",
            background: "none",
            border: "none",
            cursor: "pointer",
            fontFamily: "'IBM Plex Sans Thai',sans-serif",
            fontSize: 13,
            color: "#9a8aa6",
            textDecoration: "underline",
            textUnderlineOffset: 3,
          }}
        >
          {mode === "login" ? "No account yet? Register here" : "Already have an account? Log in"}
        </button>
      </div>
    </main>
  );
}
