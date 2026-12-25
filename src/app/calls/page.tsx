"use client";

import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import Sk from "@/components/Sk";
import { adminFetch } from "@/lib/api";
import { dateTime, duration } from "@/lib/format";
import type { CallLog } from "@/lib/types";

const LIMIT = 20;

const statuses = [
  ["all", "All"],
  ["completed", "Completed"],
  ["missed", "Missed"],
  ["declined", "Declined"],
  ["ongoing", "Ongoing"],
  ["pending", "Ringing"],
] as const;
type Filter = (typeof statuses)[number][0];

const statusPill: Record<CallLog["status"], { label: string; tone: string }> = {
  completed: { label: "Completed", tone: "ok" },
  missed: { label: "Missed", tone: "wa" },
  declined: { label: "Declined", tone: "nt" },
  ongoing: { label: "Ongoing", tone: "in" },
  pending: { label: "Ringing", tone: "in" },
};

function Person({ name, fallback, avatarUrl }: { name?: string | null; fallback: string; avatarUrl?: string | null }) {
  const shown = name || fallback;
  return (
    <span className="who">
      <span className={`av ${avatarUrl ? "pic" : ""}`} aria-hidden="true" style={{ width: 36, height: 36, fontSize: 14 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- remote image, shown as is */}
        {avatarUrl ? <img src={avatarUrl} alt="" /> : shown.trim().charAt(0).toUpperCase() || "?"}
      </span>
      <span className="nm" style={{ overflowWrap: "anywhere", fontWeight: 500, ...(name ? null : { color: "var(--tx3)" }) }}>
        {shown}
      </span>
    </span>
  );
}

export default function CallsPage() {
  const [calls, setCalls] = useState<CallLog[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Filter>("all");
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (nextPage: number, status: Filter) => {
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams({ page: String(nextPage), limit: String(LIMIT) });
      if (status !== "all") params.set("status", status);
      const res = await adminFetch(`/api/admin/calls?${params}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { calls: CallLog[]; total: number };
      setCalls(data.calls);
      setTotal(data.total);
      setPage(nextPage);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load(1, "all");
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Calls</h1>
            <p className="desc">
              Video calls between users and girls, newest first. This screen is for reading only. A user is charged diamonds
              for each minute of a completed call.
            </p>
          </div>
          <div className="ph-act">
            <button type="button" className="btn btn-s" disabled={loading} onClick={() => load(page, filter)}>
              Refresh
            </button>
          </div>
        </header>

        <div className="seg" role="tablist" aria-label="Call status" style={{ alignSelf: "flex-start" }}>
          {statuses.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={filter === key ? "on" : ""}
              onClick={() => {
                setFilter(key);
                load(1, key);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {loadError && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load the calls.
            <button type="button" className="btn btn-s btn-sm" onClick={() => load(page, filter)}>
              Try again
            </button>
          </div>
        )}

        <section className="card flush" aria-busy={loading}>
          <div className="tscroll">
            <table className="table stack">
              <thead>
                <tr>
                  <th>When</th>
                  <th>User</th>
                  <th>Girl</th>
                  <th>Started by</th>
                  <th>Status</th>
                  <th className="r">Length</th>
                  <th className="r">Diamonds</th>
                </tr>
              </thead>
              <tbody>
                {!calls &&
                  !loadError &&
                  [0, 1, 2, 3, 4, 5].map((i) => (
                    <tr key={i} aria-hidden="true">
                      <td><Sk w={110} /></td>
                      <td><Sk w={130} /></td>
                      <td><Sk w={110} /></td>
                      <td><Sk w={50} /></td>
                      <td><Sk w={90} h={26} r={999} /></td>
                      <td><Sk w={40} /></td>
                      <td><Sk w={30} /></td>
                    </tr>
                  ))}
                {calls?.map((c) => {
                  const pill = statusPill[c.status];
                  return (
                    <tr key={c.id} style={loading ? { opacity: 0.6 } : undefined}>
                      <td data-label="When" className="full num" style={{ whiteSpace: "nowrap" }}>{dateTime(c.requestedAt)}</td>
                      <td data-label="User"><Person name={c.user?.name} fallback="Deleted user" /></td>
                      <td data-label="Girl"><Person name={c.partner?.name} fallback="Deleted girl" avatarUrl={c.partner?.avatarUrl} /></td>
                      <td data-label="Started by" style={{ overflowWrap: "anywhere" }}>
                        {c.initiatedBy === "user" ? (c.user?.name ?? "Deleted user") : (c.partner?.name ?? "Deleted girl")}
                      </td>
                      <td data-label="Status">
                        <span className={`pill ${pill.tone}`}>
                          <span className="dot" />
                          {pill.label}
                        </span>
                      </td>
                      <td data-label="Length" className="r num">{duration(c.durationSeconds)}</td>
                      <td data-label="Diamonds" className="r num">{c.diamondsCharged || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {calls?.length === 0 && (
            <p className="mut" style={{ padding: "16px 24px", margin: 0 }}>
              {filter === "all" ? "No call has been made yet." : "No call with this status."}
            </p>
          )}
        </section>

        {calls && total > LIMIT && (
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              className={`btn btn-sm ${page <= 1 ? "off" : "btn-s"}`}
              disabled={page <= 1 || loading}
              onClick={() => load(page - 1, filter)}
            >
              Previous
            </button>
            <span className="sm mut">
              Page {page} of {pages} · {total} calls
            </span>
            <button
              type="button"
              className={`btn btn-sm ${page >= pages ? "off" : "btn-s"}`}
              disabled={page >= pages || loading}
              onClick={() => load(page + 1, filter)}
            >
              Next
            </button>
          </div>
        )}
        {calls && total <= LIMIT && total > 0 && <span className="sm mut">{total} call{total === 1 ? "" : "s"}</span>}
      </div>
    </AdminShell>
  );
}
