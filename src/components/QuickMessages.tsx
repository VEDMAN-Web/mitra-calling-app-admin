"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";

interface QuickMessageItem {
  id: string;
  text: string;
  isActive: boolean;
  sortOrder: number;
}

export default function QuickMessages() {
  const [items, setItems] = useState<QuickMessageItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [newText, setNewText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch("/api/admin/quick-messages", { cache: "no-store" }).catch(() => null);
    const data = res?.ok ? ((await res.json().catch(() => null)) as { messages?: QuickMessageItem[] } | null) : null;
    if (!data?.messages) {
      setLoadError(true);
      return null;
    }
    setItems(data.messages);
    return data.messages;
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  async function addMessage() {
    const text = newText.trim();
    if (!text) return setToast("Enter a message.");
    setAdding(true);
    const nextOrder = items && items.length > 0 ? Math.max(...items.map((x) => x.sortOrder)) + 1 : 1;
    const res = await adminFetch("/api/admin/quick-messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, isActive: true, sortOrder: nextOrder }),
    }).catch(() => null);
    setAdding(false);
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => null) : null;
      return setToast(data?.message ? `${res?.status}: ${data.message}` : `Failed (${res?.status ?? "network"})`);
    }
    const created = (await res.json()).message as QuickMessageItem;
    setItems((prev) => (prev ? [...prev, created] : [created]));
    setNewText("");
    setToast("Message added.");
  }

  async function saveEdit(item: QuickMessageItem) {
    const text = editText.trim();
    if (!text) return setToast("Message cannot be empty.");
    setBusyId(item.id);
    const res = await adminFetch(`/api/admin/quick-messages/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    }).catch(() => null);
    setBusyId(null);
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => null) : null;
      return setToast(data?.message ? `${res?.status}: ${data.message}` : `Failed (${res?.status ?? "network"})`);
    }
    setEditingId(null);
    await load();
    setToast("Message updated.");
  }

  async function toggleActive(item: QuickMessageItem) {
    setBusyId(item.id);
    const res = await adminFetch(`/api/admin/quick-messages/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !item.isActive }),
    }).catch(() => null);
    setBusyId(null);
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => null) : null;
      return setToast(data?.message ? `${res?.status}: ${data.message}` : `Failed (${res?.status ?? "network"})`);
    }
    const wantActive = !item.isActive;
    const fresh = await load();
    const now = fresh?.find((x) => x.id === item.id);
    if (fresh && now?.isActive !== wantActive) return setToast("The server did not save the change. Try again.");
    setToast(wantActive ? "Message enabled." : "Message hidden.");
  }

  async function removeItem(item: QuickMessageItem) {
    setBusyId(item.id);
    const res = await adminFetch(`/api/admin/quick-messages/${item.id}`, { method: "DELETE" }).catch(() => null);
    setBusyId(null);
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => null) : null;
      if (res?.status === 404 && data?.message === "Quick message not found") {
        void load();
        return setToast("Message was already deleted.");
      }
      return setToast(data?.message ? `${res?.status}: ${data.message}` : `Delete failed (${res?.status ?? "network"})`);
    }
    const fresh = await load();
    if (fresh?.some((x) => x.id === item.id)) return setToast("The server did not delete this message. Try again.");
    setToast("Message deleted.");
  }

  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2 className="h2">User app messages</h2>
          <p className="desc">
            Add preset messages here. Active messages are returned to the User app via{" "}
            <code>GET /api/quick-messages</code>.
          </p>
        </div>
      </div>

      <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 14 }}>
        <div className="field" style={{ flex: "1 1 260px", maxWidth: 460 }}>
          <label className="lbl" htmlFor="new-quick-message">
            Message
          </label>
          <span className="ig">
            <input
              id="new-quick-message"
              placeholder="Hi! How is your day going?"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void addMessage();
                }
              }}
            />
          </span>
        </div>
        <button
          type="button"
          className="btn btn-p btn-sm"
          disabled={adding || !newText.trim()}
          onClick={addMessage}
        >
          {adding ? "Adding…" : "Add message"}
        </button>
      </div>

      {!items && !loadError ? (
        <Sk h={72} r={12} />
      ) : loadError ? (
        <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
          Could not load messages.
          <button type="button" className="btn btn-s btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      ) : items && items.length === 0 ? (
        <p className="mut" style={{ margin: 0 }}>
          No messages added yet. Add one above.
        </p>
      ) : (
        // A long list scrolls inside its own box, so the rest of the Settings page stays in reach.
        <div
          className="list"
          role="region"
          aria-label="Messages list"
          tabIndex={0}
          // Thin bar, and space on the right so the buttons never touch it.
          style={{
            maxHeight: 420,
            overflowY: "auto",
            overscrollBehavior: "contain",
            paddingRight: 14,
            scrollbarWidth: "thin",
            scrollbarColor: "var(--bd2) transparent",
          }}
        >
          {items?.map((item) => (
            <div key={item.id} className="li" style={{ opacity: item.isActive ? 1 : 0.65 }}>
              {editingId === item.id ? (
                <div className="row grow" style={{ gap: 8 }}>
                  <span className="ig grow">
                    <input
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void saveEdit(item);
                        } else if (e.key === "Escape") {
                          setEditingId(null);
                        }
                      }}
                    />
                  </span>
                  <button
                    type="button"
                    className="btn btn-p btn-sm"
                    disabled={busyId === item.id || !editText.trim()}
                    onClick={() => saveEdit(item)}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn btn-s btn-sm"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <span className="grow" style={{ fontSize: 14, fontWeight: 500 }}>
                    {item.text}
                  </span>
                  <button
                    type="button"
                    className="btn btn-s btn-sm"
                    disabled={busyId === item.id}
                    onClick={() => {
                      setEditingId(item.id);
                      setEditText(item.text);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-s btn-sm"
                    disabled={busyId === item.id}
                    onClick={() => toggleActive(item)}
                  >
                    {item.isActive ? "Hide" : "Show"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-s btn-sm"
                    aria-label={`Delete ${item.text}`}
                    disabled={busyId === item.id}
                    onClick={() => removeItem(item)}
                  >
                    ✕
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <Toast text={toast} onDone={hideToast} />
    </section>
  );
}
