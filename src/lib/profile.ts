import { adminFetch } from "@/lib/api";
import type { Partner } from "@/lib/types";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";

export function fileUrl(path?: string) {
  if (!path) return undefined;
  return /^(https?:|data:|blob:)/.test(path) ? path : `${BACKEND_URL}${path}`;
}

// What the backend keeps for one girl, and how each part is added. Every upload takes ONE file per request.
//   profile photo   avatar          1 image, replaced when a new one is sent     (needed)
//   gallery images  assets          at least 3, at most 5, 2 MB each             (needed)
//   preview video   preview-video   1 video, replaced when a new one is sent     (needed)
//   profile videos  videos          at least 1 needed for calls, 100 MB each     (needed)
//   reels           reels           any number, 50 MB each                       (optional)
export const GALLERY_MIN = 3;
export const GALLERY_MAX = 5;
export const PROFILE_VIDEOS_MIN = 1;
export const MAX_AVATAR_MB = 10; // the backend states no limit for the profile photo; this keeps uploads sensible
export const MAX_GALLERY_MB = 2;
export const MAX_PREVIEW_MB = 100; // the backend states no limit for the preview video; same as profile videos
export const MAX_VIDEO_MB = 100;
export const MAX_REEL_MB = 50;

/** Files a profile needs before it is complete: avatar, preview video, 3 gallery images, and at least 1 profile video. */
export const FILES_TOTAL = 2 + GALLERY_MIN + PROFILE_VIDEOS_MIN;

export function filesReady(p: Partner) {
  return (
    (p.avatarUrl ? 1 : 0) +
    (p.previewUrl ? 1 : 0) +
    Math.min(p.assets?.length ?? 0, GALLERY_MIN) +
    ((p.videos?.length ?? 0) >= PROFILE_VIDEOS_MIN ? 1 : 0)
  );
}

/** Gets every page of a partner list (the backend sends at most 100 at a time). Returns null if a page fails. */
export async function fetchAll(url: string): Promise<Partner[] | null> {
  const all: Partner[] = [];
  for (let page = 1; page <= 50; page++) {
    const res = await adminFetch(`${url}&page=${page}`).catch(() => null);
    if (!res?.ok) return null;
    const data = await res.json();
    all.push(...data.partners);
    if (data.partners.length === 0 || all.length >= data.total) break;
  }
  return all;
}

export const ALL_PARTNERS = "/api/admin/partners?limit=100";
