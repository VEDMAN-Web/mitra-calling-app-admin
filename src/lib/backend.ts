import { cookies } from "next/headers";

export const ADMIN_KEY_COOKIE = "mitra_admin_key";

export function backendUrl() {
  const url = process.env.NEXT_PUBLIC_BACKEND_URL;
  if (!url) throw new Error("NEXT_PUBLIC_BACKEND_URL is not set");
  return url;
}

async function proxyToBackend(path: string, init?: RequestInit) {
  const adminKey = (await cookies()).get(ADMIN_KEY_COOKIE)?.value;
  if (!adminKey) {
    return new Response(JSON.stringify({ message: "Not signed in" }), { status: 401 });
  }

  const res = await fetch(`${backendUrl()}${path}`, {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: `Bearer ${adminKey}`,
    },
    cache: "no-store",
  });

  return new Response(res.body, { status: res.status, headers: { "Content-Type": "application/json" } });
}

export async function callBackend(path: string, init?: RequestInit) {
  return proxyToBackend(path, { ...init, headers: { ...init?.headers, "Content-Type": "application/json" } });
}

// For multipart/form-data requests (file uploads): the body is a FormData
// instance, so Content-Type (with its boundary) must be left for fetch to set.
export async function callBackendForm(path: string, init?: RequestInit) {
  return proxyToBackend(path, init);
}

/** Sends one uploaded file on to the backend. The backend's upload endpoints take one file per request. */
export async function forwardUpload(req: Request, path: string) {
  const formData = await req.formData();
  return callBackendForm(path, { method: "POST", body: formData });
}

/** For paths like /assets/{index}: only a plain number is allowed, so nothing else can be slipped into the backend URL. */
export function isIndex(value: string) {
  return /^\d+$/.test(value);
}

export const badIndex = () =>
  new Response(JSON.stringify({ message: "Invalid index" }), { status: 400, headers: { "Content-Type": "application/json" } });
