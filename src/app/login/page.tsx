"use client";

import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/icons";

export default function LoginPage() {
  const router = useRouter();
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Next.js keeps hidden pages in memory, so reset the password when leaving.
  useLayoutEffect(() => {
    return () => {
      setPasswordInput("");
      setShow(false);
      setError(null);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Pasted text often carries a trailing space/newline or invisible chars; strip them.
    const clean = (s: string) => s.replace(/[​-‍﻿]/g, "").trim();
    const email = clean(emailInput);
    const password = clean(passwordInput);
    if (!email || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    setError(null);

    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }).catch(() => null);

    setLoading(false);
    if (!res?.ok) {
      setError(res?.status === 401 ? "Wrong email or password." : "Cannot reach the server. Try again in a minute.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="app">
      <div className="auth">
        <aside className="auth-art">
          <div className="row">
            <span className="sb-logo">
              <Icon name="video" />
            </span>
            <span style={{ fontSize: 18, fontWeight: 700 }}>Crush Call</span>
          </div>
          <div>
            <h2>Run your calling app from one place.</h2>
            <p>Approve profiles, watch calls, track payments and send payouts.</p>
          </div>
          <span style={{ fontSize: 13, color: "var(--ink-mut)" }}>Admin staff only</span>
        </aside>
        <div className="auth-form">
          <main className="card login-card">
            <div className="row">
              <span className="sb-logo">
                <Icon name="video" />
              </span>
              <span className="col">
                <span style={{ fontSize: 18, fontWeight: 700, lineHeight: "24px" }}>Crush Call</span>
                <span className="sm mut">Admin panel</span>
              </span>
            </div>

            <div>
              <h1 className="login-h">Log in</h1>
              <p className="desc" style={{ marginTop: 6 }}>
                Use the admin email and password you were given.
              </p>
            </div>

            <form className="col" style={{ gap: 16 }} onSubmit={handleSubmit} noValidate>
              <label className="field">
                <span className="lbl">Email</span>
                <input
                  className="input"
                  type="email"
                  autoComplete="username"
                  placeholder="e.g. admin@example.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                />
              </label>

              <div className="field">
                <label className="lbl" htmlFor="password">
                  Password
                </label>
                <span className="ig">
                  <input
                    id="password"
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Your password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-g btn-sm"
                    style={{ height: 36, marginRight: -8 }}
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? "Hide password" : "Show password"}
                  >
                    {show ? "Hide" : "Show"}
                  </button>
                </span>
              </div>

              {error && (
                <div className="alert er" role="alert">
                  {error}
                </div>
              )}

              <button type="submit" className="btn btn-p btn-w" disabled={loading}>
                {loading ? "Logging in…" : "Log in"}
              </button>
            </form>

            <p className="desc sm" style={{ paddingTop: 16, borderTop: "1px solid var(--line)" }}>
              Only admin staff can log in. Forgot your password? Ask the Super admin to reset it.
            </p>
          </main>
        </div>
      </div>
    </div>
  );
}
