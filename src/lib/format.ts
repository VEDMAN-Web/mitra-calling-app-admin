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
