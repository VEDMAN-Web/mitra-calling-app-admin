import { adminFetch } from "@/lib/api";
import type { Partner } from "@/lib/types";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";

export function fileUrl(path?: string) {
  if (!path) return undefined;
  return /^(https?:|data:|blob:)/.test(path) ? path : `${BACKEND_URL}${path}`;
}

// What the backend can store for one girl: a profile photo (avatar), one preview video (previewVideo), up to 5 gallery images (assets) and up to 3 profile videos (videos).
export const GALLERY_MAX = 5;
export const GALLERY_MIN = 2;
export const MAX_IMAGE_MB = 10;
export const MAX_VIDEO_MB = 200;

/** Files a profile needs before it is complete: profile photo, preview video, 2 gallery images and 3 profile videos. */
export const FILES_TOTAL = 5;

/** The backend keeps up to 3 recorded profile videos, and a profile needs all 3. */
export const VIDEOS_COUNT = 3;

export function filesReady(p: Partner) {
  const gallery = p.assets?.length ?? 0;
  return [
    Boolean(p.avatarUrl),
    Boolean(p.previewUrl),
    gallery >= 1,
    gallery >= GALLERY_MIN,
    (p.videos?.length ?? 0) >= VIDEOS_COUNT,
  ].filter(Boolean).length;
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

export const VIP_PARTNERS = "/api/admin/partners?isVip=true&limit=100";
export const NORMAL_PARTNERS = "/api/admin/partners?isVip=false&limit=100";
