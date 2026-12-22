"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { AppLinkSet, AppLinks as AppLinksData } from "@/lib/types";

const groups = [
  { key: "user", title: "User app", note: "Links the user app shows." },
  { key: "partner", title: "Partner app", note: "Links the partner app shows." },
] as const;

const fields = [
  { key: "termsUrl", label: "Terms & Conditions" },
  { key: "privacyUrl", label: "Privacy Policy" },
  { key: "helpUrl", label: "Help & Support" },
] as const;

type GroupKey = (typeof groups)[number]["key"];
type FieldKey = (typeof fields)[number]["key"];

const MAX_LENGTH = 2048;

/** Returns the problem with a link, or null when it is a good https:// link. */
function linkError(value: string): string | null {
  const url = value.trim();
  if (!url) return "Write a link. It cannot be empty.";
  if (!url.toLowerCase().startsWith("https://")) return "The link must start with https://";
  if (url.length > MAX_LENGTH) return `The link must be ${MAX_LENGTH} characters or fewer.`;
  try {
    new URL(url);
  } catch {
    return "This is not a valid link.";
  }
  return null;
}

/** App links from the backend. The user app and the partner app read these links when they open. */
export default function AppLinks() {
  const [saved, setSaved] = useState<AppLinksData | null>(null);
  const [draft, setDraft] = useState<AppLinksData | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch("/api/admin/app-links").catch(() => null);
    const data = res?.ok
      ? ((await res.json().catch(() => null)) as { links?: AppLinksData; updatedAt?: string | null } | null)
      : null;
    if (!data?.links) {
      setLoadError(true);
      return;
    }
    setSaved(data.links);
    setDraft(data.links);
    setUpdatedAt(data.updatedAt ?? null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  const isChanged = (g: GroupKey, f: FieldKey) =>
    saved !== null && draft !== null && draft[g][f].trim() !== saved[g][f];

  // Only a link the admin has changed can have an error: the ones from the server are already good.
  const errorOf = (g: GroupKey, f: FieldKey) => (isChanged(g, f) ? linkError(draft![g][f]) : null);

  const anyChanged = groups.some((g) => fields.some((f) => isChanged(g.key, f.key)));
  const anyError = groups.some((g) => fields.some((f) => errorOf(g.key, f.key)));

  function edit(g: GroupKey, f: FieldKey, value: string) {
    setDraft((d) => (d ? { ...d, [g]: { ...d[g], [f]: value } } : d));
  }

  async function save() {
    if (!saved || !draft || saving) return;
    if (anyError) return setToast("Fix the links marked in red first.");

    // Send only the links that were changed.
    const payload: Partial<Record<GroupKey, Partial<AppLinkSet>>> = {};
    for (const g of groups) {
      for (const f of fields) {
        if (!isChanged(g.key, f.key)) continue;
        payload[g.key] = { ...payload[g.key], [f.key]: draft[g.key][f.key].trim() };
      }
    }

    setSaving(true);
    const res = await adminFetch("/api/admin/app-links", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);
    setSaving(false);

    if (!res?.ok) {
      const message = res ? (await res.json().catch(() => null))?.message : null;
      return setToast(message ?? "Could not save the links. Try again.");
    }
    const data = (await res.json().catch(() => null)) as { links?: AppLinksData; updatedAt?: string | null } | null;
    if (!data?.links) return setToast("Saved, but could not read the new links. Refresh the page.");
    setSaved(data.links);
    setDraft(data.links);
    setUpdatedAt(data.updatedAt ?? null);
    setToast("Links saved");
  }

  const loading = !draft && !loadError;

  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2 className="h2">App links</h2>
          <p className="desc">
            The user app and the partner app open these pages. Change a link, then press Save links. Use the Open button
            to check a link before you save it.
          </p>
        </div>
      </div>

      {loadError && (
        <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
          Could not load the app links.
          <button type="button" className="btn btn-s btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {(loading || draft) && (
        <div className="g2" aria-busy={loading}>
          {groups.map((g) => (
            <div key={g.key} className="col" style={{ gap: 16 }}>
              <div>
                <span className="h3">{g.title}</span>
                <p className="desc">{g.note}</p>
              </div>
              {fields.map((f) => {
                if (!draft) {
                  return (
                    <div key={f.key} className="field" aria-hidden="true">
                      <Sk w={140} h={18} />
                      <Sk h={48} r={12} />
                    </div>
                  );
                }
                const value = draft[g.key][f.key];
                const error = errorOf(g.key, f.key);
                const id = `app-link-${g.key}-${f.key}`;
                const openable = value.trim() !== "" && linkError(value) === null;
                return (
                  <div key={f.key} className="field">
                    <label className="lbl" htmlFor={id}>
                      {f.label}
                    </label>
                    <div className="row" style={{ gap: 8 }}>
                      <input
                        id={id}
                        className="input"
                        type="url"
                        inputMode="url"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="https://"
                        value={value}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `${id}-err` : undefined}
                        style={error ? { borderColor: "var(--er)" } : undefined}
                        disabled={saving}
                        onChange={(e) => edit(g.key, f.key, e.target.value)}
                      />
                      {openable ? (
                        <a
                          className="btn btn-s btn-sm"
                          href={value.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${f.label} link in a new tab`}
                        >
                          Open
                        </a>
                      ) : (
                        <button type="button" className="btn btn-s btn-sm" disabled aria-label={`Open ${f.label} link`}>
                          Open
                        </button>
                      )}
                    </div>
                    {error && (
                      <span id={`${id}-err`} className="sm" style={{ color: "var(--er)", fontWeight: 600 }} role="alert">
                        {error}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {draft && (
        <div className="row" style={{ gap: 8, marginTop: 20, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-p btn-sm" disabled={!anyChanged || saving} onClick={save}>
            {saving ? "Saving…" : "Save links"}
          </button>
          {anyChanged && (
            <button type="button" className="btn btn-s btn-sm" disabled={saving} onClick={() => setDraft(saved)}>
              Undo
            </button>
          )}
          <span className="hint" style={{ marginLeft: "auto" }}>
            {updatedAt ? `Last updated: ${dateTime(updatedAt)}` : "Not changed yet / defaults"}
          </span>
        </div>
      )}

      <Toast text={toast} onDone={hideToast} />
    </section>
  );
}
