// Browser-side fetch for our /api routes. When the admin token has expired,
// it clears the cookie and sends the admin back to the login page.
export async function adminFetch(input: string, init?: RequestInit) {
  const res = await fetch(input, init);
  if (res.status === 401) {
    await fetch("/api/logout", { method: "POST" });
    window.location.assign("/login");
  }
  return res;
}
