"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { adminFetch } from "@/lib/api";
import { MAX_AVATAR_MB, MAX_GALLERY_MB, MAX_PREVIEW_MB, MAX_REEL_MB, MAX_VIDEO_MB } from "@/lib/profile";

/** The biggest file the admin lets through, in MB. Set on the Settings page, saved on the server, checked in the profile editor. */
export type UploadLimits = { avatarMb: number; galleryMb: number; previewMb: number; videoMb: number; reelMb: number };

export const DEFAULT_LIMITS: UploadLimits = { avatarMb: MAX_AVATAR_MB, galleryMb: MAX_GALLERY_MB, previewMb: MAX_PREVIEW_MB, videoMb: MAX_VIDEO_MB, reelMb: MAX_REEL_MB };
export const LIMIT_MIN_MB = 1;
export const LIMIT_MAX_MB = 500;

// The name the backend uses for each limit.
const SERVER_KEYS: Record<keyof UploadLimits, string> = {
  avatarMb: "profilePhotoMaxMb",
  galleryMb: "galleryImageMaxMb",
  previewMb: "previewVideoMaxMb",
  videoMb: "profileVideoMaxMb",
  reelMb: "reelMaxMb",
};
const KEYS = Object.keys(SERVER_KEYS) as (keyof UploadLimits)[];
const URL = "/api/admin/upload-limits";

// The last answer from the server, shared by every component that shows the limits.
let cache: UploadLimits | null = null;
const listeners = new Set<() => void>();

/** Returns why a typed limit cannot be used, or null if it is fine. */
export function limitProblem(text: string): string | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return "Write a whole number of MB.";
  const n = Number(t);
  if (n < LIMIT_MIN_MB || n > LIMIT_MAX_MB) return `Write a number from ${LIMIT_MIN_MB} to ${LIMIT_MAX_MB}.`;
  return null;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** Takes the limits out of a server answer and tells everyone. Returns false if the answer is not usable. */
async function accept(res: Response | null): Promise<boolean> {
  if (!res?.ok) return false;
  const saved = (await res.json().catch(() => null))?.uploadLimits;
  if (!saved) return false;
  const next = { ...DEFAULT_LIMITS };
  for (const key of KEYS) {
    const v = saved[SERVER_KEYS[key]];
    if (typeof v === "number") next[key] = v;
  }
  cache = next;
  listeners.forEach((l) => l());
  return true;
}

/** Saves only the given limits. Returns null when saved, or why it could not be saved. */
export async function saveUploadLimits(changes: Partial<UploadLimits>): Promise<string | null> {
  const body: Record<string, number> = {};
  for (const key of KEYS) if (changes[key] !== undefined) body[SERVER_KEYS[key]] = changes[key];
  const res = await adminFetch(URL, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (res && !res.ok) return (await res.json().catch(() => null))?.message ?? "Could not save the upload limits.";
  return (await accept(res)) ? null : "Could not save the upload limits.";
}

/** The limits to use now. Until the server has answered (or if it cannot), these are the defaults and loaded is false. */
export function useUploadLimits(): { limits: UploadLimits; loaded: boolean; failed: boolean } {
  const saved = useSyncExternalStore(subscribe, () => cache, () => null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    adminFetch(URL)
      .catch(() => null)
      .then(accept)
      .then((ok) => {
        if (active) setFailed(!ok);
      });
    return () => {
      active = false;
    };
  }, []);

  return { limits: saved ?? DEFAULT_LIMITS, loaded: saved !== null, failed };
}
