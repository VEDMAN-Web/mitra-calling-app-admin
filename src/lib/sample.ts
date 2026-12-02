// SAMPLE DATA. Used only where the backend has no API or no data yet, so the design can be seen.
// Nothing here is real. Set SHOW_SAMPLE to false to hide all of it at once.
import type { Partner } from "@/lib/types";

export const SHOW_SAMPLE = true;

export const dashboardSample = {
  money: { value: "₹18,420", note: "214 payments · ₹2,000 more than yesterday" },
  usingNow: { value: "1,284", note: "342 new people joined today" },
  calls: { value: "236", note: "Real calls with VIP girls" },
  unfinishedProfiles: 4,
};

const spent = ["₹697", "₹99", "₹1,295", "₹49", "₹0", "₹99", "₹2,190", "₹0"];

/** Always the same made-up amount for the same user. */
export function sampleSpent(id: string) {
  if (!SHOW_SAMPLE) return "—";
  const sum = [...id].reduce((total, c) => total + c.charCodeAt(0), 0);
  return spent[sum % spent.length];
}

export type Report = {
  id: string;
  status: "open" | "resolved";
  reason: "abusive" | "sexual_harassment" | "spam" | "fake_profile" | "other";
  note: string | null;
  partner: { id: string; name: string | null } | null;
  user: { id: string; name: string | null } | null;
  createdAt: string;
  resolvedAt: string | null;
  // Only the sample rows have these; the API does not send them yet.
  history?: string;
  outcome?: string;
};

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

function report(
  id: string,
  reason: Report["reason"],
  minutes: number,
  user: string,
  partner: string,
  note: string,
  history: string,
  outcome?: string,
): Report {
  return {
    id: `sample-${id}`,
    status: outcome ? "resolved" : "open",
    reason,
    note,
    partner: { id: "", name: partner },
    user: { id: "", name: user },
    createdAt: ago(minutes),
    resolvedAt: outcome ? ago(minutes) : null,
    history,
    outcome,
  };
}

/** A function, so the times are worked out in the browser and not at build time. */
export function sampleReports(): Report[] {
  return [
    report("1", "sexual_harassment", 25, "Vikas M.", "Riya (PRT10377)", "He kept asking for things I refused during the call, even after I said no three times.", "This is his 2nd complaint. One girl has already blocked him."),
    report("2", "abusive", 120, "Guest #84410", "Ananya (PRT48219)", "He used bad language in chat after I declined his call.", "First complaint about this user."),
    report("3", "spam", 360, "Karan T.", "Meera (PRT55102)", "He is sending the same link again and again in chat.", "First complaint about this user."),
    report("4", "abusive", 1500, "Rohan D.", "Kavya (PRT20981)", "He shouted at me during the call.", "First complaint about this user.", "Closed by Priya M. · warning sent"),
    report("5", "fake_profile", 2900, "Guest #80112", "Pooja (PRT31766)", "He pretended to be from the company.", "First complaint about this user.", "Closed by Vedant P. · user blocked"),
  ];
}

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

export function sampleVipProfiles(): Partner[] {
  const rows: [string, number, string[], number][] = [
    ["Riya", 24, ["Hindi"], 4],
    ["Ananya", 23, ["Hindi", "English"], 4],
    ["Meera", 22, ["Gujarati"], 4],
    ["Kavya", 25, ["Marathi"], 3],
    ["Pooja", 24, ["Hindi"], 4],
    ["Tanya", 22, ["Punjabi"], 2],
  ];
  return rows.map(([name, age, languages, files], i) => ({
    _id: `sample-${i + 1}`,
    name,
    age,
    languages,
    verificationStatus: "approved",
    avatarUrl: files > 0 ? picture("CARD") : undefined,
    previewUrl: files > 1 ? picture("COVER") : undefined,
    assets: [picture("ITEM 1"), picture("ITEM 2")].slice(0, Math.max(0, files - 2)),
    createdAt: ago(60 * 24 * i),
  }));
}

export const settingsSample = {
  realCallPrice: "20",
  dailyPay: "500",
  giftBonus: "0.05",
  packs: [
    { price: "49", diamonds: "60", shown: true },
    { price: "99", diamonds: "120", shown: true },
    { price: "199", diamonds: "300", shown: true },
    { price: "499", diamonds: "1000", shown: true },
  ],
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
