import type { Partner } from "@/lib/types";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";

export function fileUrl(path?: string) {
  if (!path) return undefined;
  return /^(https?:|data:|blob:)/.test(path) ? path : `${BACKEND_URL}${path}`;
}

/** The 4 photo files of a profile, in the order the design shows them. */
export const slots = [
  { title: "Card photo", where: "The small photo in the list of girls on the Home tab.", rule: "Photo · portrait", accept: "image/*", zone: [0, 1, 0], get: (p?: Partner) => p?.avatarUrl },
  { title: "Profile cover", where: "The big picture at the top when a user opens her profile.", rule: "Photo or video", accept: "image/*,video/*", zone: [1, 0, 0], get: (p?: Partner) => p?.previewUrl },
  { title: "Extra item 1", where: "First item in the gallery under her cover.", rule: "Photo or video", accept: "image/*,video/*", zone: [0, 0, 1], get: (p?: Partner) => p?.assets?.[0] },
  { title: "Extra item 2", where: "Second item in the gallery under her cover.", rule: "Photo or video", accept: "image/*,video/*", zone: [0, 0, 1], get: (p?: Partner) => p?.assets?.[1] },
];

export const filesReady = (p: Partner) => slots.filter((slot) => slot.get(p)).length;

export const VIP_PARTNERS = "/api/admin/partners?isVip=true&verificationStatus=approved&limit=100";
