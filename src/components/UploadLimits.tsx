"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { DEFAULT_LIMITS, LIMIT_MAX_MB, LIMIT_MIN_MB, limitProblem, saveUploadLimits, useUploadLimits } from "@/lib/uploadLimits";
import type { UploadLimits as Limits } from "@/lib/uploadLimits";

const rows = [
  { key: "avatarMb", title: "Profile photo", note: "Her main photo." },
  { key: "galleryMb", title: "Gallery images", note: "Each photo in her gallery." },
  { key: "previewMb", title: "Preview video", note: "The short clip at the top of her profile." },
  { key: "videoMb", title: "Profile videos", note: "Each recorded video of her." },
  { key: "reelMb", title: "Reels", note: "Each short vertical clip." },
] as const;

/** The biggest photo or video file (in MB) that can be uploaded, from the admin or the partner app. */
export default function UploadLimits() {
  const { limits, loaded, failed } = useUploadLimits();
  const [savingLimits, setSavingLimits] = useState(false);
  // What the admin has typed and not saved yet. A box that was not touched shows the saved number.
  const [draft, setDraft] = useState<Partial<Record<keyof Limits, string>>>({});
  const [savedChatMaxMb, setSavedChatMaxMb] = useState<number | null>(null);
  const [chatMaxMbText, setChatMaxMbText] = useState("3");
  const [savingChatLimit, setSavingChatLimit] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    let active = true;
    adminFetch("/api/admin/call-rates")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const mb = Number(data?.callRates?.chatImageMaxMb ?? 3);
        if (Number.isFinite(mb) && mb > 0) {
          setSavedChatMaxMb(mb);
          setChatMaxMbText(String(mb));
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  const chatMaxMbNum = Number(chatMaxMbText);
  const chatMaxMbValid = chatMaxMbText.trim() !== "" && Number.isFinite(chatMaxMbNum) && chatMaxMbNum > 0 && chatMaxMbNum <= 50;
  const chatMaxMbChanged = savedChatMaxMb !== null && chatMaxMbText.trim() !== String(savedChatMaxMb);

  async function saveChatLimit() {
    if (!chatMaxMbValid) return setToast("Enter a chat image limit between 0.1 and 50 MB.");
    setSavingChatLimit(true);
    const res = await adminFetch("/api/admin/call-rates", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatImageMaxMb: chatMaxMbNum }),
    }).catch(() => null);
    setSavingChatLimit(false);
    if (!res?.ok) {
      const msg = res ? (await res.json().catch(() => null))?.message : null;
      return setToast(msg ?? "Could not save chat image limit.");
    }
    const updated = Number((await res.json()).callRates?.chatImageMaxMb ?? chatMaxMbNum);
    setSavedChatMaxMb(updated);
    setChatMaxMbText(String(updated));
    setToast(`Chat image limit saved (${updated} MB).`);
  }

  const valueOf = (k: keyof Limits) => draft[k] ?? String(limits[k]);
  const changed = (k: keyof Limits) => draft[k] !== undefined && draft[k].trim() !== String(limits[k]);
  const problemOf = (k: keyof Limits) => (changed(k) ? limitProblem(draft[k]!) : null);

  const anyChanged = rows.some((r) => changed(r.key));
  const anyProblem = rows.some((r) => problemOf(r.key));

  async function save() {
    if (anyProblem) return setToast("Fix the numbers marked in red first.");
    const changes: Partial<Limits> = {};
    for (const r of rows) if (changed(r.key)) changes[r.key] = Number(draft[r.key]!.trim());
    setSavingLimits(true);
    const problem = await saveUploadLimits(changes);
    setSavingLimits(false);
    if (problem) return setToast(problem);
    setDraft({});
    setToast("Upload limits saved");
  }

  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2 className="h2">Upload limits</h2>
          <p className="desc">
            A photo or video bigger than these numbers is refused. Allowed: {LIMIT_MIN_MB} to {LIMIT_MAX_MB} MB.
            By default, the limits are {DEFAULT_LIMITS.avatarMb} / {DEFAULT_LIMITS.galleryMb} MB for photos and {DEFAULT_LIMITS.previewMb} / {DEFAULT_LIMITS.videoMb} / {DEFAULT_LIMITS.reelMb} MB for videos.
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
                  disabled={!loaded || savingLimits}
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
        <button type="button" className="btn btn-p btn-sm" disabled={!loaded || !anyChanged || savingLimits} onClick={save}>
          {savingLimits ? "Saving…" : "Save limits"}
        </button>
        {anyChanged && (
          <button type="button" className="btn btn-s btn-sm" onClick={() => setDraft({})}>
            Undo
          </button>
        )}
        <span className="hint" style={{ marginLeft: "auto", ...(failed && !loaded && { color: "var(--er)", fontWeight: 600 }) }}>
          {failed && !loaded ? "Could not load the limits from the server. Reload the page to try again." : "Saved on the server. Applies to the admin and the partner app."}
        </span>
      </div>

      <div style={{ borderTop: "1px solid var(--bd)", marginTop: 20, paddingTop: 20 }}>
        <div className="setrow">
          <div>
            <span className="h3">Chat images (User &amp; Partner apps)</span>
            <p className="desc">
              Maximum image size allowed when a user or partner sends a photo in chat (default 3 MB, 0.1 to 50 MB).
              Saved on the server and enforced immediately.
            </p>
          </div>
          <div className="field">
            <span className="ig big" style={chatMaxMbText.trim() !== "" && !chatMaxMbValid ? { borderColor: "var(--er)" } : undefined}>
              <input
                id="upload-limit-chatImageMaxMb"
                value={chatMaxMbText}
                inputMode="decimal"
                aria-label="Chat image max size in MB"
                onChange={(e) => setChatMaxMbText(e.target.value)}
              />
              <span className="unit">MB</span>
            </span>
            <span className="hint" style={chatMaxMbText.trim() !== "" && !chatMaxMbValid ? { color: "var(--er)", fontWeight: 600 } : undefined}>
              {chatMaxMbText.trim() !== "" && !chatMaxMbValid
                ? "Enter a number between 0.1 and 50 MB."
                : "Applies to both User & Partner chat uploads"}
            </span>
            <span className="row" style={{ gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-p btn-sm"
                disabled={!chatMaxMbChanged || !chatMaxMbValid || savingChatLimit}
                onClick={saveChatLimit}
              >
                {savingChatLimit ? "Saving…" : "Save chat limit"}
              </button>
              {chatMaxMbChanged && (
                <button
                  type="button"
                  className="btn btn-s btn-sm"
                  disabled={savingChatLimit}
                  onClick={() => setChatMaxMbText(String(savedChatMaxMb))}
                >
                  Undo
                </button>
              )}
            </span>
          </div>
        </div>
      </div>
      <Toast text={toast} onDone={hideToast} />
    </section>
  );
}
