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
      setMsg(error.message || "Something went wrong. Please try again.");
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
          <h1 style={{ fontSize: 26, color: "var(--opd-purple-d)", lineHeight: 1, margin: 0, fontWeight: "inherit" }}>
            ORAL PATHO DETECTIVE
          </h1>
          <p style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", color: "var(--opd-muted)", fontSize: 13, marginTop: 8 }}>
            {mode === "login" ? "Log in to start investigating" : "Register a new student account"}
          </p>
        </div>

        <label htmlFor="login-id" style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "var(--opd-muted)", display: "block", marginBottom: 6 }}>
          Student ID
        </label>
        <input
          id="login-id"
          type="text"
          autoComplete="username"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          placeholder="e.g. 6510123"
          className="opd-input"
          style={{ marginBottom: 14 }}
        />

        <label htmlFor="login-pw" style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "var(--opd-muted)", display: "block", marginBottom: 6 }}>
          Password
        </label>
        <input
          id="login-pw"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="At least 6 characters"
          className="opd-input"
          style={{ marginBottom: 18 }}
        />

        {msg && (
          <p role="alert" style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "var(--opd-bad)", background: "#fdeef2", border: "1px solid #f6c9d6", padding: 10, borderRadius: 10, marginBottom: 14 }}>
            {msg}
          </p>
        )}
        {ok && (
          <p role="status" style={{ fontFamily: "'IBM Plex Sans Thai',sans-serif", fontSize: 13, color: "var(--opd-ok)", background: "#eafaf0", border: "1px solid #bfe8cf", padding: 10, borderRadius: 10, marginBottom: 14 }}>
            {ok}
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
            marginTop: 10,
            width: "100%",
            minHeight: 44,
            background: "none",
            border: "none",
            cursor: "pointer",
            fontFamily: "'IBM Plex Sans Thai',sans-serif",
            fontSize: 14,
            color: "var(--opd-purple-d)",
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
