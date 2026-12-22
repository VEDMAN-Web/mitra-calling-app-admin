"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { ModerationResponse } from "@/lib/types";

const LIMIT_MIN = 1;
const LIMIT_MAX = 100;
const RANGE_ERROR = `Write a number from ${LIMIT_MIN} to ${LIMIT_MAX}.`;

/** What the admin sees: switches, and the limits as percent text (80 for 0.8). */
interface Form {
  enabled: boolean;
  scanAdmin: boolean;
  threshold: string;
  videoThreshold: string;
}

type TextKey = "threshold" | "videoThreshold";

/** 0.8 -> "80". Rounded so 0.85 * 100 does not show as 85.00000000000001. */
const toPercent = (fraction: number) => String(Number((fraction * 100).toFixed(2)));

/** "80" -> 0.8 */
const toFraction = (percent: string) => Number((Number(percent.trim()) / 100).toFixed(4));

/** Returns the problem with a limit, or null when it is a good number. The video limit may be empty. */
function limitError(value: string, allowEmpty: boolean): string | null {
  const text = value.trim();
  if (!text) return allowEmpty ? null : RANGE_ERROR;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return RANGE_ERROR;
  const n = Number(text);
  return n >= LIMIT_MIN && n <= LIMIT_MAX ? null : RANGE_ERROR;
}

/** Reads the server answer. Returns null when it is not what we expect. */
function parse(data: ModerationResponse | null) {
  const s = data?.settings;
  if (!s || !Number.isFinite(s.threshold)) return null;
  // `custom` only has what the admin has set: no video limit there means "same as image limit".
  const video = data.custom ? data.custom.videoThreshold : s.videoThreshold;
  const form: Form = {
    enabled: Boolean(s.enabled),
    scanAdmin: Boolean(s.scanAdmin),
    threshold: toPercent(s.threshold),
    videoThreshold: typeof video === "number" && Number.isFinite(video) ? toPercent(video) : "",
  };
  const d = data.defaults;
  const defaults = {
    threshold: typeof d?.threshold === "number" ? toPercent(d.threshold) : null,
    videoThreshold: typeof d?.videoThreshold === "number" ? toPercent(d.videoThreshold) : null,
  };
  return { form, defaults, updatedAt: data.updatedAt ?? null };
}

