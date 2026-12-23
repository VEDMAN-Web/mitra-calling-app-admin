"use client";

import { useMemo, useSyncExternalStore } from "react";
import { MAX_AVATAR_MB, MAX_GALLERY_MB, MAX_PREVIEW_MB, MAX_REEL_MB, MAX_VIDEO_MB } from "@/lib/profile";

/** The biggest file the admin lets through, in MB. Set on the Settings page, checked in the profile editor. */
export type UploadLimits = { avatarMb: number; galleryMb: number; previewMb: number; videoMb: number; reelMb: number };

export const DEFAULT_LIMITS: UploadLimits = { avatarMb: MAX_AVATAR_MB, galleryMb: MAX_GALLERY_MB, previewMb: MAX_PREVIEW_MB, videoMb: MAX_VIDEO_MB, reelMb: MAX_REEL_MB };
export const LIMIT_MIN_MB = 1;
export const LIMIT_MAX_MB = 500;

// There is no backend setting for this, so the numbers are kept in this browser only.
const KEY = "mitra_upload_limits";
const CHANGED = "mitra-upload-limits-changed";

/** Returns why a typed limit cannot be used, or null if it is fine. */
export function limitProblem(text: string): string | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return "Write a whole number of MB.";
  const n = Number(t);
  if (n < LIMIT_MIN_MB || n > LIMIT_MAX_MB) return `Write a number from ${LIMIT_MIN_MB} to ${LIMIT_MAX_MB}.`;
  return null;
}

function parse(raw: string): UploadLimits {
  let saved: Partial<Record<keyof UploadLimits, unknown>> = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {
    // A broken value is ignored: the defaults are used.
  }
  const pick = (key: keyof UploadLimits) => {
    const v = saved[key];
    return typeof v === "number" && Number.isInteger(v) && v >= LIMIT_MIN_MB && v <= LIMIT_MAX_MB ? v : DEFAULT_LIMITS[key];
  };
  return { avatarMb: pick("avatarMb"), galleryMb: pick("galleryMb"), previewMb: pick("previewMb"), videoMb: pick("videoMb"), reelMb: pick("reelMb") };
}

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** Returns false if the browser would not keep the numbers (for example storage is blocked). */
export function saveUploadLimits(limits: UploadLimits): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(limits));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}

/** The limits to use now. On the server, and before the browser has answered, these are the defaults. */
export function useUploadLimits(): UploadLimits {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  return useMemo(() => parse(raw), [raw]);
}
