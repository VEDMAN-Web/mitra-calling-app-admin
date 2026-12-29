"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/AdminShell";
import Dialog from "@/components/Dialog";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { ALL_PARTNERS, fetchAll, fileUrl, GALLERY_MAX, GALLERY_MIN } from "@/lib/profile";
import { useUploadLimits } from "@/lib/uploadLimits";
import type { Partner } from "@/lib/types";

type FilterKey = "all" | "v0" | "v1" | "v2" | "v3plus" | "no_preview" | "no_reels" | "approved" | "cloud";
type MediaTab = "video" | "preview" | "reel" | "photos";

interface StagedSummary {
  token: string;
  kind: "video" | "preview" | "reel";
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

type QueueStatus = "pending" | "preparing" | "ready" | "uploading" | "done" | "error";

interface QueueItem {
  id: string;
  file: File;
  objectUrl: string;
  sizeMb: number;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  compress: boolean;
  status: QueueStatus;
  jobId?: string;
  progressLabel?: string;
  progressPct?: number;
  staged?: StagedSummary;
  error?: string;
}

const FILTERS: [FilterKey, string][] = [
  ["all", "All"],
  ["v0", "0 videos"],
  ["v1", "1 video"],
  ["v2", "2 videos"],
  ["v3plus", "3+ videos"],
  ["no_preview", "No preview"],
  ["no_reels", "No reels"],
  ["approved", "Approved"],
  ["cloud", "Cloud (isReal=false)"],
];

const tints = ["#4F46E5", "#0E7490", "#7C3AED", "#0F766E", "#B45309", "#1D4ED8", "#BE185D", "#334155"];
const PER_PAGE = 10;

function matchesFilter(p: Partner, key: FilterKey): boolean {
  const vLen = p.videos?.length ?? 0;
  const rLen = p.reels?.length ?? 0;
  if (key === "v0") return vLen === 0;
  if (key === "v1") return vLen === 1;
  if (key === "v2") return vLen === 2;
  if (key === "v3plus") return vLen >= 3;
  if (key === "no_preview") return !p.previewUrl;
  if (key === "no_reels") return rLen === 0;
  if (key === "approved") return p.verificationStatus === "approved";
  if (key === "cloud") return p.isReal === false;
  return true;
}

function formatDuration(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return "—";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function statusPill(status: Partner["verificationStatus"]) {
  if (status === "approved") return { label: "Approved", tone: "ok" };
  if (status === "in_review") return { label: "In review", tone: "wa" };
  if (status === "rejected") return { label: "Rejected", tone: "er" };
  return { label: "Not submitted", tone: "nt" };
}

function isAlreadyCompressedName(name: string): boolean {
  return /-hq2?\.mp4$/i.test(name);
}

function readLocalVideoMeta(file: File): Promise<Omit<QueueItem, "id" | "compress" | "status">> {
  const objectUrl = URL.createObjectURL(file);
  const sizeMb = Math.round((file.size / (1024 * 1024)) * 100) / 100;
  return new Promise((resolve) => {
    const el = document.createElement("video");
    el.preload = "metadata";
    el.muted = true;
    el.onloadedmetadata = () => {
      resolve({
        file,
        objectUrl,
        sizeMb,
        durationSeconds: Number.isFinite(el.duration) ? Math.round(el.duration * 10) / 10 : null,
        width: el.videoWidth || null,
        height: el.videoHeight || null,
      });
    };
    el.onerror = () => {
      resolve({ file, objectUrl, sizeMb, durationSeconds: null, width: null, height: null });
    };
    el.src = objectUrl;
  });
}

export default function MediaManagerPage() {
  const [partners, setPartners] = useState<Partner[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Partner | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [downloadMode, setDownloadMode] = useState<"partner" | "category" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    const list = await fetchAll(ALL_PARTNERS);
    if (!list) {
      setLoadError(true);
      return;
    }
    setPartners(list);
    setSelected((prev) => (prev ? list.find((p) => p._id === prev._id) ?? null : null));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  useLayoutEffect(() => {
    return () => {
      setSelected(null);
      setShowCreate(false);
      setDownloadMode(null);
      setToast(null);
    };
  }, []);

  const hideToast = useCallback(() => setToast(null), []);

  function updatePartnerInList(updated: Partner) {
    setPartners((prev) => {
      if (!prev) return [updated];
      const idx = prev.findIndex((p) => p._id === updated._id);
      if (idx === -1) return [updated, ...prev];
      const next = [...prev];
      next[idx] = { ...next[idx], ...updated };
      return next;
    });
    setSelected((prev) => (prev && prev._id === updated._id ? { ...prev, ...updated } : prev));
  }

  const q = search.trim().toLowerCase();
  const filtered =
    partners?.filter((p) => {
      if (!matchesFilter(p, filter)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.partnerCode ?? "").toLowerCase().includes(q) ||
        (p.phone ?? "").toLowerCase().includes(q)
      );
    }) ?? [];

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Media Manager</h1>
            <p className="desc">
              See every partner&apos;s video counts, create new cloud partners (<code>isReal: false</code> by default), upload
              single or multiple videos with full-length compression &amp; size preview before R2, reorder which video plays first in
              calls, and manage previews, reels &amp; photos.
            </p>
          </div>
          <div className="ph-act">
            <button type="button" className="btn btn-s" onClick={() => setDownloadMode("partner")}>
              Download (Partner-wise)
            </button>
            <button type="button" className="btn btn-s" onClick={() => setDownloadMode("category")}>
              Download (Category-wise)
            </button>
            <button type="button" className="btn btn-s" onClick={load}>
              Refresh
            </button>
            <button type="button" className="btn btn-p" onClick={() => setShowCreate(true)}>
              + New partner
            </button>
          </div>
        </header>

        {loadError && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load partners.
            <button type="button" className="btn btn-s btn-sm" onClick={load}>
              Try again
            </button>
          </div>
        )}

        <section className="card flush">
          <div className="row" style={{ flexWrap: "wrap", justifyContent: "space-between", gap: 12, padding: "12px 16px 16px" }}>
            <div className="seg" role="tablist" aria-label="Video filter">
              {FILTERS.map(([key, label]) => {
                const count = partners ? partners.filter((p) => matchesFilter(p, key)).length : undefined;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={filter === key}
                    className={filter === key ? "on" : ""}
                    onClick={() => {
                      setFilter(key);
                      setPage(1);
                    }}
                  >
                    {label}
                    {count !== undefined && ` · ${count}`}
                  </button>
                );
              })}
            </div>
            <label className="ig search">
              <Icon name="search" />
              <input
                type="search"
                placeholder="Search name or code (PRT...)"
                aria-label="Search partners"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>

