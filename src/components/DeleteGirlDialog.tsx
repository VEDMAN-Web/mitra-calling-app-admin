"use client";

import { useState } from "react";
import Dialog from "@/components/Dialog";

/** Asks once before deleting a girl, so she is never deleted by a slip of the finger. */
export default function DeleteGirlDialog({
  name,
  onClose,
  onConfirm,
}: {
  name: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <Dialog title={`Delete ${name}?`} onClose={() => !busy && onClose()}>
      <p className="desc">
        Her whole account, images, videos and reels will be deleted for good. She cannot log in again. This cannot be undone.
      </p>
      <div className="modal-f">
        <button type="button" className="btn btn-s" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-dp"
          disabled={busy}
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
