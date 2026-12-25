"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/AdminShell";
import Dialog from "@/components/Dialog";
import Sk from "@/components/Sk";
import { adminFetch } from "@/lib/api";
import { dateTime, rupeesFromPaise } from "@/lib/format";
import type { RazorpayAmount, RazorpayOverview, RazorpayPayment, RazorpayPaymentsPage } from "@/lib/types";

const LIMIT = 10;

const paymentPill: Record<RazorpayPayment["status"], { label: string; tone: string }> = {
  captured: { label: "Paid", tone: "ok" },
  authorized: { label: "Authorized", tone: "wa" },
  created: { label: "Not paid", tone: "nt" },
  refunded: { label: "Refunded", tone: "nt" },
  failed: { label: "Failed", tone: "er" },
};

const statusFilters = [
  ["", "All payments"],
  ["captured", "Paid"],
  ["failed", "Failed"],
  ["refunded", "Refunded"],
  ["authorized", "Authorized"],
  ["created", "Not paid"],
] as const;

const payoutLabels = [
  ["requested", "Requested", "wa"],
  ["processing", "Processing", "nt"],
  ["paid", "Paid", "ok"],
  ["rejected", "Rejected", "er"],
] as const;

/** The count in a number, or in a { count, amountPaise } object. */
const countOf = (a: RazorpayAmount | undefined) => (typeof a === "number" ? a : (a?.count ?? 0));
const paiseOf = (a: RazorpayAmount | undefined) => (typeof a === "object" && a ? a.amountPaise : undefined);
const plural = (n: number, word: string) => `${n.toLocaleString("en-IN")} ${word}${n === 1 ? "" : "s"}`;

/** Takes the first field that has a value. For lists whose shape is not fixed. */
function pick(o: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k];
  return undefined;
}

/** A date from an ISO text or a unix time (seconds or milliseconds). */
function when(v: unknown): string {
  if (typeof v === "string" && v) return Number.isNaN(new Date(v).getTime()) ? "—" : dateTime(v);
  if (typeof v === "number" && Number.isFinite(v)) return dateTime(new Date(v < 1e12 ? v * 1000 : v).toISOString());
  return "—";
}

function money(v: unknown): string {
  return typeof v === "number" && Number.isFinite(v) ? rupeesFromPaise(v) : "—";
}

function methodText(p: RazorpayPayment) {
  return [p.method, p.methodDetail].filter(Boolean).join(" · ") || "—";
}

const NO_REASON = "No reason from the bank.";

