"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type {
  MaskedPayoutAccount,
  PayoutSettings,
  RevealedPayoutAccount,
  WithdrawalItem,
} from "@/lib/types";

const statuses = [
  ["all", "All"],
  ["requested", "Requested"],
  ["processing", "Processing"],
  ["paid", "Paid"],
  ["rejected", "Rejected"],
] as const;
type Filter = (typeof statuses)[number][0];

const statusPill: Record<WithdrawalItem["status"], { label: string; tone: string }> = {
  requested: { label: "Requested", tone: "wa" },
  processing: { label: "Processing", tone: "in" },
  paid: { label: "Paid", tone: "ok" },
  rejected: { label: "Rejected", tone: "er" },
};

const accountStatusPill: Record<MaskedPayoutAccount["status"], { label: string; tone: string }> = {
  pending: { label: "Pending approval", tone: "wa" },
  approved: { label: "Approved", tone: "ok" },
  rejected: { label: "Rejected", tone: "er" },
};

function formatInr(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function readErrorMessage(res: Response | null, fallback: string) {
  if (!res) return fallback;
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  return body?.message || fallback;
}

export default function WithdrawalsPage() {
  const [settings, setSettings] = useState<PayoutSettings | null>(null);
  const [toggling, setToggling] = useState(false);

  const [items, setItems] = useState<WithdrawalItem[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const [selected, setSelected] = useState<WithdrawalItem | null>(null);
  const [account, setAccount] = useState<MaskedPayoutAccount | null | undefined>(undefined);
  const [revealed, setRevealed] = useState<RevealedPayoutAccount | null>(null);
  const [utr, setUtr] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);

  useLayoutEffect(() => {
    return () => {
      setSelected(null);
      setToast(null);
    };
  }, []);

  const loadSettings = useCallback(async () => {
    const res = await adminFetch("/api/admin/payout-settings").catch(() => null);
    if (!res?.ok) return;
    const data = (await res.json()) as { payoutSettings: PayoutSettings };
    setSettings(data.payoutSettings);
  }, []);

  const loadWithdrawals = useCallback(async (status: Filter) => {
    setLoading(true);
    setLoadError(false);
    try {
      const qs = status === "all" ? "" : `?status=${status}`;
      const res = await adminFetch(`/api/admin/withdrawals${qs}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { requests: WithdrawalItem[] };
      setItems(data.requests);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    loadSettings();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    loadWithdrawals("all");
  }, [loadSettings, loadWithdrawals]);

  // The menu badge follows this list, so it drops as soon as a request is paid or rejected here.
  // Only the "All" and "Requested" tabs show every waiting request; on other tabs the menu asks the server itself.
  const requestedCount =
    items && !loading && (filter === "all" || filter === "requested")
      ? items.filter((r) => r.status === "requested").length
      : undefined;

  async function toggleAutoPayout() {
    if (!settings || toggling) return;
    const next = !settings.autoPayoutEnabled;
    if (next && !settings.razorpayXConfigured) {
      setToast("Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAYX_ACCOUNT_NUMBER on backend first.");
      return;
    }
    setToggling(true);
    const res = await adminFetch("/api/admin/payout-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ autoPayoutEnabled: next }),
    }).catch(() => null);
    setToggling(false);

    if (!res?.ok) {
      setToast(await readErrorMessage(res, "Could not update payout mode."));
      return;
    }
    const data = (await res.json()) as { payoutSettings: PayoutSettings };
    setSettings(data.payoutSettings);
    setToast(next ? "Auto payout (RazorpayX) enabled." : "Manual payout mode enabled.");
  }

  async function openWithdrawal(w: WithdrawalItem) {
    setSelected(w);
    setAccount(undefined);
    setRevealed(null);
    setUtr("");
    setRejectReason("");

    const res = await adminFetch(`/api/admin/partners/${w.partner.id}/payout-account`).catch(() => null);
    if (!res?.ok) {
      setAccount(null);
      return;
    }
    const data = (await res.json()) as { account: MaskedPayoutAccount | null };
    setAccount(data.account);
  }

  async function handleReveal(partnerId: string) {
    const res = await adminFetch(`/api/admin/partners/${partnerId}/payout-account/reveal`, { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      setToast(await readErrorMessage(res, "Could not reveal payout details."));
      return;
    }
    const data = (await res.json()) as RevealedPayoutAccount;
    setRevealed(data);
  }

  async function handleMarkPaid() {
    if (!selected) return;
    if (!utr.trim()) {
      setToast("Enter the bank / GPay UTR reference number.");
      return;
    }
    setActionBusy(true);
    const res = await adminFetch(`/api/admin/withdrawals/${selected.id}/mark-paid`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ utr: utr.trim() }),
    }).catch(() => null);
    setActionBusy(false);

    if (!res?.ok) {
      setToast(await readErrorMessage(res, "Could not mark withdrawal as paid."));
      return;
    }
    setSelected(null);
    setToast("Marked as paid and partner notified.");
    loadWithdrawals(filter);
  }

  async function handleRejectWithdrawal() {
    if (!selected) return;
    if (!rejectReason.trim()) {
      setToast("Enter a reason for rejecting this withdrawal.");
      return;
    }
    setActionBusy(true);
    const res = await adminFetch(`/api/admin/withdrawals/${selected.id}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: rejectReason.trim() }),
    }).catch(() => null);
    setActionBusy(false);

    if (!res?.ok) {
      setToast(await readErrorMessage(res, "Could not reject withdrawal."));
      return;
    }
    setSelected(null);
    setToast("Withdrawal rejected and amount returned to partner wallet.");
    loadWithdrawals(filter);
  }

  async function handlePayViaRazorpay() {
    if (!selected) return;
    setActionBusy(true);
    const res = await adminFetch(`/api/admin/withdrawals/${selected.id}/pay-razorpay`, {
      method: "POST",
    }).catch(() => null);
    setActionBusy(false);

    if (!res?.ok) {
      setToast(await readErrorMessage(res, "RazorpayX payout failed."));
      loadWithdrawals(filter);
      return;
    }
    const data = (await res.json()) as { status: WithdrawalItem["status"] };
    setSelected(null);
    setToast(
      data.status === "paid"
        ? "RazorpayX payout completed."
        : "RazorpayX payout initiated (status: processing)."
    );
    loadWithdrawals(filter);
  }

  function copyText(value: string, label: string) {
    navigator.clipboard?.writeText(value).then(
      () => setToast(`${label} copied.`),
      () => setToast("Copy failed.")
    );
  }

  return (
    <AdminShell withdrawalCount={requestedCount}>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Withdrawals &amp; payouts</h1>
            <p className="desc">
              Send withdrawal payouts manually (GPay / Bank transfer + UTR) or automatically via RazorpayX.
            </p>
          </div>
          <div className="ph-act">
            <button
              type="button"
              className="btn btn-s"
              disabled={loading}
              onClick={() => {
                loadSettings();
                loadWithdrawals(filter);
              }}
            >
              Refresh
            </button>
          </div>
        </header>

        <section className="card">
          <div className="setrow" style={{ padding: 0 }}>
            <div>
              <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                <span className="h3">Payout mode</span>
                {settings && (
                  <span className={`pill ${settings.autoPayoutEnabled ? "ok" : "nt"}`}>
                    <span className="dot" />
                    {settings.autoPayoutEnabled ? "Auto (RazorpayX)" : "Manual (GPay / Bank)"}
                  </span>
                )}
              </div>
              <p className="desc">
                {settings?.autoPayoutEnabled
                  ? "When ON, new partner withdrawals are automatically transferred via RazorpayX."
                  : "When OFF, partners submit requests here; send via GPay/Bank manually and enter the UTR."}
              </p>
              {settings && !settings.razorpayXConfigured && (
                <p className="hint" style={{ color: "var(--wa)", marginTop: 6 }}>
                  RazorpayX is not configured yet on the backend (<code>RAZORPAYX_ACCOUNT_NUMBER</code> missing) — Manual
                  mode is active.
                </p>
              )}
            </div>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(settings?.autoPayoutEnabled)}
                aria-label="Toggle RazorpayX automatic payout"
                className={`sw ${settings?.autoPayoutEnabled ? "on" : ""}`}
                disabled={!settings || toggling}
                onClick={toggleAutoPayout}
              />
            </div>
          </div>
        </section>

        <div className="seg" role="tablist" aria-label="Withdrawal status" style={{ alignSelf: "flex-start" }}>
          {statuses.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={filter === key ? "on" : ""}
              onClick={() => {
                setFilter(key);
                loadWithdrawals(key);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {loadError && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load withdrawal requests.
            <button type="button" className="btn btn-s btn-sm" onClick={() => loadWithdrawals(filter)}>
              Try again
            </button>
          </div>
        )}

        <section className="card flush" aria-busy={loading}>
          <div className="tscroll">
            <table className="table stack s-lg">
              <thead>
                <tr>
                  <th>Requested</th>
                  <th>Partner</th>
                  <th className="r">Amount</th>
                  <th>Pay to</th>
                  <th>Status</th>
                  <th>UTR / Note</th>
                  <th className="act">Action</th>
                </tr>
              </thead>
              <tbody>
                {!items &&
                  !loadError &&
                  [0, 1, 2, 3].map((i) => (
                    <tr key={i} aria-hidden="true">
                      <td><Sk w={110} /></td>
                      <td><Sk w={130} /></td>
                      <td className="r"><Sk w={80} /></td>
                      <td><Sk w={130} /></td>
                      <td><Sk w={90} h={26} r={999} /></td>
                      <td><Sk w={120} /></td>
                      <td className="act"><Sk w={90} h={40} r={12} /></td>
                    </tr>
                  ))}
                {items?.map((w) => {
                  const pill = statusPill[w.status];
                  const note = w.utr
                    ? `UTR: ${w.utr}`
                    : w.rejectReason || w.failureReason || (w.processedAt ? dateTime(w.processedAt) : "—");
                  return (
                    <tr key={w.id} style={loading ? { opacity: 0.6 } : undefined}>
                      <td data-label="Requested" className="num" style={{ whiteSpace: "nowrap" }}>{dateTime(w.requestedAt)}</td>
                      <td data-label="Partner">
                        <div className="col">
                          <span style={{ fontWeight: 600 }}>{w.partner.name ?? "Unknown"}</span>
                          {w.partner.partnerCode && <span className="sm mut">{w.partner.partnerCode}</span>}
                        </div>
                      </td>
                      <td data-label="Amount" className="r num" style={{ fontWeight: 700 }}>{formatInr(w.amountPaise)}</td>
                      <td data-label="Pay to">
                        <div className="col">
                          <span>{w.payTo.maskedTo}</span>
                          <span className="sm mut">{w.payoutMode === "razorpayx" ? "RazorpayX" : "Manual"}</span>
                        </div>
                      </td>
                      <td data-label="Status">
                        <span className={`pill ${pill.tone}`}>
                          <span className="dot" />
                          {pill.label}
                        </span>
                      </td>
                      <td data-label="UTR / Note" className="full sm" style={{ overflowWrap: "anywhere", maxWidth: 240 }}>
                        {note}
                      </td>
                      <td data-label="Action" className="act">
                        <button type="button" className="btn btn-s btn-sm" onClick={() => openWithdrawal(w)}>
                          {w.status === "requested" ? "Pay / Review" : "Details"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {items?.length === 0 && (
            <p className="mut" style={{ padding: "16px 24px", margin: 0 }}>
              {filter === "all" ? "No withdrawal requests yet." : "No withdrawals with this status."}
            </p>
          )}
        </section>
      </div>

      {selected && (
        <div className="modal-bg" onClick={() => !actionBusy && setSelected(null)}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-label="Withdrawal details" onClick={(e) => e.stopPropagation()}>
            <h2>{selected.partner.name ?? "Partner"} · {formatInr(selected.amountPaise)}</h2>
            <p className="desc">
              Requested on {dateTime(selected.requestedAt)} · {selected.payTo.maskedTo}
            </p>
            <button
              type="button"
              className="icon-btn modal-x"
              disabled={actionBusy}
              onClick={() => setSelected(null)}
              aria-label="Close"
            >
              <Icon name="close" />
            </button>

            <div className="modal-b">
              {selected.failureReason && (
                <div className="alert wa">
                  <strong>Last RazorpayX attempt failed:</strong> {selected.failureReason}
                </div>
              )}

              <div className="card" style={{ padding: 16 }}>
                <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <div className="h3">Payout account</div>
                    {account === undefined ? (
                      <span className="sm mut">Loading account…</span>
                    ) : account === null ? (
                      <span className="sm mut">No saved payout account found.</span>
                    ) : (
                      <div className="row" style={{ gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                        <span>{account.maskedTo}</span>
                        <span className={`pill ${accountStatusPill[account.status].tone}`}>
                          <span className="dot" />
                          {accountStatusPill[account.status].label}
                        </span>
                      </div>
                    )}
                  </div>
                  {account && !revealed && (
                    <button
                      type="button"
                      className="btn btn-s btn-sm"
                      disabled={actionBusy}
                      onClick={() => handleReveal(selected.partner.id)}
                    >
                      Reveal full UPI / Bank
                    </button>
                  )}
                </div>

                {revealed && (
                  <div className="g2" style={{ marginTop: 14, gap: 10 }}>
                    {revealed.upiId && (
                      <div className="fact">
                        <span className="k">UPI ID</span>
                        <div className="row" style={{ justifyContent: "space-between" }}>
                          <span className="v" style={{ fontSize: 16, overflowWrap: "anywhere" }}>{revealed.upiId}</span>
                          <button type="button" className="btn btn-g btn-sm" onClick={() => copyText(revealed.upiId!, "UPI ID")}>
                            Copy
                          </button>
                        </div>
                      </div>
                    )}
                    {revealed.accountNumber && (
                      <>
                        <div className="fact">
                          <span className="k">Account holder</span>
                          <span className="v" style={{ fontSize: 16 }}>{revealed.accountHolder}</span>
                        </div>
                        <div className="fact">
                          <span className="k">Account number</span>
                          <div className="row" style={{ justifyContent: "space-between" }}>
                            <span className="v" style={{ fontSize: 16 }}>{revealed.accountNumber}</span>
                            <button
                              type="button"
                              className="btn btn-g btn-sm"
                              onClick={() => copyText(revealed.accountNumber!, "Account number")}
                            >
                              Copy
                            </button>
                          </div>
                        </div>
                        <div className="fact">
                          <span className="k">IFSC</span>
                          <div className="row" style={{ justifyContent: "space-between" }}>
                            <span className="v" style={{ fontSize: 16 }}>{revealed.ifsc}</span>
                            <button type="button" className="btn btn-g btn-sm" onClick={() => copyText(revealed.ifsc!, "IFSC")}>
                              Copy
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                    {revealed.pan && (
                      <div className="fact">
                        <span className="k">PAN</span>
                        <span className="v" style={{ fontSize: 16 }}>{revealed.pan}</span>
                      </div>
                    )}
                  </div>
                )}

              </div>

              {selected.status === "requested" && (
                <>
                  {settings?.razorpayXConfigured && (
                    <div className="card" style={{ padding: 16 }}>
                      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                        <div>
                          <div className="h3">Option 1 · Automatic RazorpayX payout</div>
                          <p className="sm mut" style={{ margin: "4px 0 0" }}>
                            Sends {formatInr(selected.amountPaise)} directly via RazorpayX ({selected.payTo.method === "upi" ? "UPI" : "IMPS"}).
                          </p>
                        </div>
                        <button type="button" className="btn btn-p btn-sm" disabled={actionBusy} onClick={handlePayViaRazorpay}>
                          {actionBusy ? "Processing…" : "Pay via RazorpayX"}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="card" style={{ padding: 16 }}>
                    <div className="h3">Option {settings?.razorpayXConfigured ? "2" : "1"} · Manual transfer (GPay / Bank)</div>
                    <p className="sm mut" style={{ margin: "4px 0 12px" }}>
                      After transferring {formatInr(selected.amountPaise)} manually, enter the UTR / reference ID below.
                    </p>
                    <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                      <input
                        className="input"
                        style={{ flex: 1, minWidth: 220 }}
                        placeholder="Enter UTR / Transaction ID"
                        value={utr}
                        onChange={(e) => setUtr(e.target.value)}
                      />
                      <button type="button" className="btn btn-p" disabled={actionBusy} onClick={handleMarkPaid}>
                        {actionBusy ? "Saving…" : "Mark Paid"}
                      </button>
                    </div>
                  </div>

                  <div className="card" style={{ padding: 16 }}>
                    <div className="h3">Reject withdrawal &amp; refund to wallet</div>
                    <div className="row" style={{ gap: 10, marginTop: 10, flexWrap: "wrap" }}>
                      <input
                        className="input"
                        style={{ flex: 1, minWidth: 220 }}
                        placeholder="Reason (e.g. Wrong bank details)"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                      />
                      <button type="button" className="btn btn-d" disabled={actionBusy} onClick={handleRejectWithdrawal}>
                        Reject &amp; Refund
                      </button>
                    </div>
                  </div>
                </>
              )}

              {selected.status === "processing" && (
                <div className="alert in">
                  RazorpayX payout ({selected.razorpayPayoutId ?? "in progress"}) is processing. Final status &amp; UTR
                  update automatically via webhook.
                </div>
              )}

              {selected.status === "paid" && (
                <div className="alert in">
                  Paid on {selected.processedAt ? dateTime(selected.processedAt) : "—"} · UTR:{" "}
                  <strong>{selected.utr ?? "—"}</strong>
                </div>
              )}

              {selected.status === "rejected" && (
                <div className="alert er">
                  Rejected: {selected.rejectReason ?? "—"} (amount refunded to partner wallet)
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Toast text={toast} onDone={hideToast} />
    </AdminShell>
  );
}
