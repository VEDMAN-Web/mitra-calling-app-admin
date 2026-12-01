"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import Modal from "@/components/Modal";
import type { Partner, VerificationStatus } from "@/lib/types";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "";
const LIMIT = 20;

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-fuchsia-500 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500";

const statusLabels: Record<VerificationStatus, string> = {
  not_submitted: "Not submitted",
  in_review: "In review",
  approved: "Approved",
  rejected: "Rejected",
};

const statusStyles: Record<VerificationStatus, string> = {
  not_submitted: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  in_review: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  approved: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  rejected: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
};

function fileUrl(path?: string) {
  if (!path) return undefined;
  return `${BACKEND_URL}${path}`;
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function PartnersPage() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | VerificationStatus>("");
  const [vipOnly, setVipOnly] = useState(false);
  const [onlineOnly, setOnlineOnly] = useState(false);

  const [actioningId, setActioningId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [modalPartner, setModalPartner] = useState<Partner | "new" | null>(null);

  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("status");
    if (status && status in statusLabels) {
      setStatusFilter(status as VerificationStatus);
    }
  }, []);

  async function loadPartners() {
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (search) params.set("search", search);
    if (statusFilter) params.set("verificationStatus", statusFilter);
    if (vipOnly) params.set("isVip", "true");
    if (onlineOnly) params.set("isOnline", "true");

    const res = await fetch(`/api/admin/partners?${params}`);
    if (!res.ok) {
      setError("Failed to load partners");
      setLoading(false);
      return;
    }
    const data = await res.json();
    setPartners(data.partners ?? data.data ?? []);
    setTotal(typeof data.total === "number" ? data.total : null);
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount/filter-change
    loadPartners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, statusFilter, vipOnly, onlineOnly]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function handleApprove(id: string) {
    setActioningId(id);
    await fetch(`/api/admin/partners/${id}/approve`, { method: "POST" });
    setActioningId(null);
    await loadPartners();
  }

  async function handleReject(id: string) {
    setActioningId(id);
    await fetch(`/api/admin/partners/${id}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: rejectReason }),
    });
    setActioningId(null);
    setRejectingId(null);
    setRejectReason("");
    await loadPartners();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this partner? This cannot be undone.")) return;
    setActioningId(id);
    await fetch(`/api/admin/partners/${id}`, { method: "DELETE" });
    setActioningId(null);
    await loadPartners();
  }

  const totalPages = total !== null ? Math.max(1, Math.ceil(total / LIMIT)) : null;
  const hasNextPage = totalPages !== null ? page < totalPages : partners.length === LIMIT;

  return (
    <AdminShell>
      <>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Partners</h2>
            {!loading && !error && (
              <p className="text-sm text-slate-500 dark:text-slate-400">{total ?? partners.length} total</p>
            )}
          </div>
          <button
            onClick={() => setModalPartner("new")}
            className="flex items-center gap-1.5 rounded-lg bg-fuchsia-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-fuchsia-700"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10 3a1 1 0 0 1 1 1v5h5a1 1 0 1 1 0 2h-5v5a1 1 0 1 1-2 0v-5H4a1 1 0 1 1 0-2h5V4a1 1 0 0 1 1-1Z" />
            </svg>
            Add partner
          </button>
        </div>

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 min-w-[220px]">
            <input
              type="text"
              placeholder="Search by name, phone or email…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className={inputClass}
            />
          </form>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value as "" | VerificationStatus);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-fuchsia-500 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All statuses</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setPage(1);
              setVipOnly((v) => !v);
            }}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              vipOnly
                ? "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 dark:border-fuchsia-800 dark:bg-fuchsia-950/40 dark:text-fuchsia-300"
                : "border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            VIP only
          </button>

          <button
            type="button"
            onClick={() => {
              setPage(1);
              setOnlineOnly((v) => !v);
            }}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              onlineOnly
                ? "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 dark:border-fuchsia-800 dark:bg-fuchsia-950/40 dark:text-fuchsia-300"
                : "border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            Online only
          </button>
        </div>

        {loading && (
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900">
            <svg className="h-5 w-5 animate-spin text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.37 0 0 5.37 0 12h4Z" />
            </svg>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {!loading && !error && partners.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-700 dark:bg-slate-900">
            <svg className="mb-3 h-8 w-8 text-slate-300 dark:text-slate-600" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z"
                clipRule="evenodd"
              />
            </svg>
            <p className="text-sm text-slate-500 dark:text-slate-400">No partners match these filters.</p>
          </div>
        )}

        <div className="space-y-4">
          {partners.map((partner) => (
            <div
              key={partner._id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  {partner.avatarUrl ? (
                    <img
                      src={fileUrl(partner.avatarUrl)}
                      alt={partner.name}
                      className="h-11 w-11 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-fuchsia-100 text-sm font-semibold text-fuchsia-700 dark:bg-fuchsia-950/50 dark:text-fuchsia-300">
                      {initials(partner.name)}
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-900 dark:text-white">
                        {partner.name}{" "}
                        {partner.age ? <span className="text-slate-400 dark:text-slate-500">· {partner.age}</span> : ""}
                      </p>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[partner.verificationStatus]}`}>
                        {statusLabels[partner.verificationStatus]}
                      </span>
                      {partner.isVip && (
                        <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                          VIP
                        </span>
                      )}
                      {partner.isOnline && (
                        <span className="flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900/40 dark:text-green-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-green-600" /> Online
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{partner.phone || partner.email}</p>
                    {partner.languages?.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {partner.languages.map((lang) => (
                          <span
                            key={lang}
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {lang}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                {partner.createdAt && (
                  <p className="shrink-0 text-xs text-slate-400 dark:text-slate-500">
                    {new Date(partner.createdAt).toLocaleString()}
                  </p>
                )}
              </div>

              {partner.bio && (
                <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{partner.bio}</p>
              )}
              {partner.rejectionReason && (
                <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
                  Rejected: {partner.rejectionReason}
                </p>
              )}

              {(partner.idDocument?.imageUrl || partner.selfieImageUrl) && (
                <div className="mt-4 flex gap-3">
                  {partner.idDocument?.imageUrl && (
                    <a href={fileUrl(partner.idDocument.imageUrl)} target="_blank" rel="noreferrer" className="group">
                      <img
                        src={fileUrl(partner.idDocument.imageUrl)}
                        alt={`${partner.idDocument.type} document`}
                        className="h-28 w-28 rounded-lg border border-slate-200 object-cover transition-opacity group-hover:opacity-90 dark:border-slate-700"
                      />
                      <p className="mt-1 text-center text-xs text-slate-400 dark:text-slate-500">ID document</p>
                    </a>
                  )}
                  {partner.selfieImageUrl && (
                    <a href={fileUrl(partner.selfieImageUrl)} target="_blank" rel="noreferrer" className="group">
                      <img
                        src={fileUrl(partner.selfieImageUrl)}
                        alt="Selfie"
                        className="h-28 w-28 rounded-lg border border-slate-200 object-cover transition-opacity group-hover:opacity-90 dark:border-slate-700"
                      />
                      <p className="mt-1 text-center text-xs text-slate-400 dark:text-slate-500">Selfie</p>
                    </a>
                  )}
                </div>
              )}

              {rejectingId === partner._id ? (
                <div className="mt-4 flex gap-2">
                  <input
                    type="text"
                    placeholder="Rejection reason"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className={`flex-1 ${inputClass}`}
                    autoFocus
                  />
                  <button
                    onClick={() => handleReject(partner._id)}
                    disabled={actioningId === partner._id}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                  >
                    Confirm reject
                  </button>
                  <button
                    onClick={() => {
                      setRejectingId(null);
                      setRejectReason("");
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2">
                  {partner.verificationStatus === "in_review" && (
                    <>
                      <button
                        onClick={() => handleApprove(partner._id)}
                        disabled={actioningId === partner._id}
                        className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-50"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path
                            fillRule="evenodd"
                            d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                            clipRule="evenodd"
                          />
                        </svg>
                        Approve
                      </button>
                      <button
                        onClick={() => setRejectingId(partner._id)}
                        disabled={actioningId === partner._id}
                        className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                        </svg>
                        Reject
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setModalPartner(partner)}
                    disabled={actioningId === partner._id}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(partner._id)}
                    disabled={actioningId === partner._id}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {!loading && !error && partners.length > 0 && (
          <div className="mt-6 flex items-center justify-between">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Previous
            </button>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              Page {page}
              {totalPages !== null ? ` of ${totalPages}` : ""}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={!hasNextPage}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Next
            </button>
          </div>
        )}

        {modalPartner && (
          <PartnerFormModal
            partner={modalPartner === "new" ? null : modalPartner}
            onClose={() => setModalPartner(null)}
            onSaved={() => {
              setModalPartner(null);
              loadPartners();
            }}
          />
        )}
      </>
    </AdminShell>
  );
}

function PartnerFormModal({
  partner,
  onClose,
  onSaved,
}: {
  partner: Partner | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(partner?.name ?? "");
  const [phone, setPhone] = useState(partner?.phone ?? "");
  const [email, setEmail] = useState(partner?.email ?? "");
  const [age, setAge] = useState(partner?.age ? String(partner.age) : "");
  const [languages, setLanguages] = useState(partner?.languages?.join(", ") ?? "");
  const [bio, setBio] = useState(partner?.bio ?? "");
  const [isVip, setIsVip] = useState(partner?.isVip ?? false);
  const [isOnline, setIsOnline] = useState(partner?.isOnline ?? false);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [assets, setAssets] = useState<File[]>([]);
  const [previewVideo, setPreviewVideo] = useState<File | null>(null);
  const [videos, setVideos] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const fd = new FormData();
    fd.append("name", name);
    if (phone) fd.append("phone", phone);
    if (email) fd.append("email", email);
    if (age) fd.append("age", age);
    languages
      .split(",")
      .map((lang) => lang.trim())
      .filter(Boolean)
      .forEach((lang) => fd.append("languages", lang));
    if (bio) fd.append("bio", bio);
    fd.append("isVip", String(isVip));
    if (partner) fd.append("isOnline", String(isOnline));
    if (avatar) fd.append("avatar", avatar);
    assets.forEach((file) => fd.append("assets", file));
    if (previewVideo) fd.append("previewVideo", previewVideo);
    videos.forEach((file) => fd.append("videos", file));

    const res = await fetch(partner ? `/api/admin/partners/${partner._id}` : "/api/admin/partners", {
      method: partner ? "PATCH" : "POST",
      body: fd,
    });

    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.message ?? "Something went wrong");
      return;
    }
    onSaved();
  }

  return (
    <Modal title={partner ? "Edit partner" : "Add partner"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} autoFocus />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Age</label>
            <input type="number" value={age} onChange={(e) => setAge(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Languages</label>
            <input
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              placeholder="Hindi, English"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Bio</label>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className={inputClass} />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">Avatar</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setAvatar(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200 dark:text-slate-400 dark:file:bg-slate-800 dark:file:text-slate-200 dark:hover:file:bg-slate-700"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Gallery images {partner?.assets?.length ? `(${partner.assets.length} existing)` : ""}
          </label>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setAssets(Array.from(e.target.files ?? []).slice(0, 5))}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200 dark:text-slate-400 dark:file:bg-slate-800 dark:file:text-slate-200 dark:hover:file:bg-slate-700"
          />
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Up to 5 images. Selecting new files replaces the previous selection.</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Preview video {partner?.previewVideo ? "(existing)" : ""}
            </label>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => setPreviewVideo(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200 dark:text-slate-400 dark:file:bg-slate-800 dark:file:text-slate-200 dark:hover:file:bg-slate-700"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Profile videos {partner?.videos?.length ? `(${partner.videos.length} existing)` : ""}
            </label>
            <input
              type="file"
              accept="video/*"
              multiple
              onChange={(e) => setVideos(Array.from(e.target.files ?? []).slice(0, 3))}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200 dark:text-slate-400 dark:file:bg-slate-800 dark:file:text-slate-200 dark:hover:file:bg-slate-700"
            />
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Up to 3 videos.</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isVip}
              onChange={(e) => setIsVip(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-fuchsia-600 focus:ring-fuchsia-500 dark:border-slate-600 dark:bg-slate-800"
            />
            VIP
          </label>
          {partner && (
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isOnline}
                onChange={(e) => setIsOnline(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-fuchsia-600 focus:ring-fuchsia-500 dark:border-slate-600 dark:bg-slate-800"
              />
              Online
            </label>
          )}
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !name}
            className="rounded-lg bg-fuchsia-600 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-fuchsia-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
