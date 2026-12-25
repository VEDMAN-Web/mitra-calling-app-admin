"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";

interface CallEmojiItem {
  id: string;
  emoji: string;
  label: string;
  isActive: boolean;
  sortOrder: number;
}

export default function CallEmojis() {
  const [items, setItems] = useState<CallEmojiItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [emojiText, setEmojiText] = useState("");
  const [labelText, setLabelText] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  /** Reads the list from the server. Returns it, or null when it could not be read. */
  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch("/api/admin/call-emojis", { cache: "no-store" }).catch(() => null);
    const data = res?.ok ? ((await res.json().catch(() => null)) as { emojis?: CallEmojiItem[] } | null) : null;
    if (!data?.emojis) {
      setLoadError(true);
      return null;
    }
    setItems(data.emojis);
    return data.emojis;
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  async function addEmoji() {
    const emoji = emojiText.trim();
    const label = labelText.trim();
    if (!emoji || !label) return setToast("Enter both emoji and label.");
    setAdding(true);
    const nextOrder = items && items.length > 0 ? Math.max(...items.map((x) => x.sortOrder)) + 1 : 1;
    const res = await adminFetch("/api/admin/call-emojis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji, label, isActive: true, sortOrder: nextOrder }),
    }).catch(() => null);
    setAdding(false);
    if (!res?.ok) {
      const msg = res ? (await res.json().catch(() => null))?.message : null;
      return setToast(msg ?? "Could not add emoji.");
    }
    const created = (await res.json()).emoji as CallEmojiItem;
    setItems((prev) => (prev ? [...prev, created] : [created]));
    setEmojiText("");
    setLabelText("");
    setToast("Emoji added.");
  }

  async function toggleActive(item: CallEmojiItem) {
    setBusyId(item.id);
    const res = await adminFetch(`/api/admin/call-emojis/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !item.isActive }),
    }).catch(() => null);
    setBusyId(null);
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => null) : null;
      return setToast(data?.message ? `${res?.status}: ${data.message}` : `Failed (${res?.status ?? "network"})`);
    }
    // Read the list again, so the screen shows what the server really has, not just what we sent.
    const wantActive = !item.isActive;
    const fresh = await load();
    const now = fresh?.find((x) => x.id === item.id);
    if (fresh && now?.isActive !== wantActive) return setToast("The server did not save the change. Try again.");
    setToast(wantActive ? "Emoji enabled." : "Emoji hidden.");
  }

  async function removeItem(item: CallEmojiItem) {
    setBusyId(item.id);
    const res = await adminFetch(`/api/admin/call-emojis/${item.id}`, { method: "DELETE" }).catch(() => null);
    setBusyId(null);
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => null) : null;
      if (res?.status === 404 && data?.message === "Call emoji not found") {
        void load();
        return setToast("Call emoji was already deleted from DB.");
      }
      return setToast(data?.message ? `${res?.status}: ${data.message}` : `Delete failed (${res?.status ?? "network"})`);
    }
    // Read the list again. If the emoji is still there, the server said OK but did not delete it.
    const fresh = await load();
    if (fresh?.some((x) => x.id === item.id)) return setToast("The server did not delete this emoji. Try again.");
    setToast("Emoji deleted.");
  }

  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2 className="h2">Video call emojis (Free)</h2>
          <p className="desc">Free reactions during video calls (0 diamonds). Active emojis show in both apps.</p>
        </div>
      </div>

      <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 14 }}>
        <div className="field" style={{ width: 90 }}>
          <label className="lbl" htmlFor="new-call-emoji">
            Emoji
          </label>
          <span className="ig">
            <input
              id="new-call-emoji"
              placeholder="🥳"
              value={emojiText}
              onChange={(e) => setEmojiText(e.target.value)}
            />
          </span>
        </div>
        <div className="field" style={{ flex: "1 1 180px", maxWidth: 260 }}>
          <label className="lbl" htmlFor="new-call-emoji-label">
            Label
          </label>
          <span className="ig">
            <input
              id="new-call-emoji-label"
              placeholder="Party"
              value={labelText}
              onChange={(e) => setLabelText(e.target.value)}
            />
          </span>
        </div>
        <button
          type="button"
          className="btn btn-p btn-sm"
          disabled={adding || !emojiText.trim() || !labelText.trim()}
          onClick={addEmoji}
        >
          {adding ? "Adding…" : "Add emoji"}
        </button>
      </div>

      {!items && !loadError ? (
        <Sk h={72} r={12} />
      ) : loadError ? (
        <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
          Could not load call emojis.
          <button type="button" className="btn btn-s btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      ) : items && items.length === 0 ? (
        <p className="mut" style={{ margin: 0 }}>
          No emojis configured yet. Add one above.
        </p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: 8,
          }}
        >
          {items?.map((item) => (
            <div
              key={item.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 10px",
                border: "1px solid var(--bd)",
                borderRadius: 10,
                background: item.isActive ? "var(--sf)" : "var(--bg)",
                opacity: item.isActive ? 1 : 0.65,
              }}
            >
              <span style={{ fontSize: 18, lineHeight: 1 }}>{item.emoji}</span>
              <span className="grow" style={{ fontSize: 13, fontWeight: 600, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {item.label}
              </span>
              <button
                type="button"
                className="btn btn-s btn-sm"
                style={{ padding: "3px 8px", fontSize: 12 }}
                disabled={busyId === item.id}
                onClick={() => toggleActive(item)}
              >
                {item.isActive ? "Hide" : "Show"}
              </button>
              <button
                type="button"
                className="btn btn-s btn-sm"
                style={{ padding: "3px 8px", fontSize: 12 }}
                aria-label={`Delete ${item.label}`}
                disabled={busyId === item.id}
                onClick={() => removeItem(item)}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <Toast text={toast} onDone={hideToast} />
    </section>
  );
}
