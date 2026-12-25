"use client";

import { useEffect } from "react";
import Icon from "@/components/icons";

/** Popup from the design. On phones it comes up from the bottom. */
export default function Dialog({
  title,
  onClose,
  wide,
  children,
}: {
  title: string;
  onClose: () => void;
  /** A wider popup, for tables. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className={wide ? "modal wide" : "modal"} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="icon-btn modal-x" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
