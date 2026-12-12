// SAMPLE DATA. Used only where the backend has no API or no data yet, so the design can be seen.
// Nothing here is real. Set SHOW_SAMPLE to false to hide all of it at once.
import type { Partner } from "@/lib/types";

export const SHOW_SAMPLE = true;

export const dashboardSample = {
  money: { value: "₹18,420", note: "214 payments · ₹2,000 more than yesterday" },
  usingNow: { value: "1,284", note: "342 new people joined today" },
  calls: { value: "236", note: "Real calls with girls" },
};

const spent = ["₹697", "₹99", "₹1,295", "₹49", "₹0", "₹99", "₹2,190", "₹0"];

/** Always the same made-up amount for the same user. */
export function sampleSpent(id: string) {
  if (!SHOW_SAMPLE) return "—";
  const sum = [...id].reduce((total, c) => total + c.charCodeAt(0), 0);
  return spent[sum % spent.length];
}

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const picture = (label: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><rect width="600" height="450" fill="#C7D2FE"/><text x="300" y="235" font-size="40" text-anchor="middle" font-family="Arial" fill="#3730A3">${label}</text></svg>`,
  )}`;

export function sampleApplicants(): Partner[] {
  return ["Sample Anjali", "Sample Divya"].map((name, i) => ({
    _id: `sample-${i + 1}`,
    name,
    phone: `+91981234530${i}`,
    age: 23 + i,
    languages: ["Hindi", "Gujarati"],
    verificationStatus: "in_review",
    idDocument: { type: "aadhaar", imageUrl: picture("SAMPLE ID CARD") },
    selfieImageUrl: picture("SAMPLE SELFIE"),
    createdAt: ago(60 * (i + 2)),
  }));
}

export function sampleProfiles(): Partner[] {
  // The number is how many of the 5 needed files she has: profile photo, preview video, then 3 gallery images.
  const rows: [string, number, string[], number][] = [
    ["Riya", 24, ["Hindi"], 5],
    ["Ananya", 23, ["Hindi", "English"], 5],
    ["Meera", 22, ["Gujarati"], 5],
    ["Kavya", 25, ["Marathi"], 4],
    ["Pooja", 24, ["Hindi"], 5],
    ["Tanya", 22, ["Punjabi"], 2],
  ];
  return rows.map(([name, age, languages, files], i) => ({
    _id: `sample-${i + 1}`,
    name,
    age,
    languages,
    verificationStatus: "approved",
    avatarUrl: files > 0 ? picture("PROFILE") : undefined,
    previewUrl: files > 1 ? "https://example.com/sample-preview.mp4" : undefined,
    assets: [1, 2, 3].map((n) => picture(`PHOTO ${n}`)).slice(0, Math.max(0, files - 2)),
    createdAt: ago(60 * 24 * i),
  }));
}

export const settingsSample = {
  dailyPay: "500",
  giftBonus: "0.05",
  gifts: [
    { name: "Rose", diamonds: "10" },
    { name: "Chocolate", diamonds: "30" },
    { name: "Teddy", diamonds: "80" },
    { name: "Ring", diamonds: "200" },
    { name: "Car", diamonds: "500" },
    { name: "Crown", diamonds: "1000" },
  ],
  connections: [
    { name: "Payments", what: "Users pay for diamond packs", status: "Working", tone: "ok" },
    { name: "Phone notifications (OneSignal)", what: "Tells girls about calls and messages when the app is closed", status: "Not set up", tone: "wa" },
    { name: "Google login for girls", what: "Girls sign up in the Partner app with Google", status: "Not set up", tone: "wa" },
  ],
};
