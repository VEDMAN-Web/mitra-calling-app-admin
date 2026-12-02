import { adminFetch } from "@/lib/api";
import type { Partner } from "@/lib/types";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";

export function fileUrl(path?: string) {
  if (!path) return undefined;
  return /^(https?:|data:|blob:)/.test(path) ? path : `${BACKEND_URL}${path}`;
}

// What the backend can store for one girl: a card photo (avatar), one cover video and up to 5 gallery photos.
export const GALLERY_MAX = 5;
export const GALLERY_MIN = 2;
export const MAX_IMAGE_MB = 10;
export const MAX_VIDEO_MB = 200;

/** Files a profile needs before it is complete: card photo, cover video and 2 gallery photos. */
export const FILES_TOTAL = 4;

export function filesReady(p: Partner) {
  const gallery = p.assets?.length ?? 0;
  return [Boolean(p.avatarUrl), Boolean(p.previewUrl), gallery >= 1, gallery >= GALLERY_MIN].filter(Boolean).length;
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
