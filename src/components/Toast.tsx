"use client";

import { useEffect } from "react";

/** Short message at the bottom of the screen that goes away by itself. */
export default function Toast({ text, onDone }: { text: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!text) return;
    const timer = setTimeout(onDone, 4000);
    return () => clearTimeout(timer);
  }, [text, onDone]);

  return (
    <div role="status">
      {text && <div className="toast">{text}</div>}
    </div>
  );
}