/** One payment in full. Opens from the "View" button, so a long failure reason has room to be read. */
function PaymentDetails({ p, onClose }: { p: RazorpayPayment; onClose: () => void }) {
  const pill = paymentPill[p.status] ?? { label: p.status, tone: "nt" };
  const refunded = p.amountRefundedPaise ?? 0;
  const facts: [string, string][] = [
    ["User", p.user?.name ?? "—"],
    ["Diamonds", p.diamonds != null ? p.diamonds.toLocaleString("en-IN") : "—"],
    ["Method", methodText(p)],
    ["Time", dateTime(p.createdAt)],
    ["Razorpay fee", p.feePaise != null ? rupeesFromPaise(p.feePaise) : "—"],
    ["Refunded", refunded > 0 ? `${rupeesFromPaise(refunded)}${p.refundStatus ? ` (${p.refundStatus})` : ""}` : "—"],
  ];
  const ids: [string, string | null | undefined][] = [
    ["Payment ID", p.id],
    ["Order ID", p.orderId],
  ];

  return (
    <Dialog title="Payment details" onClose={onClose}>
      <div className="modal-b">
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <span className="num" style={{ fontSize: 28, fontWeight: 700 }}>
            {rupeesFromPaise(p.amountPaise)}
          </span>
          <span className={`pill ${pill.tone}`}>
            <span className="dot" />
            {pill.label}
          </span>
        </div>

        {p.status === "failed" && (
          <div className="alert er" role="alert" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
            <strong>Why this payment failed</strong>
            <span style={{ overflowWrap: "anywhere" }}>{p.errorDescription || NO_REASON}</span>
            {p.errorCode && <span className="sm">Code: {p.errorCode}</span>}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {facts.map(([k, v]) => (
            <div key={k} className="fact">
              <span className="k">{k}</span>
              <span className="v" style={{ fontSize: 16, lineHeight: "24px", overflowWrap: "anywhere" }}>
                {v}
              </span>
            </div>
          ))}
        </div>

        <div className="col" style={{ gap: 6 }}>
          {ids.map(([k, v]) => (
            <span key={k} className="sm" style={{ overflowWrap: "anywhere" }}>
              <span className="mut">{k}: </span>
              {v ?? "—"}
            </span>
          ))}
        </div>
      </div>
      <div className="modal-f">
        <button type="button" className="btn btn-p" onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  );
}

/** What the page looks like while it loads: the same cards and table, with grey blocks. */
function PageSkeleton() {
  return (
    <div className="col" style={{ gap: 24 }} role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <section className="col" style={{ gap: 12 }} aria-hidden="true">
        <div className="sec-h">
          <div className="col" style={{ gap: 8 }}>
            <Sk w={110} h={22} />
            <Sk w={200} />
          </div>
          <Sk w={180} h={44} r={12} />
        </div>
        <div className="card flush">
          <div className="tscroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>User</th>
                  <th className="r">Amount</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th className="r">Fee</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <tr key={i}>
                    <td><Sk w={110} /></td>
                    <td><Sk w={120} /></td>
                    <td className="r"><Sk w={70} /></td>
                    <td><Sk w={100} /></td>
                    <td><Sk w={90} h={26} r={999} /></td>
                    <td className="r"><Sk w={50} /></td>
                    <td className="r"><Sk w={50} h={30} r={10} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <div className="g2" aria-hidden="true">
        {[0, 1].map((c) => (
          <section key={c} className="card">
            <div className="col" style={{ gap: 8, marginBottom: 16 }}>
              <Sk w={150} h={22} />
              <Sk w={220} />
            </div>
            <div className="list">
              {[0, 1, 2].map((i) => (
                <div key={i} className="li">
                  <span className="grow col" style={{ gap: 8 }}>
                    <Sk w={130} />
                    <Sk w={90} h={12} />
                  </span>
                  <Sk w={60} />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function CardError({ text }: { text: string }) {
  return (
    <span className="note" style={{ color: "var(--er)", fontWeight: 600 }} role="alert">
      {text}
    </span>
  );
}

/** All payments, with a status filter. Loads itself, so a problem here does not break the rest of the page. */
function PaymentsTable() {
  const [data, setData] = useState<RazorpayPaymentsPage | null>(null);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reason, setReason] = useState("");
  const [viewing, setViewing] = useState<RazorpayPayment | null>(null);

  const load = useCallback(async (nextPage: number, nextStatus: string) => {
    setLoading(true);
    setError(false);
    setReason("");
    const query = new URLSearchParams({ page: String(nextPage), limit: String(LIMIT) });
    if (nextStatus) query.set("status", nextStatus);
    const res = await adminFetch(`/api/admin/razorpay/payments?${query}`, { cache: "no-store" }).catch(() => null);
    const body = res?.ok ? ((await res.json().catch(() => null)) as RazorpayPaymentsPage | null) : null;
    setLoading(false);
    if (!body || !Array.isArray(body.items)) return setError(true);
    // Razorpay failed on the backend: it still answers 200 with no items, which must not look like "no payments".
    if (body.error) {
      setReason(body.error);
      return setError(true);
    }
    setData(body);
    setPage(nextPage);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load(1, "");
  }, [load]);

  return (
    <section className="col" style={{ gap: 12 }}>
      <div className="sec-h">
        <div>
          <h2>Payments</h2>
          <p className="desc">Users paying for diamond packs.</p>
        </div>
        <label className="row" style={{ gap: 8 }}>
          <span className="sm mut">Show</span>
          <select
            className="select"
            style={{ width: 180 }}
            value={status}
            disabled={loading}
            onChange={(e) => {
              setStatus(e.target.value);
              void load(1, e.target.value);
            }}
          >
            {statusFilters.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
          <span>
            Could not load the payments.
            {reason && <span className="sm" style={{ display: "block" }}>{reason}</span>}
          </span>
          <button type="button" className="btn btn-s btn-sm" onClick={() => load(page, status)}>
            Try again
          </button>
        </div>
      )}

      <div className="card flush" aria-busy={loading}>
        <div className="tscroll">
          <table className="table stack">
            <thead>
              <tr>
                <th>Time</th>
                <th>User</th>
                <th className="r">Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th className="r">Fee</th>
                <th>
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {!data &&
                !error &&
                [0, 1, 2, 3].map((i) => (
                  <tr key={i} aria-hidden="true">
                    <td><Sk w={110} /></td>
                    <td><Sk w={120} /></td>
                    <td className="r"><Sk w={70} /></td>
                    <td><Sk w={100} /></td>
                    <td><Sk w={90} h={26} r={999} /></td>
                    <td className="r"><Sk w={50} /></td>
                    <td className="r"><Sk w={50} h={30} r={10} /></td>
                  </tr>
                ))}
              {data?.items.map((p) => {
                const pill = paymentPill[p.status] ?? { label: p.status, tone: "nt" };
                const refunded = p.amountRefundedPaise ?? 0;
                return (
                  <tr key={p.id} style={loading ? { opacity: 0.6 } : undefined}>
                    <td data-label="Time" className="full num" style={{ whiteSpace: "nowrap" }}>{dateTime(p.createdAt)}</td>
                    <td data-label="User">
                      <div className="col">
                        <span style={{ fontWeight: 600 }}>{p.user?.name ?? "—"}</span>
                        {p.diamonds != null && <span className="sm mut">{plural(p.diamonds, "diamond")}</span>}
                      </div>
                    </td>
                    <td data-label="Amount" className="r num" style={{ fontWeight: 700 }}>{rupeesFromPaise(p.amountPaise)}</td>
                    <td data-label="Method">{methodText(p)}</td>
                    <td data-label="Status">
                      <div className="col" style={{ gap: 4, alignItems: "flex-start" }}>
                        <span className={`pill ${pill.tone}`}>
                          <span className="dot" />
                          {pill.label}
                        </span>
                        {p.status === "failed" && (
                          // One short line. Hover shows all of it; View opens the full reason.
                          <span
                            className="sm"
                            title={p.errorDescription || NO_REASON}
                            style={{
                              color: "var(--er)",
                              maxWidth: 200,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {p.errorDescription || NO_REASON}
                          </span>
                        )}
                        {p.status !== "failed" && refunded > 0 && (
                          <span className="sm mut">
                            {rupeesFromPaise(refunded)} refunded{p.refundStatus ? ` (${p.refundStatus})` : ""}
                          </span>
                        )}
                      </div>
                    </td>
                    <td data-label="Fee" className="r num">{p.feePaise != null ? rupeesFromPaise(p.feePaise) : "—"}</td>
                    <td data-label="Details" className="r">
                      <button type="button" className="btn btn-s btn-sm" onClick={() => setViewing(p)}>
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {data && data.items.length === 0 && (
          <p className="mut" style={{ padding: "16px 24px", margin: 0 }}>
            {status
              ? data.hasMore
                ? "No payments with this status on this page. Press Next to look further."
                : "No payments with this status."
              : "No payments yet."}
          </p>
        )}
      </div>

      {data && (page > 1 || data.hasMore || data.items.length > 0) && (
        <div className="row" style={{ justifyContent: "space-between" }}>
          <button
            type="button"
            className={`btn btn-sm ${page <= 1 ? "off" : "btn-s"}`}
            disabled={page <= 1 || loading}
            onClick={() => load(page - 1, status)}
          >
            Previous
          </button>
          <span className="sm mut">
            Page {page} · showing {data.items.length} payment{data.items.length === 1 ? "" : "s"}
          </span>
          <button
            type="button"
            className={`btn btn-sm ${!data.hasMore ? "off" : "btn-s"}`}
            disabled={!data.hasMore || loading}
            onClick={() => load(page + 1, status)}
          >
            Next
          </button>
        </div>
      )}

      {viewing && <PaymentDetails p={viewing} onClose={() => setViewing(null)} />}
    </section>
  );
}

export default function PaymentsPage() {
  const [data, setData] = useState<RazorpayOverview | null>(null);
  const [error, setError] = useState(false);
  const [viewing, setViewing] = useState<RazorpayPayment | null>(null);

  const load = useCallback(async () => {
    setError(false);
    const res = await adminFetch("/api/admin/razorpay/overview", { cache: "no-store" }).catch(() => null);
    const body = res?.ok ? ((await res.json().catch(() => null)) as RazorpayOverview | null) : null;
    if (!body || typeof body.configured !== "boolean") return setError(true);
    setData(body);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  const loading = !data && !error;
  const connected = data?.configured === true;
  const today = data?.payments?.today;
  const paymentsOk = data?.payments?.ok !== false;
  const paymentsErr = data?.payments?.error || "Could not read payments from Razorpay.";
  const x = data?.razorpayX;
  const failedRecent = data?.payments?.recentFailed ?? [];
  const settlements = data?.settlements;
  const payouts = data?.payouts;

  const skeleton = (w: number) => <Sk w={w} h="1em" />;

  const stats: { label: string; value: React.ReactNode; note: React.ReactNode }[] = [
    {
      label: "Paid today",
      value: !data ? skeleton(110) : paymentsOk ? rupeesFromPaise(paiseOf(today?.paid) ?? 0) : "—",
      note: !data ? skeleton(150) : paymentsOk ? (
        `${plural(countOf(today?.paid), "payment")}${today?.feesPaise != null ? ` · fees ${rupeesFromPaise(today.feesPaise)}` : ""}`
      ) : (
        <CardError text={paymentsErr} />
      ),
    },
    {
      label: "Failed today",
      value: !data ? skeleton(60) : paymentsOk ? countOf(today?.failed).toLocaleString("en-IN") : "—",
      note: !data ? skeleton(150) : paymentsOk ? (
        paiseOf(today?.failed) ? `${rupeesFromPaise(paiseOf(today?.failed)!)} not received` : "Payments that did not go through"
      ) : (
        <CardError text={paymentsErr} />
      ),
    },
    {
      label: "Refunded today",
      value: !data ? skeleton(100) : paymentsOk ? rupeesFromPaise(paiseOf(today?.refunded) ?? 0) : "—",
      note: !data ? skeleton(150) : paymentsOk ? plural(countOf(today?.refunded), "refund") : <CardError text={paymentsErr} />,
    },
    {
      label: "RazorpayX balance",
      value: !data ? skeleton(110) : x?.configured && x.ok !== false && x.balancePaise != null ? rupeesFromPaise(x.balancePaise) : "—",
      note: !data ? (
        skeleton(150)
      ) : !x?.configured ? (
        "RazorpayX is not connected yet"
      ) : x.ok === false ? (
        <CardError text={x.error || "Could not read the balance."} />
      ) : (
        "Money available for partner payouts"
      ),
    },
  ];

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Payments</h1>
            <p className="desc">What users paid through Razorpay, what failed, and how the money reaches the bank.</p>
          </div>
          <div className="ph-act">
            {data?.mode === "test" && <span className="pill wa">TEST MODE</span>}
            {data?.mode === "live" && (
              <span className="pill ok">
                <span className="dot" />
                LIVE
              </span>
            )}
            <button
              type="button"
              className="btn btn-s"
              disabled={loading}
              onClick={() => {
                setData(null); // the payments table is left out meanwhile, so it loads again
                void load();
              }}
            >
              Refresh
            </button>
          </div>
        </header>

        {error && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load the payment numbers.
            <button type="button" className="btn btn-s btn-sm" onClick={load}>
              Try again
            </button>
          </div>
        )}

        {data && !connected && (
          <div className="alert wa">
            <p className="desc">
              <strong>Razorpay is not connected yet.</strong> Your developer needs to add the Razorpay keys on the backend.
              The numbers will show here after that.
            </p>
          </div>
        )}

        {(loading || connected) && (
          <>
            <section className="g4 tiles" aria-busy={loading}>
              {stats.map((stat) => (
                <div key={stat.label} className="card stat">
                  <span className="lbl">{stat.label}</span>
                  <span className="val">{stat.value}</span>
                  <span className="note">{stat.note}</span>
                </div>
              ))}
            </section>
            {today?.truncated && (
              <p className="sm mut">Many payments came in today, so the numbers above may be a little lower than the real total.</p>
            )}
          </>
        )}

        {loading && <PageSkeleton />}

        {connected && (
          <>
            {failedRecent.length > 0 && (
              <section className="card">
                <div className="card-h">
                  <div>
                    <h2 className="h2">Recent failed payments</h2>
                    <p className="desc">The reason is what the bank or UPI app told Razorpay.</p>
                  </div>
                </div>
                <div
                  className="list"
                  role="region"
                  aria-label="Recent failed payments list"
                  tabIndex={0}
                  // A long list scrolls inside its own box. Space on the right keeps the text off the scrollbar.
                  style={{
                    maxHeight: 330,
                    overflowY: "auto",
                    overscrollBehavior: "contain",
                    paddingRight: 14,
                    scrollbarWidth: "thin",
                    scrollbarColor: "var(--bd2) transparent",
                  }}
                >
                  {failedRecent.map((p) => (
                    <div key={p.id} className="li">
                      <span className="grow col">
                        <span style={{ fontWeight: 600 }}>
                          {p.user?.name ?? "Unknown user"} · {rupeesFromPaise(p.amountPaise)}
                        </span>
                        <span
                          className="sm"
                          title={p.errorDescription || NO_REASON}
                          style={{ color: "var(--er)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                        >
                          {p.errorDescription || NO_REASON}
                        </span>
                      </span>
                      <span className="sm mut" style={{ whiteSpace: "nowrap" }}>
                        {methodText(p)} · {dateTime(p.createdAt)}
                      </span>
                      <button type="button" className="btn btn-s btn-sm" onClick={() => setViewing(p)}>
                        View
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <PaymentsTable />

            <div className="g2">
              <section className="card">
                <div className="card-h">
                  <div>
                    <h2 className="h2">Partner payouts</h2>
                    <p className="desc">Withdrawals by status.</p>
                  </div>
                  <Link href="/withdrawals" className="btn btn-s btn-sm">
                    Open withdrawals
                  </Link>
                </div>
                {payouts?.ok === false ? (
                  <div className="alert er" role="alert">
                    {payouts.error || "Could not read the payouts."}
                  </div>
                ) : (
                  <>
                    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                      {payoutLabels.map(([key, label, tone]) => {
                        const value = payouts?.counts?.[key];
                        const amount = paiseOf(value);
                        return (
                          <span key={key} className={`pill ${tone}`}>
                            <span className="dot" />
                            {label}: {countOf(value)}
                            {amount ? ` (${rupeesFromPaise(amount)})` : ""}
                          </span>
                        );
                      })}
                    </div>
                    {(payouts?.recent?.length ?? 0) > 0 && (
                      <div className="list" style={{ marginTop: 12 }}>
                        {payouts!.recent!.slice(0, 5).map((r, i) => {
                          const partner = r.partner as { name?: string } | undefined;
                          const name = partner?.name ?? pick(r, ["partnerName", "name"]);
                          return (
                            <div key={String(pick(r, ["id", "_id"]) ?? i)} className="li">
                              <span className="grow col">
                                <span style={{ fontWeight: 600 }}>{typeof name === "string" ? name : "Partner"}</span>
                                <span className="sm mut">
                                  {String(pick(r, ["status"]) ?? "")} · {when(pick(r, ["requestedAt", "createdAt", "processedAt"]))}
                                </span>
                              </span>
                              <span className="num" style={{ fontWeight: 700 }}>
                                {money(pick(r, ["amountPaise"]))}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </section>

              <section className="card">
                <div className="card-h">
                  <div>
                    <h2 className="h2">Settlements</h2>
                    <p className="desc">Crush Call&apos;s share of the money Razorpay sent to your bank account.</p>
                  </div>
                </div>
                {settlements?.ok === false ? (
                  <div className="alert er" role="alert">
                    {settlements.error || "Could not read the settlements."}
                  </div>
                ) : (settlements?.items?.length ?? 0) === 0 ? (
                  <p className="mut" style={{ margin: 0 }}>
                    No settlements yet.
                  </p>
                ) : (
                  <div className="list">
                    {settlements!.items!.slice(0, 8).map((s, i) => {
                      const utr = pick(s, ["utr"]);
                      return (
                        <div key={String(pick(s, ["id", "_id"]) ?? i)} className="li">
                          <span className="grow col">
                            <span style={{ fontWeight: 600 }}>{money(pick(s, ["amountPaise"]))}</span>
                            <span className="sm mut">
                              {String(pick(s, ["status"]) ?? "")}
                              {typeof utr === "string" ? ` · UTR ${utr}` : ""}
                            </span>
                          </span>
                          <span className="sm mut" style={{ whiteSpace: "nowrap" }}>
                            {when(pick(s, ["settledAt", "createdAt"]))}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>

      {viewing && <PaymentDetails p={viewing} onClose={() => setViewing(null)} />}
    </AdminShell>
  );
}
