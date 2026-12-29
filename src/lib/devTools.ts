"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "mitra_admin_show_media_manager";
const CHANGE_EVENT = "mitra:dev-tools-change";

function readFlag(): boolean {
  if (typeof window === "undefined") return true;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw === null ? true : raw === "true";
}

function subscribe(onChange: () => void) {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function setShowMediaManager(show: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, show ? "true" : "false");
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useShowMediaManager(): boolean {
  // Server snapshot matches default (true) to avoid hydration mismatch.
  return useSyncExternalStore(subscribe, readFlag, () => true);
}
