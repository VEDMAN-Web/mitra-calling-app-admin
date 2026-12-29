"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/AdminShell";
import DeleteGirlDialog from "@/components/DeleteGirlDialog";
import ImportCsvDialog from "@/components/ImportCsvDialog";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { ALL_PARTNERS, fetchAll, FILES_TOTAL, filesReady } from "@/lib/profile";
import { SHOW_SAMPLE, sampleProfiles } from "@/lib/sample";
import type { Partner, PartnerWalletSummary, PartnerWalletTx } from "@/lib/types";

function formatInr(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const tints = ["#4F46E5", "#0E7490", "#7C3AED", "#0F766E", "#B45309", "#1D4ED8", "#BE185D", "#334155"];
const filters = [
  ["all", "All"],
  ["done", "Complete"],
  ["draft", "Not finished"],
] as const;
type Filter = (typeof filters)[number][0];

const PER_PAGE = 10;

const stateOf = (p: Partner): Filter => (filesReady(p) === FILES_TOTAL ? "done" : "draft");

export default function ProfilesPage() {
  const [data, setData] = useState<{ list: Partner[]; sample: boolean } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<Partner | null>(null);
  const [importing, setImporting] = useState(false);
  const [walletPartner, setWalletPartner] = useState<Partner | null>(null);
  const [walletData, setWalletData] = useState<{ wallet: PartnerWalletSummary; transactions: PartnerWalletTx[] } | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [adjRupees, setAdjRupees] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjBusy, setAdjBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    const list = await fetchAll(ALL_PARTNERS);
    if (!list) {
      setLoadError(true);
      return;
    }
    const sample = list.length === 0 && SHOW_SAMPLE;
    setData({ list: sample ? sampleProfiles() : list, sample });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  // Next.js keeps hidden pages in memory, so close popups when leaving.
  useLayoutEffect(() => {
    return () => {
      setDeleting(null);
      setImporting(false);
      setWalletPartner(null);
      setToast(null);
    };
  }, []);
  const hideToast = useCallback(() => setToast(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);
  const closeImport = useCallback(() => setImporting(false), []);
  const importDone = useCallback(
    (created: number) => {
      setImporting(false);
      if (created > 0) {
        setToast(`${created} girl${created === 1 ? "" : "s"} imported.`);
        load();
      }
    },
    [load],
  );

  async function remove() {
    const girl = deleting;
    if (!girl) return;
    if (data?.sample) {
      setDeleting(null);
      setToast("Sample profile: nothing was deleted.");
      return;
    }
    const res = await adminFetch(`/api/admin/partners/${girl._id}`, { method: "DELETE" }).catch(() => null);
    setDeleting(null);
    if (!res?.ok) {
      setToast("Could not delete her. Try again.");
      return;
    }
    setData((d) => d && { ...d, list: d.list.filter((p) => p._id !== girl._id) });
    setToast(`${girl.name} was deleted.`);
  }

  async function openWallet(partner: Partner) {
    if (data?.sample) {
      setToast("Sample profile: wallet is not available.");
      return;
    }
    setWalletPartner(partner);
    setWalletData(null);
    setAdjRupees("");
    setAdjReason("");
    setWalletLoading(true);
    const res = await adminFetch(`/api/admin/partners/${partner._id}/wallet?limit=20`).catch(() => null);
    setWalletLoading(false);
    if (!res?.ok) {
      setToast("Could not load wallet details.");
      return;
    }
    const body = (await res.json()) as { wallet: PartnerWalletSummary; transactions: PartnerWalletTx[] };
    setWalletData(body);
  }

  async function submitAdjustment() {
    if (!walletPartner) return;
    const rupees = Number(adjRupees);
    const amountPaise = Math.round(rupees * 100);
    if (!Number.isFinite(rupees) || amountPaise === 0) {
      setToast("Enter a non-zero rupee amount (e.g. 50 or -50).");
      return;
    }
    if (!adjReason.trim()) {
      setToast("Enter a reason for the balance adjustment.");
      return;
    }
    setAdjBusy(true);
    const res = await adminFetch(`/api/admin/partners/${walletPartner._id}/adjustment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amountPaise, reason: adjReason.trim() }),
    }).catch(() => null);
    setAdjBusy(false);

    if (!res?.ok) {
      const errBody = res ? ((await res.json().catch(() => null)) as { message?: string } | null) : null;
      setToast(errBody?.message ?? "Could not save adjustment.");
      return;
    }
    setToast("Balance adjustment saved.");
    openWallet(walletPartner);
    load();
  }

  const rows =
    data?.list.filter(
      (p) => (filter === "all" || stateOf(p) === filter) && p.name.toLowerCase().includes(search.trim().toLowerCase()),
    ) ?? [];
  const doneCount = data?.list.filter((p) => stateOf(p) === "done").length ?? 0;
  const counts: Record<Filter, number | undefined> = {
    all: data?.list.length,
    done: data ? doneCount : undefined,
    draft: data ? data.list.length - doneCount : undefined,
  };
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const current = Math.min(page, pages);
  const pageRows = rows.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Profiles</h1>
            <p className="desc">
              Every girl that users see in the app. A profile is complete when she has a profile photo, a preview video, at
              least 3 gallery images and at least 1 profile video. Reels are optional.
            </p>
          </div>
          <div className="ph-act">
            <button type="button" className="btn btn-s" onClick={() => setImporting(true)}>
              Import CSV
            </button>
            <Link href="/profiles/editor" className="btn btn-p" style={{ color: "#fff" }}>
              Add a profile
            </Link>
          </div>
        </header>

        {data?.sample && <div className="alert in">There is no profile yet. These are sample profiles to show the design.</div>}

        {loadError && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load the profiles.
            <button type="button" className="btn btn-s btn-sm" onClick={load}>
              Try again
            </button>
          </div>
        )}

        <section className="card flush">
          <div className="row" style={{ flexWrap: "wrap", justifyContent: "space-between", gap: 12, padding: "8px 16px 16px" }}>
            <div className="seg" role="tablist" aria-label="Filter">
              {filters.map(([key, label]) => (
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
                  {counts[key] !== undefined && ` · ${counts[key]}`}
                </button>
              ))}
            </div>
            <label className="ig search">
              <Icon name="search" />
              <input
                type="search"
                placeholder="Search by name"
                aria-label="Search profiles"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
          <div className="tscroll" style={{ borderTop: "1px solid var(--bd)" }}>
            <table className="table profiles">
              <thead>
                <tr>
                  <th>Profile</th>
                  <th>Files ready</th>
                  <th>Status</th>
                  <th className="r">Balance</th>
                  <th className="act">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {!loadError &&
                  !data &&
                  [0, 1, 2, 3, 4].map((i) => (
                    <tr key={i} aria-hidden="true">
                      <td>
                        <span className="who">
                          <Sk w={48} h={48} r={12} />
                          <span className="col" style={{ gap: 8 }}>
                            <Sk w={110} />
                            <Sk w={80} h={12} />
                          </span>
                        </span>
                      </td>
                      <td>
                        <Sk w={140} />
                      </td>
                      <td>
                        <Sk w={120} h={26} r={999} />
                      </td>
                      <td className="r">
                        <Sk w={70} />
                      </td>
                      <td className="act">
                        <Sk w={80} h={40} r={12} />
                      </td>
                    </tr>
                  ))}
                {pageRows.map((p, i) => {
                  const ready = filesReady(p);
                  const missing = FILES_TOTAL - ready;
                  return (
                    <tr key={p._id}>
                      <td>
                        <span className="who">
                          <span className="av sq" style={{ width: 48, height: 48, background: tints[i % tints.length], color: "#fff" }}>
                            {p.name.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="col">
                            <span className="nm">{p.name}</span>
                            <span className="sm mut">
                              {[p.age && `${p.age} years`, p.languages?.join(", ")].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td>
                        <span className="col" style={{ gap: 6, width: 210 }}>
                          <span className="sm num">
                            {ready} of {FILES_TOTAL} needed files
                          </span>
                          <span className="prog">
                            {Array.from({ length: FILES_TOTAL }, (_, k) => (
                              <i key={k} className={k < ready ? "on" : ""} />
                            ))}
                          </span>
                          <span className="sm mut">
                            {[
                              p.previewUrl && "Preview",
                              `${p.videos?.length ?? 0} video${p.videos?.length === 1 ? "" : "s"}`,
                              `${p.reels?.length ?? 0} reel${p.reels?.length === 1 ? "" : "s"}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                      </td>
                      <td>
                        {p.verificationStatus !== "approved" ? (
                          <span className="pill er">
                            <span className="dot" />
                            {p.verificationStatus === "rejected"
                              ? "Rejected: users cannot see her"
                              : p.verificationStatus === "in_review"
                                ? "Waiting for approval: users cannot see her"
                                : "Not approved: users cannot see her"}
                          </span>
                        ) : (
                          <span className={`pill ${missing ? "wa" : "ok"}`}>
                            <span className="dot" />
                            {missing ? `Not finished: ${missing} needed file${missing === 1 ? "" : "s"} missing` : "Complete: all needed files uploaded"}
                          </span>
                        )}
                      </td>
                      <td className="r num">
                        <div className="col" style={{ alignItems: "flex-end" }}>
                          <span style={{ fontWeight: 700 }}>{formatInr(p.wallet?.availablePaise ?? 0)}</span>
                          {(p.wallet?.earnedTodayPaise ?? 0) > 0 && (
                            <span className="sm mut">+{formatInr(p.wallet!.earnedTodayPaise)} today</span>
                          )}
                        </div>
                      </td>
                      <td className="act">
                        <button type="button" className="btn btn-s btn-sm" onClick={() => openWallet(p)}>
                          Wallet
                        </button>{" "}
                        <Link
                          href={`/profiles/editor?id=${p._id}`}
                          className={`btn btn-sm ${missing ? "btn-p" : "btn-s"}`}
                          style={missing ? { color: "#fff" } : { color: "var(--tx)" }}
                        >
                          {missing ? "Finish now" : "Edit"}
                        </Link>{" "}
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ color: "var(--er)", verticalAlign: "middle" }}
                          aria-label={`Delete ${p.name}`}
                          title="Delete"
                          onClick={() => setDeleting(p)}
                        >
                          <Icon name="trash" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data && rows.length === 0 && <p className="mut" style={{ padding: "16px 24px", margin: 0 }}>No profiles here.</p>}
        </section>

        {pages > 1 && (
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              className={`btn btn-sm ${current <= 1 ? "off" : "btn-s"}`}
              disabled={current <= 1}
              onClick={() => setPage(current - 1)}
            >
              Previous
            </button>
            <span className="sm mut">
              Page {current} of {pages} · {rows.length} profiles
            </span>
            <button
              type="button"
              className={`btn btn-sm ${current >= pages ? "off" : "btn-s"}`}
              disabled={current >= pages}
              onClick={() => setPage(current + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
      {importing && <ImportCsvDialog onClose={closeImport} onDone={importDone} />}
      {deleting && <DeleteGirlDialog name={deleting.name} onClose={closeDelete} onConfirm={remove} />}
      {walletPartner && (
        <div className="modal-bg" onClick={() => !adjBusy && setWalletPartner(null)}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-label="Partner wallet" onClick={(e) => e.stopPropagation()}>
            <h2>{walletPartner.name} · Wallet</h2>
            <p className="desc">
              {walletPartner.partnerCode ? `${walletPartner.partnerCode} · ` : ""}Available balance, today&apos;s earnings, and ledger history.
            </p>
            <button
              type="button"
              className="icon-btn modal-x"
              disabled={adjBusy}
              onClick={() => setWalletPartner(null)}
              aria-label="Close"
            >
              <Icon name="close" />
            </button>

            <div className="modal-b">
              {walletLoading && !walletData && <Sk h={84} r={12} />}

              {walletData && (
                <>
                  <div className="g3" style={{ gap: 12 }}>
                    <div className="fact">
                      <span className="k">Available to withdraw</span>
                      <span className="v">{formatInr(walletData.wallet.availablePaise)}</span>
                    </div>
                    <div className="fact">
                      <span className="k">Earned today</span>
                      <span className="v">{formatInr(walletData.wallet.earnedTodayPaise)}</span>
                    </div>
                    <div className="fact">
                      <span className="k">Pending payout</span>
                      <span className="v">{formatInr(walletData.wallet.pendingPaise)}</span>
                    </div>
                  </div>

                  <div className="card" style={{ padding: 16 }}>
                    <div className="h3">Adjust balance</div>
                    <p className="sm mut" style={{ margin: "4px 0 10px" }}>
                      Enter positive or negative rupees (e.g. 50 or -50) with a reason.
                    </p>
                    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                      <input
                        className="input"
                        style={{ width: 130, height: 44 }}
                        type="number"
                        step="0.01"
                        placeholder="₹ amount"
                        value={adjRupees}
                        onChange={(e) => setAdjRupees(e.target.value)}
                      />
                      <input
                        className="input"
                        style={{ flex: 1, minWidth: 180, height: 44 }}
                        placeholder="Reason (e.g. Bonus / correction)"
                        value={adjReason}
                        onChange={(e) => setAdjReason(e.target.value)}
                      />
                      <button type="button" className="btn btn-p btn-sm" disabled={adjBusy} onClick={submitAdjustment}>
                        {adjBusy ? "Saving…" : "Apply"}
                      </button>
                    </div>
                  </div>

                  <div className="tscroll" style={{ maxHeight: 260, border: "1px solid var(--bd)", borderRadius: "var(--r)" }}>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>When</th>
                          <th>Details</th>
                          <th className="r">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {walletData.transactions.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="mut">No transactions yet.</td>
                          </tr>
                        ) : (
                          walletData.transactions.map((tx) => (
                            <tr key={tx.id}>
                              <td className="sm num" style={{ whiteSpace: "nowrap" }}>{dateTime(tx.createdAt)}</td>
                              <td className="sm">{tx.label}</td>
                              <td
                                className="r num"
                                style={{ fontWeight: 600, color: tx.amountPaise >= 0 ? "var(--ok)" : "var(--er)" }}
                              >
                                {tx.amountPaise >= 0 ? "+" : "-"}
                                {formatInr(Math.abs(tx.amountPaise))}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      <Toast text={toast} onDone={hideToast} />
    </AdminShell>
  );
}
