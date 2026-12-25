"use client";

import { useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useState } from "react";
import Dialog from "@/components/Dialog";
import { adminFetch } from "@/lib/api";

const MIN_LENGTH = 6; // the backend refuses anything shorter

/** One password box with a Show / Hide button. */
function PasswordField({
  id,
  label,
  value,
  autoComplete,
  disabled,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  autoComplete: string;
  disabled: boolean;
  error?: string | null;
  onChange: (value: string) => void;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label className="lbl" htmlFor={id}>
        {label}
      </label>
      <span className="ig" style={error ? { borderColor: "var(--er)" } : undefined}>
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-g btn-sm"
          style={{ height: 36, marginRight: -8 }}
          onClick={() => setShow((s) => !s)}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        >
          {show ? "Hide" : "Show"}
        </button>
      </span>
      {error && (
        <span id={`${id}-err`} className="sm" style={{ color: "var(--er)", fontWeight: 600 }} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

/** The popup form. It is only on screen while open, so the boxes start empty every time. */
function PasswordForm({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Problems are shown only after the admin has typed in that box.
  const nextError =
    next && next.length < MIN_LENGTH
      ? `The new password must be at least ${MIN_LENGTH} characters.`
      : next && current && next === current
        ? "The new password must be different from the current one."
        : null;
  const againError = again && next !== again ? "The two new passwords do not match." : null;
  const ready = current !== "" && next !== "" && again !== "" && !nextError && !againError;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    const res = await adminFetch("/api/admin/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: current, newPassword: next }),
    }).catch(() => null);
    setSaving(false);

    if (!res) return setError("Could not reach the server. Check your internet and try again.");
    if (!res.ok) {
      const message = (await res.json().catch(() => null))?.message as string | undefined;
      return setError(message ?? `The password was not changed (error ${res.status}). Try again.`);
    }
    // The password changed, so sign out and make the admin log in again with the new one.
    await fetch("/api/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  }

  return (
    <form onSubmit={save} noValidate>
      <div className="modal-b">
        <p className="desc">After the password is changed you will be logged out. Log in again with the new password.</p>
        <PasswordField
          id="current-password"
          label="Current password"
          value={current}
          autoComplete="current-password"
          disabled={saving}
          onChange={setCurrent}
        />
        <PasswordField
          id="new-password"
          label="New password"
          value={next}
          autoComplete="new-password"
          disabled={saving}
          error={nextError}
          onChange={setNext}
        />
        <PasswordField
          id="confirm-password"
          label="Write the new password again"
          value={again}
          autoComplete="new-password"
          disabled={saving}
          error={againError}
          onChange={setAgain}
        />
        {error && (
          <div className="alert er" role="alert">
            {error}
          </div>
        )}
      </div>
      <div className="modal-f">
        <button type="button" className="btn btn-s" onClick={onClose} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className={`btn ${ready ? "btn-p" : "off"}`} disabled={!ready || saving}>
          {saving ? "Saving…" : "Change password"}
        </button>
      </div>
    </form>
  );
}

/** A small card in Settings. The button opens a popup to change the logged-in admin's own password. */
export default function ChangePassword() {
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => () => setOpen(false), []);
  const close = useCallback(() => setOpen(false), []);

  return (
    <section className="card">
      <div className="setrow" style={{ padding: 0 }}>
        <div>
          <h2 className="h2">Change password</h2>
          <p className="desc">Change the password you use to log in to this admin panel.</p>
        </div>
        <div>
          <button type="button" className="btn btn-s" onClick={() => setOpen(true)}>
            Change password
          </button>
        </div>
      </div>

      {open && (
        <Dialog title="Change password" onClose={close}>
          <PasswordForm onClose={close} />
        </Dialog>
      )}
    </section>
  );
}
