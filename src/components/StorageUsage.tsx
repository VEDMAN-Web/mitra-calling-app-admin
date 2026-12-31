"use client";

import { useCallback, useEffect, useState } from "react";
import Sk from "@/components/Sk";
import { adminFetch } from "@/lib/api";
import { dateTime, fileSize } from "@/lib/format";
import type { StorageUsage as StorageUsageData } from "@/lib/types";

const FOLDER_LABELS: Record<string, string> = {
  partnerPreviewClips: "Partner videos & preview clips",
  partnerReels: "Partner reels",
  partners: "Partner images",
  chat: "Chat images",
  users: "User images",
  "(other)": "Other files",
};

function folderDisplayName(name: string): string {
  return FOLDER_LABELS[name] ?? name;
}

/** How much Cloudflare R2 storage the photos and videos use. The backend counts the files and reuses the answer for 5 minutes. */
export default function StorageUsage() {
  const [usage, setUsage] = useState<StorageUsageData | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch("/api/admin/storage").catch(() => null);
    const data = res?.ok ? ((await res.json().catch(() => null)) as StorageUsageData | null) : null;
    if (!data || typeof data.usedBytes !== "number") {
      setLoadError(true);
      return;
    }
    setUsage(data);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  const loading = !usage && !loadError;

  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2 className="h2">Media storage (R2)</h2>
          <p className="desc">
            Space used by all photos and videos in Cloudflare R2.
            {usage && ` Counted ${dateTime(usage.updatedAt)}. It refreshes every 5 minutes.`}
          </p>
        </div>
      </div>

      {loadError && (
        <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
          Could not load the storage used.
          <button type="button" className="btn btn-s btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {loading && (
        <div className="list" aria-busy="true">
          <div className="li">
            <Sk w={160} h={22} />
          </div>
          <div className="li">
            <Sk w={220} h={16} />
          </div>
        </div>
      )}

      {usage && (
        <div className="list">
          <div className="li">
            <span className="grow col">
              <span style={{ fontWeight: 600, fontSize: 22 }}>{fileSize(usage.usedBytes)} used</span>
              <span className="sm mut">{usage.fileCount} files</span>
            </span>
          </div>
          {usage.folders.map((f) => (
            <div key={f.name} className="li">
              <span className="grow col">
                <span style={{ fontWeight: 600 }} title={f.name}>
                  {folderDisplayName(f.name)}
                </span>
                <span className="sm mut">{f.files} files</span>
              </span>
              <span>{fileSize(f.bytes)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