/** The 18+ upload check. The backend reads these settings and blocks explicit uploads. */
export default function ModerationSettings() {
  const [saved, setSaved] = useState<Form | null>(null);
  const [draft, setDraft] = useState<Form | null>(null);
  const [defaults, setDefaults] = useState<{ threshold: string | null; videoThreshold: string | null }>({
    threshold: null,
    videoThreshold: null,
  });
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch("/api/admin/moderation-settings").catch(() => null);
    const data = res?.ok ? ((await res.json().catch(() => null)) as ModerationResponse | null) : null;
    const parsed = parse(data);
    if (!parsed) {
      setLoadError(true);
      return false;
    }
    setSaved(parsed.form);
    setDraft(parsed.form);
    setDefaults(parsed.defaults);
    setUpdatedAt(parsed.updatedAt);
    return true;
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  const isChanged = (k: keyof Form) => {
    if (!saved || !draft) return false;
    const now = draft[k];
    return typeof now === "string" ? now.trim() !== saved[k] : now !== saved[k];
  };

  // Only a box the admin has changed can have an error: the numbers from the server are already good.
  const errorOf = (k: TextKey) => (isChanged(k) && draft ? limitError(draft[k], k === "videoThreshold") : null);

  const anyChanged = (["enabled", "scanAdmin", "threshold", "videoThreshold"] as const).some(isChanged);
  const anyError = Boolean(errorOf("threshold") || errorOf("videoThreshold"));

  function edit<K extends keyof Form>(key: K, value: Form[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  }

  async function save() {
    if (!saved || !draft || saving) return;
    if (anyError) return setToast("Fix the numbers marked in red first.");

    // Send only what was changed. An empty video limit goes as null: use the image limit.
    const payload: { enabled?: boolean; scanAdmin?: boolean; threshold?: number; videoThreshold?: number | null } = {};
    if (isChanged("enabled")) payload.enabled = draft.enabled;
    if (isChanged("scanAdmin")) payload.scanAdmin = draft.scanAdmin;
    if (isChanged("threshold")) payload.threshold = toFraction(draft.threshold);
    if (isChanged("videoThreshold")) {
      payload.videoThreshold = draft.videoThreshold.trim() === "" ? null : toFraction(draft.videoThreshold);
    }

    setSaving(true);
    const res = await adminFetch("/api/admin/moderation-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);

    if (!res?.ok) {
      setSaving(false);
      const message = res ? (await res.json().catch(() => null))?.message : null;
      return setToast(typeof message === "string" ? message : "Could not save the 18+ check. Try again.");
    }

    // Read the settings again, so the page shows what the server really uses now.
    const reloaded = await load();
    setSaving(false);
    setToast(reloaded ? "18+ check saved" : "18+ check saved, but could not read it back. Refresh the page.");
  }

  const loading = !draft && !loadError;

  const defaultLine = (k: TextKey) => {
    const value = defaults[k];
    if (value !== null) return `Default: ${value}`;
    return k === "videoThreshold" ? "Default: same as image limit" : null;
  };

  const limitBox = (k: TextKey, label: string, note: string | null) => {
    if (!draft) {
      return (
        <div className="field" aria-hidden="true">
          <Sk w={140} h={18} />
          <Sk h={48} r={12} />
        </div>
      );
    }
    const error = errorOf(k);
    const id = `moderation-${k}`;
    const fallback = defaultLine(k);
    return (
      <div className="field">
        <label className="lbl" htmlFor={id}>
          {label}
        </label>
        <span className="ig big" style={error ? { borderColor: "var(--er)" } : undefined}>
          <input
            id={id}
            value={draft[k]}
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-hint`}
            disabled={saving}
            onChange={(e) => edit(k, e.target.value)}
          />
          <span className="unit">%</span>
        </span>
        <span id={`${id}-hint`} className="col">
          {error ? (
            <span className="hint" style={{ color: "var(--er)", fontWeight: 600 }} role="alert">
              {error}
            </span>
          ) : (
            note && <span className="hint">{note}</span>
          )}
          {fallback && <span className="hint">{fallback}</span>}
        </span>
      </div>
    );
  };

  const switchRow = (k: "enabled" | "scanAdmin", title: string) => {
    const id = `moderation-${k}`;
    return (
      <div className="setrow">
        <span id={`${id}-label`} className="h3">
          {title}
        </span>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          {draft ? (
            <button
              type="button"
              className={`sw ${draft[k] ? "on" : ""}`}
              role="switch"
              aria-checked={draft[k]}
              aria-labelledby={`${id}-label`}
              disabled={saving}
              onClick={() => edit(k, !draft[k])}
            />
          ) : (
            <Sk w={52} h={32} r={999} />
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2 className="h2">18+ upload check</h2>
          <p className="desc">
            Photos and videos are checked when they are uploaded. Limits are {LIMIT_MIN} to {LIMIT_MAX}. Change a
            setting, then press Save 18+ check.
          </p>
        </div>
      </div>

      {loadError && (
        <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
          Could not load the 18+ check.
          <button type="button" className="btn btn-s btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {(loading || draft) && (
        <div aria-busy={loading}>
          {switchRow("enabled", "Check uploads for 18+ content")}
          <div className="g2" style={{ padding: "8px 0 16px" }}>
            {limitBox("threshold", "Image limit (%)", null)}
            {limitBox("videoThreshold", "Video limit (%)", "Empty = same as image limit")}
          </div>
          {switchRow("scanAdmin", "Also check uploads made from this admin panel")}
          <div className="col" style={{ gap: 6, marginTop: 8, fontSize: 15, lineHeight: "22px" }}>
            <p className="desc">
              <strong>How to choose the limit:</strong> every photo/video gets a score from 0 to 100. If the score is at
              or above your limit, the upload is blocked.
            </p>
            <ul className="desc" style={{ listStyle: "disc", paddingLeft: 20, margin: 0 }}>
              <li>
                Higher limit (e.g. 90) = more relaxed. Only very clear explicit content is blocked; some very revealing
                photos can get through.
              </li>
              <li>
                Lower limit (e.g. 60) = stricter. More photos are blocked, and some normal photos (tight clothes,
                close-ups) may be blocked by mistake.
              </li>
              <li>
                80 is recommended: blocks explicit and very revealing content, allows swimwear and normal selfies.
              </li>
            </ul>
            <p className="desc">
              Videos: a video is blocked only when at least 2 moments of it reach the limit, or 1 moment is 97 or above.
              One odd frame will not block a normal video.
            </p>
            <p className="desc">Change the number a little at a time (5 or 10). Changes take effect within 30 seconds.</p>
          </div>
        </div>
      )}

      {draft && (
        <div className="row" style={{ gap: 8, marginTop: 20, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-p btn-sm" disabled={!anyChanged || saving} onClick={save}>
            {saving ? "Saving…" : "Save 18+ check"}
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
