"use client";

import { useState } from "react";
import Dialog from "@/components/Dialog";

/** Asks for her name before deleting, so a girl is never deleted by a slip of the finger. */
export default function DeleteGirlDialog({
  name,
  onClose,
  onConfirm,
}: {
  name: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const match = typed.trim().toLowerCase() === name.trim().toLowerCase();

  return (
    <Dialog title={`Delete ${name}?`} onClose={() => !busy && onClose()}>
      <p className="desc">
        Her whole account, images, videos and reels will be deleted for good. She cannot log in again. This cannot be undone.
      </p>
      <div className="modal-b">
        <label className="field">
          <span className="lbl">Type her name to confirm</span>
          <input className="input" value={typed} placeholder={name} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
        </label>
      </div>
      <div className="modal-f">
        <button type="button" className="btn btn-s" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className={`btn ${match ? "btn-dp" : "off"}`}
          disabled={!match || busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
          }}
        >
          {busy ? "Deleting…" : "Yes, delete her"}
        </button>
      </div>
    </Dialog>
  );
}