          <div className="tscroll" style={{ borderTop: "1px solid var(--bd)" }}>
            <table className="table stack">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Status</th>
                  <th className="r">Profile videos</th>
                  <th>Preview</th>
                  <th className="r">Reels</th>
                  <th className="r">Gallery</th>
                  <th className="act">Action</th>
                </tr>
              </thead>
              <tbody>
                {!partners &&
                  !loadError &&
                  [0, 1, 2, 3, 4].map((i) => (
                    <tr key={i} aria-hidden="true">
                      <td><Sk w={160} h={36} r={10} /></td>
                      <td><Sk w={90} h={24} r={999} /></td>
                      <td className="r"><Sk w={40} /></td>
                      <td><Sk w={70} h={24} r={999} /></td>
                      <td className="r"><Sk w={40} /></td>
                      <td className="r"><Sk w={40} /></td>
                      <td className="act"><Sk w={120} h={40} r={12} /></td>
                    </tr>
                  ))}
                {pageRows.map((p, i) => {
                  const st = statusPill(p.verificationStatus);
                  const vCount = p.videos?.length ?? 0;
                  const rCount = p.reels?.length ?? 0;
                  const gCount = p.assets?.length ?? 0;
                  const needsAttention = p.verificationStatus === "approved" && (vCount === 0 || !p.previewUrl);
                  return (
                    <tr key={p._id}>
                      <td data-label="Partner" className="full">
                        <span className="who">
                          {p.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- remote avatar
                            <img
                              src={fileUrl(p.avatarUrl)}
                              alt={p.name}
                              className="av sq"
                              style={{ width: 44, height: 44, objectFit: "cover" }}
                            />
                          ) : (
                            <span className="av sq" style={{ width: 44, height: 44, background: tints[i % tints.length], color: "#fff" }}>
                              {p.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <span className="col">
                            <span className="nm row" style={{ gap: 6, flexWrap: "wrap" }}>
                              <span>{p.name}</span>
                              <span className={`pill ${p.isReal ? "in" : "nt"}`} style={{ height: 22, fontSize: 12 }}>
                                {p.isReal ? "Real" : "Cloud"}
                              </span>
                            </span>
                            <span className="sm mut">
                              {[p.partnerCode, p.age ? `${p.age}y` : null].filter(Boolean).join(" · ") || "—"}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td data-label="Status">
                        <span className={`pill ${st.tone}`}>
                          <span className="dot" />
                          {st.label}
                        </span>
                      </td>
                      <td data-label="Profile videos" className="r num">
                        <span className={`pill ${vCount === 0 ? "er" : vCount === 1 ? "wa" : "ok"}`}>
                          {vCount}
                        </span>
                      </td>
                      <td data-label="Preview">
                        <span className={`pill ${p.previewUrl ? "ok" : "wa"}`}>
                          {p.previewUrl ? "Yes" : "Missing"}
                        </span>
                      </td>
                      <td data-label="Reels" className="r num">{rCount}</td>
                      <td data-label="Gallery" className="r num">{gCount}/5</td>
                      <td className="act">
                        <button
                          type="button"
                          className={`btn btn-sm ${needsAttention ? "btn-p" : "btn-s"}`}
                          onClick={() => setSelected(p)}
                        >
                          Manage media
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {partners && filtered.length === 0 && (
            <p className="mut" style={{ padding: "16px 24px", margin: 0 }}>
              No partners match this filter.
            </p>
          )}
        </section>

        {totalPages > 1 && (
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <button
              type="button"
              className={`btn btn-sm ${currentPage <= 1 ? "off" : "btn-s"}`}
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </button>
            <span className="sm mut">
              Page {currentPage} of {totalPages} · {filtered.length} partner{filtered.length === 1 ? "" : "s"}
            </span>
            <button
              type="button"
              className={`btn btn-sm ${currentPage >= totalPages ? "off" : "btn-s"}`}
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {showCreate && (
        <CreatePartnerModal
          existingPartners={partners ?? []}
          onClose={() => setShowCreate(false)}
          onCreated={(partner) => {
            setShowCreate(false);
            updatePartnerInList(partner);
            setSelected(partner);
            setToast(`${partner.name} created (isReal: false, isOnline: true). Now upload her media.`);
          }}
        />
      )}

      {selected && (
        <ManageMediaModal
          partner={selected}
          onClose={() => setSelected(null)}
          onPartnerUpdated={updatePartnerInList}
          onToast={setToast}
        />
      )}

      {downloadMode && (
        <DownloadPreviewModal
          mode={downloadMode}
          partners={partners ?? []}
          onClose={() => setDownloadMode(null)}
          onToast={setToast}
        />
      )}

      <Toast text={toast} onDone={hideToast} />
    </AdminShell>
  );
}

function DownloadPreviewModal({
  mode,
  partners,
  onClose,
  onToast,
}: {
  mode: "partner" | "category";
  partners: Partner[];
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const isCategory = mode === "category";
  const folderName = isCategory ? "mitra-all-media-by-category" : "mitra-all-media";
  const command = isCategory
    ? "npx tsx src/scripts/downloadAllMedia.ts --by-category"
    : "npx tsx src/scripts/downloadAllMedia.ts";

  const profileVideos = partners.reduce((s, p) => s + (p.videos?.length ?? 0), 0);
  const previewVideos = partners.reduce((s, p) => s + (p.previewUrl ? 1 : 0), 0);
  const reels = partners.reduce((s, p) => s + (p.reels?.length ?? 0), 0);
  const totalFiles = profileVideos + previewVideos + reels;
  const partnersWithMedia = partners.filter((p) => (p.videos?.length ?? 0) > 0 || p.previewUrl || (p.reels?.length ?? 0) > 0);
  const sample = partnersWithMedia[0];
  const sampleCode = sample?.partnerCode ?? "PRT16202";
  const sampleName = (sample?.name ?? "Siyaaaa").trim().replace(/\s+/g, "-");
  const sampleFolder = `${sampleCode}_${sampleName}`;

  const treeText = isCategory
    ? [
        `Downloads\\${folderName}\\`,
        `├── profile-videos\\`,
        `│   ├── ${sampleFolder}_<video-file>.mp4`,
        `│   └── ... (${profileVideos} files)`,
        `├── preview-videos\\`,
        `│   ├── ${sampleFolder}_<preview-file>.mp4`,
        `│   └── ... (${previewVideos} files)`,
        `├── reels\\`,
        `│   ├── ${sampleFolder}_<reel-file>.mp4`,
        `│   └── ... (${reels} files)`,
        `└── manifest.csv`,
      ].join("\n")
    : [
        `Downloads\\${folderName}\\`,
        `├── ${sampleFolder}\\`,
        `│   ├── profile-videos\\`,
        `│   │   └── <video-file>.mp4`,
        `│   ├── preview-videos\\`,
        `│   │   └── <preview-file>.mp4`,
        `│   └── reels\\`,
        `│       └── <reel-file>.mp4`,
        `├── ... (${partnersWithMedia.length} partner folders)`,
        `└── manifest.csv`,
      ].join("\n");

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(command);
      onToast("Command copied!");
    } catch {
      onToast("Could not copy command.");
    }
  }

  function startZipDownload() {
    const a = document.createElement("a");
    a.href = `/api/admin/media/export?mode=${mode}`;
    a.download = `${folderName}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onToast(`Starting ZIP download: ${folderName}.zip (check browser downloads).`);
    onClose();
  }

  return (
    <Dialog title={isCategory ? "Download · Category-wise" : "Download · Partner-wise"} onClose={onClose}>
      <p className="desc">
        Aavi rite tamara Downloads folder ma badha videos + <code>manifest.csv</code> save thase:
      </p>
      <div className="modal-b">
        <div className="g4 tiles" style={{ gap: 8 }}>
          <div className="fact" style={{ padding: 10 }}>
            <span className="k">Profile videos</span>
            <span className="v num">{profileVideos}</span>
          </div>
          <div className="fact" style={{ padding: 10 }}>
            <span className="k">Preview clips</span>
            <span className="v num">{previewVideos}</span>
          </div>
          <div className="fact" style={{ padding: 10 }}>
            <span className="k">Reels</span>
            <span className="v num">{reels}</span>
          </div>
          <div className="fact" style={{ padding: 10 }}>
            <span className="k">Total files</span>
            <span className="v num">{totalFiles}</span>
          </div>
        </div>

        <pre
          style={{
            margin: 0,
            padding: 14,
            borderRadius: 12,
            background: "#0f172a",
            color: "#e2e8f0",
            fontSize: 12.5,
            lineHeight: 1.55,
            overflowX: "auto",
          }}
        >
          {treeText}
        </pre>

        <div className="alert in" style={{ padding: "10px 12px", fontSize: 13.5 }}>
          <div className="col" style={{ gap: 4 }}>
            <span><strong>ZIP download:</strong> direct browser na Downloads ma <code>{folderName}.zip</code> download thase (fresh copy, server thi stream).</span>
            <span><strong>Local incremental script:</strong> khali nava videos add kare che, juna skip &amp; delete kadi nahi:</span>
            <code style={{ fontSize: 12.5, wordBreak: "break-all" }}>{command}</code>
          </div>
        </div>
      </div>

      <div className="modal-f">
        <button type="button" className="btn btn-s" onClick={copyCommand}>
          Copy script command
        </button>
        <button type="button" className="btn btn-p" onClick={startZipDownload}>
          Download ZIP ({totalFiles} files)
        </button>
      </div>
    </Dialog>
  );
}

function CreatePartnerModal({
  existingPartners,
  onClose,
  onCreated,
}: {
  existingPartners: Partner[];
  onClose: () => void;
  onCreated: (partner: Partner) => void;
}) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [languages, setLanguages] = useState("Hindi, English");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedName = name.trim().toLowerCase();
  const duplicateMatches = normalizedName
    ? existingPartners.filter((p) => p.name.trim().toLowerCase() === normalizedName)
    : [];

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  function handleAvatarPick(file: File | null) {
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(file);
    setAvatarPreview(file ? URL.createObjectURL(file) : null);
  }

  async function submit() {
    setError(null);
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (age && (Number(age) < 18 || Number(age) > 99 || !Number.isInteger(Number(age)))) {
      setError("Age must be a whole number between 18 and 99.");
      return;
    }

    const fd = new FormData();
    fd.append("name", name.trim());
    if (age) fd.append("age", age);
    languages
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((l) => fd.append("languages", l));
    if (bio.trim()) fd.append("bio", bio.trim());
    if (phone.trim()) fd.append("phone", phone.trim());
    if (email.trim()) fd.append("email", email.trim().toLowerCase());
    if (avatarFile) fd.append("avatar", avatarFile);

    setBusy(true);
    const res = await adminFetch("/api/admin/partners", { method: "POST", body: fd }).catch(() => null);
    setBusy(false);

    if (!res) {
      setError("Could not reach the server.");
      return;
    }
    const body = (await res.json().catch(() => null)) as { partner?: Partner; message?: string } | null;
    if (!res.ok || !body?.partner) {
      setError(body?.message ?? "Could not create partner.");
      return;
    }
    onCreated(body.partner);
  }

  return (
    <div className="modal-bg" onClick={() => !busy && onClose()}>
      <div
        className="modal wide"
        style={{ maxWidth: 740 }}
        role="dialog"
        aria-modal="true"
        aria-label="Create new partner"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row" style={{ gap: 10, flexWrap: "wrap", paddingRight: 48 }}>
          <h2 style={{ margin: 0 }}>Create new partner</h2>
          <span className="pill nt" style={{ height: 24, fontSize: 12.5 }}>Cloud · isReal: false</span>
          <span className="pill ok" style={{ height: 24, fontSize: 12.5 }}>Always online</span>
        </div>
        <p className="desc" style={{ marginTop: 6 }}>
          Fill in basic details below. Right after saving, the Media modal opens so you can add videos, preview clip, reels &amp; gallery photos.
        </p>
        <button
          type="button"
          className="icon-btn modal-x"
          disabled={busy}
          onClick={onClose}
          aria-label="Close"
        >
          <Icon name="close" />
        </button>

        <div className="modal-b">
          {error && <div className="alert er" role="alert">{error}</div>}

          {/* Styled avatar row */}
          <div
            className="row"
            style={{
              gap: 16,
              padding: 14,
              borderRadius: 14,
              background: "var(--sf2)",
              border: "1px solid var(--bd)",
              flexWrap: "wrap",
            }}
          >
            {avatarPreview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
              <img
                src={avatarPreview}
                alt="Avatar preview"
                style={{ width: 68, height: 68, borderRadius: 14, objectFit: "cover", border: "1px solid var(--bd)" }}
              />
            ) : (
              <span
                className="av lg sq"
                style={{ width: 68, height: 68, fontSize: 22 }}
              >
                {name.trim() ? name.trim().slice(0, 2).toUpperCase() : <Icon name="image" size={24} />}
              </span>
            )}
            <div className="col" style={{ gap: 4, flex: 1, minWidth: 180 }}>
              <span style={{ fontWeight: 600, fontSize: 14.5 }}>Profile photo (optional)</span>
              <span className="sm mut">Square or portrait photo shown on partner cards. You can also add it later.</span>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <label className="btn btn-s btn-sm" style={{ cursor: "pointer" }}>
                {avatarFile ? "Change photo" : "Choose photo"}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  disabled={busy}
                  onChange={(e) => {
                    handleAvatarPick(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
              {avatarFile && (
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 38, height: 38, color: "var(--er)" }}
                  disabled={busy}
                  aria-label="Remove photo"
                  onClick={() => handleAvatarPick(null)}
                >
                  <Icon name="trash" size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Crisp 2-column form grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
            <label className="field">
              <span className="lbl">Display name *</span>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Riya"
                style={duplicateMatches.length > 0 ? { borderColor: "var(--wa)" } : undefined}
              />
              {duplicateMatches.length > 0 && (
                <span className="hint" style={{ color: "var(--wa-tx)", fontWeight: 500 }}>
                  Already exists: {duplicateMatches.map((p) => `${p.name} (${p.partnerCode ?? p._id})`).join(", ")}. Use a unique name to avoid confusion.
                </span>
              )}
            </label>
            <label className="field">
              <span className="lbl">Age (18+)</span>
              <input
                className="input num"
                inputMode="numeric"
                maxLength={2}
                value={age}
                onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 2))}
                placeholder="22"
              />
            </label>
            <label className="field">
              <span className="lbl">Languages</span>
              <input className="input" value={languages} onChange={(e) => setLanguages(e.target.value)} placeholder="Hindi, English" />
            </label>
            <label className="field">
              <span className="lbl">Phone (optional)</span>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+919876543210" />
            </label>
            <label className="field" style={{ gridColumn: "1 / -1" }}>
              <span className="lbl">Email (optional)</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
            </label>
          </div>

          <label className="field">
            <span className="row" style={{ justifyContent: "space-between" }}>
              <span className="lbl">Bio (optional)</span>
              <span className="hint num">{bio.length} / 150</span>
            </span>
            <textarea
              className="textarea"
              style={{ minHeight: 88 }}
              maxLength={150}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short friendly bio shown on her profile..."
            />
          </label>
        </div>

        <div className="modal-f">
          <button type="button" className="btn btn-s" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-p" disabled={busy} onClick={submit}>
            {busy ? "Creating…" : "Create & add media"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div
      className="row"
      style={{
        justifyContent: "space-between",
        gap: 12,
        padding: "10px 14px",
        borderRadius: 12,
        background: checked ? "var(--p-50)" : "var(--sf)",
        border: `1px solid ${checked ? "var(--p-100)" : "var(--bd)"}`,
      }}
    >
      <div className="col" style={{ gap: 2, minWidth: 0 }}>
        <span style={{ fontWeight: 600, fontSize: 14 }}>{label}</span>
        <span className="sm mut" style={{ fontSize: 12.5 }}>{hint}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        className={`sw ${checked ? "on" : ""}`}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

function ManageMediaModal({
  partner,
  onClose,
  onPartnerUpdated,
  onToast,
}: {
  partner: Partner;
  onClose: () => void;
  onPartnerUpdated: (partner: Partner) => void;
  onToast: (msg: string) => void;
}) {
  const { limits } = useUploadLimits();
  const [tab, setTab] = useState<MediaTab>("video");
  const [dragOver, setDragOver] = useState(false);
  const [defaultCompress, setDefaultCompress] = useState(true);
  const [addAsFirst, setAddAsFirst] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [busyText, setBusyText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ kind: "video" | "preview" | "reel" | "asset"; index?: number } | null>(null);
  const [inspectItem, setInspectItem] = useState<QueueItem | null>(null);
  const queueRef = useRef<QueueItem[]>([]);
  const cancelledIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  const cancelStagedSilently = useCallback(async (token?: string) => {
    if (!token) return;
    await adminFetch(`/api/admin/media/staged/${token}`, { method: "DELETE" }).catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      for (const item of queueRef.current) {
        URL.revokeObjectURL(item.objectUrl);
        if (item.staged?.token) {
          void adminFetch(`/api/admin/media/staged/${item.staged.token}`, { method: "DELETE" }).catch(() => {});
        }
      }
    };
  }, []);

  async function clearQueue(cancelRemote = true) {
    const current = queueRef.current;
    for (const item of current) {
      cancelledIdsRef.current.add(item.id);
      URL.revokeObjectURL(item.objectUrl);
      if (cancelRemote && item.jobId) {
        await adminFetch(`/api/admin/media/prepare/status/${item.jobId}`, { method: "DELETE" }).catch(() => {});
      }
      if (cancelRemote && item.staged?.token) {
        await cancelStagedSilently(item.staged.token);
      }
    }
    setQueue([]);
    setError(null);
  }

  async function removeQueueItem(id: string) {
    cancelledIdsRef.current.add(id);
    const item = queueRef.current.find((q) => q.id === id);
    if (!item) return;
    URL.revokeObjectURL(item.objectUrl);
    setQueue((prev) => prev.filter((q) => q.id !== id));
    if (item.jobId) {
      await adminFetch(`/api/admin/media/prepare/status/${item.jobId}`, { method: "DELETE" }).catch(() => {});
    }
    if (item.staged?.token) {
      await cancelStagedSilently(item.staged.token);
    }
    if (item.status === "preparing") {
      onToast(`Cancelled ${item.file.name} & deleted temp files.`);
    }
  }

  async function switchTab(next: MediaTab) {
    if (next === tab || busyText) return;
    await clearQueue(true);
    setTab(next);
  }

  async function handleClose() {
    if (busyText) return;
    await clearQueue(true);
    onClose();
  }

  async function handlePickVideos(picked: File[]) {
    if (picked.length === 0) return;
    setError(null);

    const videoFiles = picked.filter((f) => f.type.startsWith("video/"));
    if (videoFiles.length === 0) {
      setError("Please select valid video file(s).");
      return;
    }

    const effectiveFiles = tab === "preview" ? videoFiles.slice(0, 1) : videoFiles;
    if (tab === "preview") {
      await clearQueue(true);
    }

    const additions: QueueItem[] = [];
    for (const file of effectiveFiles) {
      const meta = await readLocalVideoMeta(file);
      const alreadyHq = isAlreadyCompressedName(file.name);
      additions.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        ...meta,
        compress: alreadyHq ? false : defaultCompress,
        status: "pending",
      });
    }

    setQueue((prev) => (tab === "preview" ? additions : [...prev, ...additions]));
    if (tab === "preview" && videoFiles.length > 1) {
      onToast("Preview slot holds 1 video — only the first file was added.");
    }
  }

  function updateItem(id: string, patch: Partial<QueueItem>) {
    setQueue((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  async function handlePrepareAll() {
    if (tab === "photos") return;
    const toPrepare = queue.filter((it) => it.status === "pending" || it.status === "error");
    if (toPrepare.length === 0) return;

    // 1 MB raw binary chunks stay super fast through Dev Tunnels / Cloudflare / nginx (no multipart/formData hangs).
    const CHUNK_SIZE = 1024 * 1024;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    setError(null);
    for (let i = 0; i < toPrepare.length; i++) {
      const item = toPrepare[i];
      if (cancelledIdsRef.current.has(item.id)) continue;
      const totalChunks = Math.max(1, Math.ceil(item.file.size / CHUNK_SIZE));
      updateItem(item.id, { status: "preparing", jobId: undefined, progressLabel: "Starting…", progressPct: 0, error: undefined });
      setBusyText(`[${i + 1}/${toPrepare.length}] Starting upload: ${item.file.name}…`);

      // 1) Init chunked job
      const initRes = await adminFetch("/api/admin/media/prepare/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalName: item.file.name,
          totalBytes: item.file.size,
          totalChunks,
          kind: tab,
          compress: item.compress,
        }),
      }).catch(() => null);

      const initBody = initRes ? ((await initRes.json().catch(() => null)) as { jobId?: string; message?: string } | null) : null;
      if (!initRes?.ok || !initBody?.jobId) {
        updateItem(item.id, {
          status: "error",
          error: initBody?.message ?? `Failed to start upload (${initRes ? `HTTP ${initRes.status}` : "network error"}).`,
        });
        continue;
      }

      const jobId = initBody.jobId;
      if (cancelledIdsRef.current.has(item.id)) {
        await adminFetch(`/api/admin/media/prepare/status/${jobId}`, { method: "DELETE" }).catch(() => {});
        continue;
      }
      updateItem(item.id, { jobId });
      let chunkFailed = false;

      // 2) Upload 1 MB raw binary chunks sequentially with retry & real progress
      for (let c = 0; c < totalChunks; c++) {
        if (cancelledIdsRef.current.has(item.id)) {
          await adminFetch(`/api/admin/media/prepare/status/${jobId}`, { method: "DELETE" }).catch(() => {});
          chunkFailed = true;
          break;
        }
        const start = c * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, item.file.size);
        const pct = Math.round(((c + 1) / totalChunks) * 100);
        const label = `Uploading ${c + 1}/${totalChunks} (${pct}%)`;
        setBusyText(`[${i + 1}/${toPrepare.length}] ${item.file.name}: ${label}…`);
        updateItem(item.id, { progressLabel: label, progressPct: pct });

        const slice = item.file.slice(start, end);
        let chunkRes: Response | null = null;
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
          updateItem(item.id, {
            status: "error",
            error: errBody?.message ?? `Chunk ${c + 1}/${totalChunks} failed (${chunkRes ? `HTTP ${chunkRes.status}` : "network error"}).`,
          });
          await adminFetch(`/api/admin/media/prepare/status/${jobId}`, { method: "DELETE" }).catch(() => {});
          chunkFailed = true;
          break;
        }
      }
      if (chunkFailed) continue;

      // 3) Kick off async compression (prevents HTTP 504 timeouts on 4K videos)
      const startLabel = item.compress ? "Compressing 0%…" : "Reading info…";
      setBusyText(`[${i + 1}/${toPrepare.length}] ${startLabel} (${item.file.name})`);
      updateItem(item.id, { progressLabel: startLabel, progressPct: 0 });
      const finishRes = await adminFetch("/api/admin/media/prepare/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      }).catch(() => null);

      const finishBody = finishRes
        ? ((await finishRes.json().catch(() => null)) as { status?: string; staged?: StagedSummary; message?: string } | null)
        : null;
      if (!finishRes?.ok) {
        updateItem(item.id, {
          status: "error",
          error: finishBody?.message ?? `Could not start processing (${finishRes ? `HTTP ${finishRes.status}` : "network error"}).`,
        });
        continue;
      }

      if (finishBody?.status === "ready" && finishBody.staged) {
        updateItem(item.id, { status: "ready", staged: finishBody.staged, error: undefined });
        continue;
      }

      // 4) Poll every 2s until compression finishes (max 15 min safety)
      let done = false;
      for (let attempt = 0; attempt < 450; attempt++) {
        await sleep(2000);
        if (cancelledIdsRef.current.has(item.id)) {
          await adminFetch(`/api/admin/media/prepare/status/${jobId}`, { method: "DELETE" }).catch(() => {});
          done = true;
          break;
        }
        const pollRes = await adminFetch(`/api/admin/media/prepare/status/${jobId}`).catch(() => null);
        if (!pollRes) continue;
        if (!pollRes.ok) {
          const errBody = (await pollRes.json().catch(() => null)) as { message?: string } | null;
          updateItem(item.id, { status: "error", error: errBody?.message ?? `Status check failed (HTTP ${pollRes.status}).` });
          done = true;
          break;
        }
        const pollBody = (await pollRes.json().catch(() => null)) as {
          status?: string;
          progressPct?: number;
          staged?: StagedSummary;
          error?: string;
        } | null;

        if (pollBody?.status === "processing") {
          const pct = Math.max(0, Math.min(99, pollBody.progressPct ?? 0));
          const label = item.compress ? `Compressing ${pct}%` : "Checking…";
          updateItem(item.id, { progressLabel: label, progressPct: pct });
          setBusyText(`[${i + 1}/${toPrepare.length}] ${item.file.name}: ${label}…`);
          continue;
        }

        if (pollBody?.status === "ready" && pollBody.staged) {
          updateItem(item.id, { status: "ready", progressLabel: undefined, progressPct: 100, staged: pollBody.staged, error: undefined });
          done = true;
          break;
        }
        if (pollBody?.status === "error") {
          updateItem(item.id, { status: "error", error: pollBody.error ?? "Compression failed." });
          done = true;
          break;
        }
      }

      if (!done) {
        updateItem(item.id, { status: "error", error: "Compression took too long. Please try again." });
      }
    }
    setBusyText(null);
  }

  async function maybeAutoApprove(updated: Partner): Promise<Partner> {
    if (updated.isReal) return updated;
    if (updated.verificationStatus === "approved" || updated.verificationStatus === "rejected") return updated;
    const ready = Boolean(
      updated.avatarUrl &&
      updated.previewUrl &&
      (updated.assets?.length ?? 0) >= GALLERY_MIN &&
      (updated.videos?.length ?? 0) >= 1
    );
    if (!ready) return updated;

    const res = await adminFetch(`/api/admin/partners/${updated._id}/approve`, { method: "POST" }).catch(() => null);
    if (!res?.ok) return updated;
    const body = (await res.json().catch(() => null)) as { partner?: Partner } | null;
    if (!body?.partner) return updated;
    const merged = { ...updated, ...body.partner };
    onPartnerUpdated(merged);
    onToast(`${merged.name} has all required files — auto-approved!`);
    return merged;
  }

  async function handleCommitReady() {
    const activeLimit = tab === "preview" ? limits.previewMb : tab === "reel" ? limits.reelMb : limits.videoMb;
    const readyItems = queue.filter((it) => {
      if (it.status !== "ready" || !it.staged) return false;
      const limitMb = it.staged.maxMb ?? activeLimit;
      const over = it.staged.exceedsLimit ?? it.staged.finalBytes > limitMb * 1024 * 1024;
      return !over;
    });
    if (readyItems.length === 0) return;

    setError(null);
    let latestPartner = partner;
    let uploadedCount = 0;

    // When adding multiple videos as #1 First, commit in reverse order so the user's first selected file ends up at index 0.
    const commitOrder = tab === "video" && addAsFirst ? [...readyItems].reverse() : readyItems;

    for (let i = 0; i < commitOrder.length; i++) {
      const item = commitOrder[i];
      const staged = item.staged!;
      setBusyText(`Uploading ${i + 1} of ${commitOrder.length} to R2: ${item.file.name}…`);
      updateItem(item.id, { status: "uploading", error: undefined });

      const res = await adminFetch(`/api/admin/partners/${partner._id}/media/commit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: staged.token,
          kind: staged.kind,
          position: staged.kind === "video" && addAsFirst ? "first" : "last",
        }),
      }).catch(() => null);

      if (!res) {
        updateItem(item.id, { status: "error", error: "Network error during R2 upload." });
        continue;
      }
      const body = (await res.json().catch(() => null)) as { partner?: Partner; message?: string } | null;
      if (!res.ok || !body?.partner) {
        updateItem(item.id, { status: "error", error: body?.message ?? "R2 upload failed." });
        continue;
      }

      latestPartner = { ...latestPartner, ...body.partner };
      onPartnerUpdated(latestPartner);
      updateItem(item.id, { status: "done", staged: undefined, error: undefined });
      uploadedCount += 1;
    }

    setBusyText(null);
    if (uploadedCount > 0) {
      const prevStatus = latestPartner.verificationStatus;
      const afterApprove = await maybeAutoApprove(latestPartner);
      if (afterApprove.verificationStatus === prevStatus) {
        onToast(
          `${uploadedCount} video${uploadedCount === 1 ? "" : "s"} uploaded to R2${tab === "video" && addAsFirst ? " (at #1)" : ""}.`
        );
      }
      setQueue((prev) => {
        prev.filter((it) => it.status === "done").forEach((it) => URL.revokeObjectURL(it.objectUrl));
        return prev.filter((it) => it.status !== "done");
      });
    }
  }

  async function reorderVideos(nextVideos: string[]) {
    setError(null);
    setBusyText("Saving new video order…");
    const res = await adminFetch(`/api/admin/partners/${partner._id}/videos/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videos: nextVideos }),
    }).catch(() => null);
    setBusyText(null);
    if (!res?.ok) {
      const body = res ? ((await res.json().catch(() => null)) as { message?: string } | null) : null;
      setError(body?.message ?? "Could not reorder videos.");
      return;
    }
    const body = (await res.json()) as { partner: Partner };
    onPartnerUpdated({ ...partner, videos: body.partner.videos });
    onToast("Video order updated.");
  }

  async function executeDelete() {
    const target = confirmDelete;
    setConfirmDelete(null);
    if (!target) return;
    setError(null);
    setBusyText("Deleting…");
    let url = "";
    if (target.kind === "preview") url = `/api/admin/partners/${partner._id}/preview-video`;
    else if (target.kind === "video") url = `/api/admin/partners/${partner._id}/videos/${target.index}`;
    else if (target.kind === "reel") url = `/api/admin/partners/${partner._id}/reels/${target.index}`;
    else url = `/api/admin/partners/${partner._id}/assets/${target.index}`;

    const res = await adminFetch(url, { method: "DELETE" }).catch(() => null);
    setBusyText(null);
    if (!res?.ok) {
      const body = res ? ((await res.json().catch(() => null)) as { message?: string } | null) : null;
      setError(body?.message ?? "Delete failed.");
      return;
    }
    const body = (await res.json()) as { partner: Partner };
    onPartnerUpdated({ ...partner, ...body.partner });
    onToast("Deleted.");
  }

  async function uploadPhoto(kind: "avatar" | "asset", files: File[]) {
    if (files.length === 0) return;
    setError(null);
    const list = kind === "avatar" ? files.slice(0, 1) : files;
    let latestPartner = partner;
    let succeeded = 0;
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      setBusyText(`Uploading ${kind === "avatar" ? "profile photo" : `gallery ${i + 1}/${list.length}`}…`);
      const fd = new FormData();
      fd.append(kind, file);
      const url = kind === "avatar" ? `/api/admin/partners/${partner._id}` : `/api/admin/partners/${partner._id}/assets`;
      const method = kind === "avatar" ? "PATCH" : "POST";
      const res = await adminFetch(url, { method, body: fd }).catch(() => null);
      if (!res?.ok) {
        const body = res ? ((await res.json().catch(() => null)) as { message?: string } | null) : null;
        setError(body?.message ?? `Failed to upload ${file.name}.`);
        break;
      }
      const body = (await res.json()) as { partner: Partner };
      latestPartner = { ...latestPartner, ...body.partner };
      onPartnerUpdated(latestPartner);
      succeeded += 1;
    }
    setBusyText(null);
    if (succeeded > 0) {
      const prevStatus = latestPartner.verificationStatus;
      const afterApprove = await maybeAutoApprove(latestPartner);
      if (afterApprove.verificationStatus === prevStatus) {
        onToast(kind === "avatar" ? "Profile photo updated." : "Gallery updated.");
      }
    }
  }

  async function approvePartner() {
    setError(null);
    setBusyText("Approving partner…");
    const res = await adminFetch(`/api/admin/partners/${partner._id}/approve`, { method: "POST" }).catch(() => null);
    setBusyText(null);
    if (!res?.ok) {
      const body = res ? ((await res.json().catch(() => null)) as { message?: string } | null) : null;
      setError(body?.message ?? "Could not approve partner.");
      return;
    }
    const body = (await res.json()) as { partner: Partner };
    onPartnerUpdated({ ...partner, ...body.partner });
    onToast(`${partner.name} is now Approved!`);
  }

  const videos = partner.videos ?? [];
  const reels = partner.reels ?? [];
  const assets = partner.assets ?? [];
  const st = statusPill(partner.verificationStatus);
  const canApprove = Boolean(partner.avatarUrl && partner.previewUrl && assets.length >= GALLERY_MIN && videos.length >= 1);
  const activeLimitMb = tab === "preview" ? limits.previewMb : tab === "reel" ? limits.reelMb : limits.videoMb;
  const isMulti = tab === "video" || tab === "reel";

  const pendingCount = queue.filter((q) => q.status === "pending" || q.status === "error").length;
  const readyValidItems = queue.filter((q) => {
    if (q.status !== "ready" || !q.staged) return false;
    const lim = q.staged.maxMb ?? activeLimitMb;
    return !(q.staged.exceedsLimit ?? q.staged.finalBytes > lim * 1024 * 1024);
  });
  const totalOrigMb = queue.reduce((s, q) => s + q.sizeMb, 0);
  const totalReadyMb = readyValidItems.reduce((s, q) => s + (q.staged?.finalMb ?? 0), 0);

  return (
    <div className="modal-bg" onClick={handleClose}>
      <div
        className="modal wide"
        style={{ maxWidth: 1020 }}
        role="dialog"
        aria-modal="true"
        aria-label={`Manage media for ${partner.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row" style={{ gap: 10, flexWrap: "wrap", paddingRight: 48 }}>
          <h2 style={{ margin: 0 }}>{partner.name}</h2>
          {partner.partnerCode && <span className="pill nt">{partner.partnerCode}</span>}
          <span className={`pill ${st.tone}`}><span className="dot" />{st.label}</span>
          <span className={`pill ${partner.isReal ? "in" : "nt"}`}>{partner.isReal ? "Real" : "Cloud (isReal=false)"}</span>
        </div>
        <p className="desc row" style={{ gap: 12, flexWrap: "wrap", marginTop: 6 }}>
          <span>Upload one or multiple videos, preview exact size after compression, then confirm upload to R2.</span>
          <Link href={`/profiles/editor?id=${partner._id}`} className="sm" style={{ fontWeight: 600 }}>
            Open full editor →
          </Link>
        </p>
        <button type="button" className="icon-btn modal-x" disabled={Boolean(busyText)} onClick={handleClose} aria-label="Close">
          <Icon name="close" />
        </button>

        <div className="modal-b">
          {partner.verificationStatus !== "approved" && (
            <div className="alert wa" style={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
              <span className="sm">
                {canApprove
                  ? "All required files are uploaded! Click Approve to make her live."
                  : `Needs avatar, preview clip, ${GALLERY_MIN}+ gallery images & 1+ profile video before approval (gallery ${assets.length}/${GALLERY_MIN}, videos ${videos.length}/1).`}
              </span>
              <button
                type="button"
                className="btn btn-p btn-sm"
                disabled={Boolean(busyText) || !canApprove}
                onClick={approvePartner}
              >
                Approve &amp; live
              </button>
            </div>
          )}

          <div className="seg" role="tablist" aria-label="Media sections">
            <button type="button" className={tab === "video" ? "on" : ""} onClick={() => switchTab("video")}>
              Profile videos · {videos.length}
            </button>
            <button type="button" className={tab === "preview" ? "on" : ""} onClick={() => switchTab("preview")}>
              Preview · {partner.previewUrl ? "1" : "0"}
            </button>
            <button type="button" className={tab === "reel" ? "on" : ""} onClick={() => switchTab("reel")}>
              Reels · {reels.length}
            </button>
            <button type="button" className={tab === "photos" ? "on" : ""} onClick={() => switchTab("photos")}>
              Photos · {assets.length}/5
            </button>
          </div>

          {error && <div className="alert er" role="alert">{error}</div>}
          {busyText && <div className="alert in" role="status">{busyText}</div>}

          {tab !== "photos" && (
            <div className="card col" style={{ padding: 18, gap: 14 }}>
              <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                <div className="col" style={{ gap: 2 }}>
                  <div className="h3">
                    {tab === "video" ? "Upload profile videos" : tab === "preview" ? "Upload / replace preview clip" : "Upload reels"}
                  </div>
                  <span className="sm mut">
                    {isMulti ? "Select or drag multiple videos at once." : "Select or drag 1 preview clip."}
                  </span>
                </div>
                <span className="pill in" style={{ height: 30 }}>
                  R2 limit: {activeLimitMb} MB
                </span>
              </div>

              {/* Global clean toggle switches */}
              <div className={tab === "video" ? "g2" : "col"} style={{ gap: 10 }}>
                <ToggleRow
                  label="Auto-compress before R2"
                  hint="Full length (no 59s cut) · max 720×1280 · CRF 28 · 24fps · denoise · AAC 96k"
                  checked={defaultCompress}
                  disabled={Boolean(busyText)}
                  onChange={(next) => {
                    setDefaultCompress(next);
                    setQueue((prev) =>
                      prev.map((it) => (it.status === "pending" ? { ...it, compress: next } : it))
                    );
                  }}
                />
                {tab === "video" && (
                  <ToggleRow
                    label="Add as #1 First (VC)"
                    hint="New videos go to the front so users see them first in video calls."
                    checked={addAsFirst}
                    disabled={Boolean(busyText)}
                    onChange={setAddAsFirst}
                  />
                )}
              </div>

              {/* Styled Drag & Drop Zone */}
              <label
                className={`dz ${dragOver ? "over" : ""} ${busyText ? "disabled" : ""}`}
                style={{
                  minHeight: 112,
                  padding: "18px 20px",
                  flexDirection: "column",
                  gap: 6,
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!busyText) setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (!busyText) void handlePickVideos([...e.dataTransfer.files]);
                }}
              >
                <Icon name="video" size={26} />
                <span className="dz-t">
                  {isMulti ? "Click to choose videos or drag & drop multiple here" : "Click to choose preview video or drag & drop here"}
                </span>
                <span className="sm mut">
                  Raw videos up to 500 MB allowed for compression · Final R2 limit from Settings: {activeLimitMb} MB
                </span>
                <input
                  type="file"
                  accept="video/*"
                  multiple={isMulti}
                  disabled={Boolean(busyText)}
                  onChange={(e) => {
                    void handlePickVideos([...(e.target.files ?? [])]);
                    e.target.value = "";
                  }}
                />
              </label>

              {/* Queue List */}
              {queue.length > 0 && (
                <div className="col" style={{ gap: 10 }}>
                  <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <span className="sm" style={{ fontWeight: 700 }}>
                      Queue ({queue.length} file{queue.length === 1 ? "" : "s"} · Original {totalOrigMb.toFixed(2)} MB
                      {readyValidItems.length > 0 ? ` → Ready ${totalReadyMb.toFixed(2)} MB` : ""})
                    </span>
                    <button
                      type="button"
                      className="btn btn-g btn-sm"
                      style={{ height: 34 }}
                      disabled={Boolean(busyText)}
                      onClick={() => void clearQueue(true)}
                    >
                      Clear queue
                    </button>
                  </div>

                  {queue.map((item) => {
                    const stg = item.staged;
                    const limitMb = stg?.maxMb ?? activeLimitMb;
                    const overLimit = Boolean(stg && (stg.exceedsLimit ?? stg.finalBytes > limitMb * 1024 * 1024));
                    const isLandscape = Boolean(item.width && item.height && item.width > item.height);
                    const alreadyHq = isAlreadyCompressedName(item.file.name);

                    return (
                      <div
                        key={item.id}
                        style={{
                          display: "flex",
                          gap: 14,
                          padding: 12,
                          borderRadius: 14,
                          border: `1px solid ${overLimit || item.status === "error" ? "var(--er-bd)" : item.status === "ready" ? "var(--p)" : "var(--bd)"}`,
                          background: item.status === "ready" && !overLimit ? "var(--p-50)" : "var(--sf)",
                          flexWrap: "wrap",
                          alignItems: "flex-start",
                        }}
                      >
                        <video
                          src={stg ? stg.previewUrl : item.objectUrl}
                          controls
                          playsInline
                          preload="metadata"
                          style={{
                            width: 112,
                            height: 156,
                            borderRadius: 10,
                            background: "#0f172a",
                            objectFit: "contain",
                            flex: "none",
                          }}
                        />

                        <div className="col" style={{ gap: 6, flex: 1, minWidth: 220 }}>
                          <div className="row" style={{ justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                            <div style={{ fontWeight: 700, wordBreak: "break-word", fontSize: 14.5 }}>
                              {item.file.name}
                            </div>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ width: 32, height: 32, flex: "none" }}
                              disabled={item.status === "uploading"}
                              title={item.status === "preparing" ? "Cancel & delete temp" : "Remove"}
                              aria-label={`${item.status === "preparing" ? "Cancel" : "Remove"} ${item.file.name}`}
                              onClick={() => void removeQueueItem(item.id)}
                            >
                              <Icon name="close" size={16} />
                            </button>
                          </div>

                          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                            <span className="pill nt" style={{ height: 24, fontSize: 12.5 }}>
                              {item.sizeMb.toFixed(2)} MB
                            </span>
                            <span className="pill nt" style={{ height: 24, fontSize: 12.5 }}>
                              {formatDuration(stg?.durationSeconds ?? item.durationSeconds)}
                            </span>
                            <span className="pill nt" style={{ height: 24, fontSize: 12.5 }}>
                              {(stg?.width ?? item.width) && (stg?.height ?? item.height)
                                ? `${stg?.width ?? item.width}×${stg?.height ?? item.height}`
                                : "res —"}
                            </span>
                            {isLandscape && (
                              <span className="pill wa" style={{ height: 24, fontSize: 12.5 }}>
                                Landscape
                              </span>
                            )}
                            {alreadyHq && item.status === "pending" && (
                              <span className="pill ok" style={{ height: 24, fontSize: 12.5 }}>
                                Already -hq2 (compress OFF)
                              </span>
                            )}
                            {item.status === "preparing" && (
                              <span className="pill in" style={{ height: 24, fontSize: 12.5 }}>
                                {item.progressLabel ?? "Preparing…"}
                              </span>
                            )}
                            {item.status === "uploading" && <span className="pill in" style={{ height: 24, fontSize: 12.5 }}>Uploading to R2…</span>}
                            {item.status === "ready" && !overLimit && (
                              <span className="pill ok" style={{ height: 24, fontSize: 12.5 }}>
                                Ready: {stg!.finalMb.toFixed(2)} MB {stg!.wasCompressed ? `(${stg!.savedPercent}% saved)` : "(original)"}
                              </span>
                            )}
                            {overLimit && (
                              <span className="pill er" style={{ height: 24, fontSize: 12.5 }}>
                                Over {limitMb} MB limit ({stg!.finalMb.toFixed(2)} MB)
                              </span>
                            )}
                          </div>

                          {item.status === "pending" && (
                            <div className="row sm" style={{ gap: 8, marginTop: 2 }}>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={item.compress}
                                aria-label={`Compress ${item.file.name}`}
                                disabled={Boolean(busyText)}
                                className={`sw ${item.compress ? "on" : ""}`}
                                style={{ transform: "scale(0.78)", transformOrigin: "left center" }}
                                onClick={() => updateItem(item.id, { compress: !item.compress })}
                              />
                              <span
                                className="mut"
                                style={{ marginLeft: -8, cursor: "pointer" }}
                                onClick={() => !busyText && updateItem(item.id, { compress: !item.compress })}
                              >
                                {item.compress ? "Compress ON (full length)" : "Compress OFF (direct original)"}
                              </span>
                            </div>
                          )}

                          {item.status === "preparing" && (
                            <div
                              style={{
                                width: "100%",
                                height: 7,
                                borderRadius: 999,
                                background: "var(--bd)",
                                overflow: "hidden",
                                marginTop: 2,
                              }}
                            >
                              <div
                                style={{
                                  width: `${Math.max(4, item.progressPct ?? 0)}%`,
                                  height: "100%",
                                  borderRadius: 999,
                                  background: "var(--p)",
                                  transition: "width .3s ease",
                                }}
                              />
                            </div>
                          )}

                          {item.error && (
                            <div className="alert er" style={{ padding: "6px 10px", fontSize: 13 }}>
                              {item.error}
                            </div>
                          )}
                          {overLimit && (
                            <div className="alert er" style={{ padding: "6px 10px", fontSize: 13 }}>
                              Final size exceeds {limitMb} MB Settings limit. Remove this item, re-add with Compress ON, or raise the limit in Settings.
                            </div>
                          )}

                          <div className="row" style={{ gap: 8, marginTop: 4, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${stg ? "btn-p" : "btn-s"}`}
                              style={{ height: 34, padding: "0 12px", fontSize: 13 }}
                              onClick={() => setInspectItem(item)}
                            >
                              <Icon name="eye" size={15} />
                              {stg?.wasCompressed ? "Compare clarity (Original vs Compressed)" : "Open large preview"}
                            </button>
                            {stg && (
                              <a
                                href={stg.previewUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-g btn-sm"
                                style={{ height: 34, fontSize: 13 }}
                              >
                                Open in new tab ↗
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Step 1 / Step 2 Sticky Action Row */}
                  <div
                    className="row"
                    style={{
                      gap: 10,
                      flexWrap: "wrap",
                      justifyContent: "flex-end",
                      paddingTop: 10,
                      borderTop: "1px solid var(--bd)",
                    }}
                  >
                    {pendingCount > 0 && (
                      <button
                        type="button"
                        className="btn btn-s"
                        disabled={Boolean(busyText)}
                        onClick={() => void handlePrepareAll()}
                      >
                        1. Prepare &amp; check size ({pendingCount})
                      </button>
                    )}
                    {readyValidItems.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-p"
                        disabled={Boolean(busyText)}
                        onClick={() => void handleCommitReady()}
                      >
                        2. Confirm &amp; Upload to R2 ({readyValidItems.length} · {totalReadyMb.toFixed(2)} MB)
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "video" && (
            <div className="col" style={{ gap: 10 }}>
              <div className="h3">Current profile videos ({videos.length})</div>
              {videos.length === 0 ? (
                <p className="mut sm">No profile videos yet.</p>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
                  {videos.map((url, i) => (
                    <div key={`${url}-${i}`} className="card col" style={{ padding: 10, gap: 8 }}>
                      <div className="row" style={{ justifyContent: "space-between", gap: 6 }}>
                        <span className={`pill ${i === 0 ? "ok" : "nt"}`} style={{ height: 24, fontSize: 12.5 }}>
                          {i === 0 ? "#1 Plays first" : `#${i + 1}`}
                        </span>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 32, height: 32, color: "var(--er)" }}
                          disabled={Boolean(busyText)}
                          aria-label={`Delete video ${i + 1}`}
                          onClick={() => setConfirmDelete({ kind: "video", index: i })}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                      <video
                        src={fileUrl(url)}
                        controls
                        playsInline
                        preload="metadata"
                        style={{
                          width: "100%",
                          aspectRatio: "9 / 14",
                          maxHeight: 280,
                          borderRadius: 12,
                          background: "#0f172a",
                          objectFit: "contain",
                        }}
                      />
                      <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                        {i > 0 && (
                          <button
                            type="button"
                            className="btn btn-p btn-sm"
                            style={{ height: 34, padding: "0 10px", fontSize: 13 }}
                            disabled={Boolean(busyText)}
                            onClick={() => {
                              const next = [url, ...videos.filter((_, idx) => idx !== i)];
                              void reorderVideos(next);
                            }}
                          >
                            Make first
                          </button>
                        )}
                        {i > 0 && (
                          <button
                            type="button"
                            className="btn btn-s btn-sm"
                            style={{ height: 34, padding: "0 10px", fontSize: 13 }}
                            disabled={Boolean(busyText)}
                            onClick={() => {
                              const next = [...videos];
                              [next[i - 1], next[i]] = [next[i], next[i - 1]];
                              void reorderVideos(next);
                            }}
                          >
                            ←
                          </button>
                        )}
                        {i < videos.length - 1 && (
                          <button
                            type="button"
                            className="btn btn-s btn-sm"
                            style={{ height: 34, padding: "0 10px", fontSize: 13 }}
                            disabled={Boolean(busyText)}
                            onClick={() => {
                              const next = [...videos];
                              [next[i], next[i + 1]] = [next[i + 1], next[i]];
                              void reorderVideos(next);
                            }}
                          >
                            →
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "preview" && (
            <div className="col" style={{ gap: 10 }}>
              <div className="h3">Current preview video</div>
              {!partner.previewUrl ? (
                <p className="mut sm">No preview video uploaded yet.</p>
              ) : (
                <div className="card col" style={{ padding: 12, gap: 10, maxWidth: 260 }}>
                  <video
                    src={fileUrl(partner.previewUrl)}
                    controls
                    playsInline
                    preload="metadata"
                    style={{
                      width: "100%",
                      aspectRatio: "9 / 14",
                      maxHeight: 300,
                      borderRadius: 12,
                      background: "#0f172a",
                      objectFit: "contain",
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-d btn-sm"
                    disabled={Boolean(busyText)}
                    onClick={() => setConfirmDelete({ kind: "preview" })}
                  >
                    Delete preview video
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === "reel" && (
            <div className="col" style={{ gap: 10 }}>
              <div className="h3">Current reels ({reels.length})</div>
              {reels.length === 0 ? (
                <p className="mut sm">No reels uploaded yet.</p>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
                  {reels.map((url, i) => (
                    <div key={`${url}-${i}`} className="card col" style={{ padding: 10, gap: 8 }}>
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <span className="pill nt" style={{ height: 24, fontSize: 12.5 }}>Reel #{i + 1}</span>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 32, height: 32, color: "var(--er)" }}
                          disabled={Boolean(busyText)}
                          aria-label={`Delete reel ${i + 1}`}
                          onClick={() => setConfirmDelete({ kind: "reel", index: i })}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                      <video
                        src={fileUrl(url)}
                        controls
                        playsInline
                        preload="metadata"
                        style={{
                          width: "100%",
                          aspectRatio: "9 / 14",
                          maxHeight: 280,
                          borderRadius: 12,
                          background: "#0f172a",
                          objectFit: "contain",
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "photos" && (
            <div className="col" style={{ gap: 16 }}>
              <div className="card" style={{ padding: 16 }}>
                <div className="h3" style={{ marginBottom: 8 }}>Profile photo (Avatar)</div>
                <div className="row" style={{ gap: 16, flexWrap: "wrap", alignItems: "center" }}>
                  {partner.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote image
                    <img
                      src={fileUrl(partner.avatarUrl)}
                      alt={partner.name}
                      style={{ width: 88, height: 88, borderRadius: 14, objectFit: "cover", border: "1px solid var(--bd)" }}
                    />
                  ) : (
                    <span className="av lg sq">No</span>
                  )}
                  <input
                    className="input"
                    style={{ maxWidth: 320, paddingTop: 10 }}
                    type="file"
                    accept="image/*"
                    disabled={Boolean(busyText)}
                    onChange={(e) => {
                      const files = [...(e.target.files ?? [])];
                      void uploadPhoto("avatar", files);
                      e.target.value = "";
                    }}
                  />
                </div>
              </div>

              <div className="card" style={{ padding: 16 }}>
                <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                  <div className="h3">Gallery images ({assets.length}/{GALLERY_MAX}, min {GALLERY_MIN})</div>
                  {assets.length < GALLERY_MAX && (
                    <label className="btn btn-p btn-sm" style={{ cursor: "pointer" }}>
                      + Add gallery image(s)
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        disabled={Boolean(busyText)}
                        onChange={(e) => {
                          const files = [...(e.target.files ?? [])].slice(0, GALLERY_MAX - assets.length);
                          void uploadPhoto("asset", files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
                {assets.length === 0 ? (
                  <p className="mut sm">No gallery images yet.</p>
                ) : (
                  <div className="up-tiles">
                    {assets.map((url, i) => (
                      <div key={`${url}-${i}`} className="pic">
                        <div className="tile">
                          {/* eslint-disable-next-line @next/next/no-img-element -- remote image */}
                          <img src={fileUrl(url)} alt={`Gallery ${i + 1}`} loading="lazy" />
                          <span className="dz-badge">{i + 1}</span>
                        </div>
                        {assets.length > GALLERY_MIN && (
                          <button
                            type="button"
                            className="icon-btn pic-x"
                            disabled={Boolean(busyText)}
                            aria-label={`Remove gallery image ${i + 1}`}
                            onClick={() => setConfirmDelete({ kind: "asset", index: i })}
                          >
                            <Icon name="close" size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {confirmDelete && (
        <Dialog title="Delete this file?" onClose={() => setConfirmDelete(null)}>
          <p className="desc">This removes it from the partner profile and deletes it from Cloudflare R2 permanently.</p>
          <div className="modal-f">
            <button type="button" className="btn btn-s" onClick={() => setConfirmDelete(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-dp" onClick={executeDelete}>
              Yes, delete
            </button>
          </div>
        </Dialog>
      )}

      {inspectItem && (
        <div className="modal-bg" style={{ zIndex: 70 }} onClick={() => setInspectItem(null)}>
          <div
            className="modal wide"
            style={{ maxWidth: inspectItem.staged?.wasCompressed ? 920 : 540 }}
            role="dialog"
            aria-modal="true"
            aria-label={`Preview ${inspectItem.file.name}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ wordBreak: "break-word" }}>{inspectItem.file.name}</h2>
            <p className="desc">
              {inspectItem.staged?.wasCompressed
                ? "Side-by-side check: Original vs Compressed video clarity before uploading to R2."
                : "Large video preview before uploading to R2."}
            </p>
            <button
              type="button"
              className="icon-btn modal-x"
              onClick={() => setInspectItem(null)}
              aria-label="Close preview"
            >
              <Icon name="close" />
            </button>

            <div className="modal-b">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: inspectItem.staged?.wasCompressed ? "repeat(auto-fit, minmax(280px, 1fr))" : "1fr",
                  gap: 16,
                }}
              >
                <div className="col" style={{ gap: 8 }}>
                  <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <span className="pill nt">Original</span>
                    <span className="sm mut">
                      {inspectItem.sizeMb.toFixed(2)} MB · {formatDuration(inspectItem.durationSeconds)} ·{" "}
                      {inspectItem.width && inspectItem.height ? `${inspectItem.width}×${inspectItem.height}` : "—"}
                    </span>
                  </div>
                  <video
                    src={inspectItem.objectUrl}
                    controls
                    playsInline
                    style={{ width: "100%", maxHeight: "60vh", borderRadius: 12, background: "#0f172a", objectFit: "contain" }}
                  />
                </div>

                {inspectItem.staged?.wasCompressed && (
                  <div className="col" style={{ gap: 8 }}>
                    <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                      <span className="pill ok">Compressed ({inspectItem.staged.savedPercent}% saved)</span>
                      <span className="sm mut">
                        {inspectItem.staged.finalMb.toFixed(2)} MB · {formatDuration(inspectItem.staged.durationSeconds)} ·{" "}
                        {inspectItem.staged.width && inspectItem.staged.height
                          ? `${inspectItem.staged.width}×${inspectItem.staged.height}`
                          : "—"}
                      </span>
                    </div>
                    <video
                      src={inspectItem.staged.previewUrl}
                      controls
                      playsInline
                      style={{ width: "100%", maxHeight: "60vh", borderRadius: 12, background: "#0f172a", objectFit: "contain" }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="modal-f">
              {inspectItem.staged && (
                <a
                  href={inspectItem.staged.previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-s"
                >
                  Open in new tab ↗
                </a>
              )}
              <button type="button" className="btn btn-p" onClick={() => setInspectItem(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
