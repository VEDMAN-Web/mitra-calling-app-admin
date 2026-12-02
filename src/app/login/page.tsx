"use client";

import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/icons";

// Dev-only autofill so we don't retype credentials. Never filled in production builds.
const DEV = process.env.NODE_ENV !== "production";
const DEFAULT_EMAIL = DEV ? "admin@mitra.com" : "";
const DEFAULT_PASSWORD = DEV ? "Admin@123" : "";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState(DEFAULT_EMAIL);
  const [password, setPassword] = useState(DEFAULT_PASSWORD);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Next.js keeps hidden pages in memory, so reset the password when leaving.
  useLayoutEffect(() => {
    return () => {
      setPassword(DEFAULT_PASSWORD);
      setShow(false);
      setError(null);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
        <main className="card login-card">
          <div className="row">
            <span className="sb-logo">
              <Icon name="video" />
            </span>
            <span className="col">
              <span style={{ fontSize: 18, fontWeight: 700, lineHeight: "24px" }}>Mitra</span>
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
                placeholder="e.g. admin@mitra.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
  );
}
