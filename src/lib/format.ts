export function maskPhone(phone: string) {
  return phone.length < 8 ? phone : `${phone.slice(0, -8)}•••• ${phone.slice(-4)}`;
}

/** "Today", "Yesterday", "2 days ago" or "28 Nov", counted in India time. */
export function joinedOn(createdAt?: string) {
  if (!createdAt) return "—";
  const zone = { timeZone: "Asia/Kolkata" };
  const date = new Date(createdAt);
  const day = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", zone));
  const days = Math.round((day(new Date()) - day(date)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days === 2) return "2 days ago";
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en-GB", { ...zone, day: "numeric", month: "short", ...(!sameYear && { year: "numeric" }) });
}

const IST = { timeZone: "Asia/Kolkata" };

/** "3:45 pm", in India time. */
export function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { ...IST, hour: "numeric", minute: "2-digit", hour12: true });
}

/** "Today", "Yesterday" or "28 Nov 2026". Used for the day lines inside a chat. */
export function dayLabel(iso: string) {
  const day = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", IST));
  const date = new Date(iso);
  const days = Math.round((day(new Date()) - day(date)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString("en-GB", { ...IST, day: "numeric", month: "short", year: "numeric" });
}

/** For the chat list: the time if it was today, otherwise "Yesterday" or the date. */
export function listStamp(iso: string) {
  const label = dayLabel(iso);
  if (label === "Today") return clockTime(iso);
  return label.replace(/ \d{4}$/, (y) => (Number(y) === new Date().getFullYear() ? "" : y));
}

/** "10 Dec, 11:59 am", in India time. */
export function dateTime(iso: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-GB", { ...IST, day: "numeric", month: "short" });
  return `${date}, ${clockTime(iso)}`;
}

/** 61 -> "1:01", 3725 -> "1:02:05". */
export function duration(seconds: number | null | undefined) {
  if (seconds === null || seconds === undefined) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

/** 426500000 -> "426.5 MB", 1500000000 -> "1.50 GB". */
export function fileSize(bytes: number) {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`;
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

/** Paise to rupees for the screen: 1842000 -> "₹18,420". */
export function rupeesFromPaise(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
