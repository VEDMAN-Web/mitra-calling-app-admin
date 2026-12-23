"use client";

import { useCallback, useLayoutEffect, useState } from "react";
import Toast from "@/components/Toast";
import { DEFAULT_LIMITS, LIMIT_MAX_MB, LIMIT_MIN_MB, limitProblem, saveUploadLimits, useUploadLimits } from "@/lib/uploadLimits";
import type { UploadLimits as Limits } from "@/lib/uploadLimits";

const rows = [
  { key: "avatarMb", title: "Profile photo", note: "Her main photo." },
  { key: "galleryMb", title: "Gallery images", note: "Each photo in her gallery." },
  { key: "previewMb", title: "Preview video", note: "The short clip at the top of her profile." },
  { key: "videoMb", title: "Profile videos", note: "Each recorded video of her." },
  { key: "reelMb", title: "Reels", note: "Each short vertical clip." },
] as const;

/** The biggest photo or video file (in MB) the profile editor accepts. Kept in this browser only. */
export default function UploadLimits() {
  const limits = useUploadLimits();
  // What the admin has typed and not saved yet. A box that was not touched shows the saved number.
  const [draft, setDraft] = useState<Partial<Record<keyof Limits, string>>>({});
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  const valueOf = (k: keyof Limits) => draft[k] ?? String(limits[k]);
  const changed = (k: keyof Limits) => draft[k] !== undefined && draft[k].trim() !== String(limits[k]);
  const problemOf = (k: keyof Limits) => (changed(k) ? limitProblem(draft[k]!) : null);

  const anyChanged = rows.some((r) => changed(r.key));
  const anyProblem = rows.some((r) => problemOf(r.key));

  function save() {
    if (anyProblem) return setToast("Fix the numbers marked in red first.");
    const next: Limits = { ...limits };
    for (const r of rows) if (changed(r.key)) next[r.key] = Number(draft[r.key]!.trim());
    if (!saveUploadLimits(next)) return setToast("This browser would not save the limits. Check that site storage is allowed.");
    setDraft({});
    setToast("Upload limits saved");
  }

  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2 className="h2">Upload limits</h2>
          <p className="desc">
            The profile editor refuses a photo or video bigger than these numbers, before it is sent. Allowed: {LIMIT_MIN_MB} to {LIMIT_MAX_MB} MB.
            The first time, the limits are {DEFAULT_LIMITS.avatarMb} / {DEFAULT_LIMITS.galleryMb} MB for photos and {DEFAULT_LIMITS.previewMb} / {DEFAULT_LIMITS.videoMb} / {DEFAULT_LIMITS.reelMb} MB for videos.
          </p>
        </div>
      </div>
      <div className="g3">
        {rows.map((r) => {
          const problem = problemOf(r.key);
          const id = `upload-limit-${r.key}`;
          return (
            <div key={r.key} className="field">
              <label className="lbl" htmlFor={id}>
                {r.title}
              </label>
              <span className="ig big" style={problem ? { borderColor: "var(--er)" } : undefined}>
                <input
                  id={id}
                  value={valueOf(r.key)}
                  inputMode="numeric"
                  aria-invalid={problem ? true : undefined}
                  aria-describedby={`${id}-hint`}
                  onChange={(e) => setDraft((d) => ({ ...d, [r.key]: e.target.value }))}
                />
                <span className="unit">MB</span>
              </span>
              <span id={`${id}-hint`} className="hint" style={problem ? { color: "var(--er)", fontWeight: 600 } : undefined} role={problem ? "alert" : undefined}>
                {problem ?? r.note}
              </span>
            </div>
          );
        })}
      </div>
      <div className="row" style={{ gap: 8, marginTop: 20, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-p btn-sm" disabled={!anyChanged} onClick={save}>
          Save limits
        </button>
        {anyChanged && (
          <button type="button" className="btn btn-s btn-sm" onClick={() => setDraft({})}>
            Undo
          </button>
        )}
        <span className="hint" style={{ marginLeft: "auto" }}>
          Saved in this browser only. The server can also have a smaller limit of its own.
        </span>
      </div>
      <Toast text={toast} onDone={hideToast} />
    </section>
  );
}
