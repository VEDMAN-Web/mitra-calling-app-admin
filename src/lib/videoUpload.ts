import { adminFetch } from "@/lib/api";
import type { Partner } from "@/lib/types";

export type StagedVideoKind = "video" | "preview" | "reel";

export interface StagedVideoSummary {
  token: string;
  kind: StagedVideoKind;
  originalName: string;
  originalBytes: number;
  finalBytes: number;
  originalMb: number;
  finalMb: number;
  savedPercent: number;
  wasCompressed: boolean;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  isPortrait: boolean | null;
  previewUrl: string;
  expiresInMinutes: number;
  maxMb?: number;
  exceedsLimit?: boolean;
}

const CHUNK_SIZE = 1024 * 1024;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function isAlreadyCompressedVideoName(name: string): boolean {
  return /-hq2?\.mp4$/i.test(name);
}

/**
 * Uploads a raw video in 1 MB chunks to the backend staging pipeline, waits for ffmpeg compression,
 * and returns the compressed staged summary ready to commit to R2.
 */
export async function prepareStagedVideo(
  file: File,
  kind: StagedVideoKind,
  options: {
    compress?: boolean;
    onProgress?: (label: string, pct?: number) => void;
    isCancelled?: () => boolean;
  } = {}
): Promise<{ ok: true; staged: StagedVideoSummary } | { ok: false; message: string }> {
  const compress = options.compress ?? true;
  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  options.onProgress?.("Starting upload…", 0);

  const initRes = await adminFetch("/api/admin/media/prepare/init", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      originalName: file.name,
      totalBytes: file.size,
      totalChunks,
      kind,
      compress,
    }),
  }).catch(() => null);

  const initBody = initRes ? ((await initRes.json().catch(() => null)) as { jobId?: string; message?: string } | null) : null;
  if (!initRes?.ok || !initBody?.jobId) {
    return {
      ok: false,
      message: initBody?.message ?? `Failed to start upload (${initRes ? `HTTP ${initRes.status}` : "network error"}).`,
    };
  }

  const jobId = initBody.jobId;
  for (let c = 0; c < totalChunks; c++) {
    if (options.isCancelled?.()) {
      await adminFetch(`/api/admin/media/prepare/status/${jobId}`, { method: "DELETE" }).catch(() => {});
      return { ok: false, message: "Upload cancelled." };
    }
    const start = c * CHUNK_SIZE;
    const end = Math.min(start + CHUNK_SIZE, file.size);
    const pct = Math.round(((c + 1) / totalChunks) * 100);
    options.onProgress?.(`Uploading ${c + 1}/${totalChunks} (${pct}%)`, pct);

    let chunkRes: Response | null = null;
    const slice = file.slice(start, end);
    for (let attempt = 0; attempt < 3; attempt++) {
      chunkRes = await adminFetch(
        `/api/admin/media/prepare/chunk?jobId=${encodeURIComponent(jobId)}&index=${c}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: slice,
        }
      ).catch(() => null);
      if (chunkRes?.ok) break;
      if (attempt < 2) await sleep(800);
    }

    if (!chunkRes?.ok) {
      const errBody = chunkRes ? ((await chunkRes.json().catch(() => null)) as { message?: string } | null) : null;
      await adminFetch(`/api/admin/media/prepare/status/${jobId}`, { method: "DELETE" }).catch(() => {});
      return {
        ok: false,
        message: errBody?.message ?? `Chunk ${c + 1}/${totalChunks} failed (${chunkRes ? `HTTP ${chunkRes.status}` : "network error"}).`,
      };
    }
  }

  options.onProgress?.(compress ? "Compressing 0%…" : "Reading info…", 0);
  const finishRes = await adminFetch("/api/admin/media/prepare/finish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId }),
  }).catch(() => null);

  const finishBody = finishRes
    ? ((await finishRes.json().catch(() => null)) as { status?: string; staged?: StagedVideoSummary; message?: string } | null)
    : null;
  if (!finishRes?.ok) {
    return {
      ok: false,
      message: finishBody?.message ?? `Could not start processing (${finishRes ? `HTTP ${finishRes.status}` : "network error"}).`,
    };
  }
  if (finishBody?.status === "ready" && finishBody.staged) {
    return { ok: true, staged: finishBody.staged };
  }

  for (let attempt = 0; attempt < 450; attempt++) {
    await sleep(2000);
    if (options.isCancelled?.()) {
      await adminFetch(`/api/admin/media/prepare/status/${jobId}`, { method: "DELETE" }).catch(() => {});
      return { ok: false, message: "Upload cancelled." };
    }
    const pollRes = await adminFetch(`/api/admin/media/prepare/status/${jobId}`).catch(() => null);
    if (!pollRes) continue;
    if (!pollRes.ok) {
      const errBody = (await pollRes.json().catch(() => null)) as { message?: string } | null;
      return { ok: false, message: errBody?.message ?? `Status check failed (HTTP ${pollRes.status}).` };
    }
    const pollBody = (await pollRes.json().catch(() => null)) as {
      status?: string;
      progressPct?: number;
      staged?: StagedVideoSummary;
      error?: string;
    } | null;

    if (pollBody?.status === "processing") {
      const pct = Math.max(0, Math.min(99, pollBody.progressPct ?? 0));
      options.onProgress?.(compress ? `Compressing ${pct}%` : "Checking…", pct);
      continue;
    }
    if (pollBody?.status === "ready" && pollBody.staged) {
      return { ok: true, staged: pollBody.staged };
    }
    if (pollBody?.status === "error") {
      return { ok: false, message: pollBody.error ?? "Compression failed." };
    }
  }

  return { ok: false, message: "Compression took too long. Please try again." };
}

/**
 * Commits a previously staged (compressed) video to Cloudflare R2 and attaches it to the partner.
 */
export async function commitStagedVideo(
  partnerId: string,
  staged: StagedVideoSummary,
  position: "first" | "last" = "last"
): Promise<{ ok: true; partner?: Partial<Partner> } | { ok: false; message: string }> {
  const res = await adminFetch(`/api/admin/partners/${partnerId}/media/commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: staged.token,
      kind: staged.kind,
      position,
    }),
  }).catch(() => null);

  if (!res) return { ok: false, message: "Network error during R2 upload." };
  const body = (await res.json().catch(() => null)) as { partner?: Partial<Partner>; message?: string } | null;
  if (!res.ok || !body?.partner) {
    return { ok: false, message: body?.message ?? `R2 upload failed (HTTP ${res.status}).` };
  }
  return { ok: true, partner: body.partner };
}
