"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/AdminShell";
import Dialog from "@/components/Dialog";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import type { Report } from "@/lib/types";

const reasons: Record<Report["reason"], { label: string; tone: string }> = {
  underage: { label: "Underage", tone: "er" },
  sexual_harassment: { label: "Sexual harassment", tone: "er" },
  abusive: { label: "Abusive language", tone: "wa" },
  spam: { label: "Spam", tone: "in" },
  fake_profile: { label: "Fake profile", tone: "nt" },
  other: { label: "Other", tone: "nt" },
};

type Who = "all" | "partner" | "user";
type Action = "none" | "delete_partner" | "delete_user";

function timeAgo(date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

/** A girl can report a user, and a user can report a girl. These tell the two apart. */
function sides(r: Report) {
  const byGirl = r.reportedBy === "partner";
  return byGirl
    ? {
        label: "Girl reported a user",
        filer: r.partner?.name ?? "Deleted girl",
        target: r.user,
        targetName: r.user?.name ?? "Deleted user",
        targetKind: "user",
        action: "delete_user" as const,
      }
    : {
        label: "User reported a girl",
        filer: r.user?.name ?? "Deleted user",
        target: r.partner,
        targetName: r.partner?.name ?? "Deleted girl",
        targetKind: "girl",
        action: "delete_partner" as const,
      };
}

export default function ReportsPage() {
  const [list, setList] = useState<Report[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [tab, setTab] = useState<"open" | "resolved">("open");
  const [who, setWho] = useState<Who>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  // The report a popup is asking about, and what will be done to it.
  const [confirming, setConfirming] = useState<{ report: Report; action: Action } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    // Without a status the backend sends both the open and the closed reports.
    const res = await adminFetch("/api/admin/reports").catch(() => null);
    if (!res?.ok) {
      setLoadError(true);
      return;
    }
    setList((await res.json()).reports as Report[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  // Next.js keeps hidden pages in memory, so close popups when leaving.
  useLayoutEffect(() => {
    return () => {
      setConfirming(null);
      setToast(null);
    };
  }, []);

  const hideToast = useCallback(() => setToast(null), []);
  const closeDialog = useCallback(() => setConfirming(null), []);

  async function resolve(report: Report, action: Action) {
    setBusyId(report.id);
    const res = await adminFetch(`/api/admin/reports/${report.id}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => null);
    setBusyId(null);
    setConfirming(null);
    if (!res?.ok) {
      const message = res ? (await res.json().catch(() => null))?.message : null;
      setToast(message ?? "Could not close the report. Try again.");
      return;
    }
    setToast(action === "none" ? "Report closed." : "Account deleted and report closed.");
    load();
  }

  const inTab = list?.filter((r) => r.status === tab) ?? [];
  const shown = inTab.filter((r) => who === "all" || r.reportedBy === who);
  const openCount = list?.filter((r) => r.status === "open").length ?? 0;
  const doneCount = list ? list.length - openCount : 0;
  const whoCount = (w: Who) => (w === "all" ? inTab.length : inTab.filter((r) => r.reportedBy === w).length);

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Reports</h1>
            <p className="desc">
              Girls report users, and users report girls. Read what happened, then close the report or delete the reported
              account. The person who reported is never told what was decided.
            </p>
          </div>
          <div className="ph-act">
            <div className="seg" role="tablist" aria-label="Report status">
              {(
                [
                  ["open", "Waiting", openCount],
                  ["resolved", "Done", doneCount],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  className={tab === key ? "on" : ""}
                  onClick={() => setTab(key)}
                >
                  {label}
                  {list && ` · ${count}`}
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="seg" role="tablist" aria-label="Who reported" style={{ alignSelf: "flex-start" }}>
          {(
            [
              ["all", "All"],
              ["partner", "Reported by girls"],
              ["user", "Reported by users"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={who === key}
              className={who === key ? "on" : ""}
              onClick={() => setWho(key)}
            >
              {label}
              {list && ` · ${whoCount(key)}`}
            </button>
          ))}
        </div>

        {loadError && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load the reports.
            <button type="button" className="btn btn-s btn-sm" onClick={load}>
              Try again
            </button>
          </div>
        )}

        <div className="col" style={{ gap: 16 }}>
          {!loadError &&
            !list &&
            [0, 1, 2].map((i) => (
              <div key={i} className="card col" style={{ gap: 14 }} aria-busy="true">
                <Sk w={140} h={26} r={999} />
                <Sk w="55%" h={18} />
                <Sk h={44} r={8} />
                <Sk w="40%" />
              </div>
            ))}

          {list && shown.length === 0 && (
            <div className="card mut">{tab === "open" ? "No report is waiting." : "No report is closed yet."}</div>
          )}

          {shown.map((report) => {
            const reason = reasons[report.reason] ?? reasons.other;
            const s = sides(report);
            const chatLink =
              report.user && report.partner ? `/chats?userId=${report.user.id}&partnerId=${report.partner.id}` : null;
            return (
              <article key={report.id} className="card col" style={{ gap: 14 }}>
                <div className="row" style={{ flexWrap: "wrap", justifyContent: "space-between" }}>
                  <span className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                    <span className={`pill ${reason.tone}`}>{reason.label}</span>
                    <span className="pill nt">{s.label}</span>
                  </span>
                  <span className="sm mut">{timeAgo(report.createdAt)}</span>
                </div>
                <h2 className="h3" style={{ overflowWrap: "anywhere" }}>
                  {s.targetName}{" "}
                  <span style={{ fontWeight: 400 }} className="mut">
                    was reported by
                  </span>{" "}
                  {s.filer}
                </h2>
                {report.note && <p className="desc quote">“{report.note}”</p>}

                {report.status === "open" ? (
                  <div className="acts">
                    {chatLink ? (
                      <Link href={chatLink} className="btn btn-s btn-sm">
                        Read the chat
                      </Link>
                    ) : (
                      <button type="button" className="btn btn-s btn-sm" disabled title="One of the two accounts is deleted">
                        Read the chat
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-s btn-sm"
                      disabled={busyId === report.id}
                      onClick={() => setConfirming({ report, action: "none" })}
                    >
                      Close: no action needed
                    </button>
                    <button
                      type="button"
                      className="btn btn-dp btn-sm"
                      disabled={busyId === report.id || !s.target}
                      title={s.target ? undefined : "This account is already deleted"}
                      onClick={() => setConfirming({ report, action: s.action })}
                    >
                      Delete this {s.targetKind}&apos;s account
                    </button>
                  </div>
                ) : (
                  <div className="row" style={{ paddingTop: 16, borderTop: "1px solid var(--line)" }}>
                    <span className="pill nt">Closed{report.resolvedAt ? ` ${timeAgo(report.resolvedAt).toLowerCase()}` : ""}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {confirming && (
        <ConfirmDialog
          report={confirming.report}
          action={confirming.action}
          busy={busyId === confirming.report.id}
          onClose={closeDialog}
          onConfirm={() => resolve(confirming.report, confirming.action)}
        />
      )}

      <Toast text={toast} onDone={hideToast} />
    </AdminShell>
  );
}

/** Asks before a report is closed or an account is deleted. */
function ConfirmDialog({
  report,
  action,
  busy,
  onClose,
  onConfirm,
}: {
  report: Report;
  action: Action;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const s = sides(report);
  const deleting = action !== "none";
  return (
    <Dialog title={deleting ? `Delete ${s.targetName}?` : "Close this report?"} onClose={() => !busy && onClose()}>
      <p className="desc">
        {deleting
          ? `This ${s.targetKind}'s whole account is deleted for good, with all pictures and videos, and the report is closed. This cannot be undone.`
          : `The report moves to Done. Nothing happens to ${s.targetName}'s account.`}
      </p>
      <div className="modal-f">
        <button type="button" className="btn btn-s" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="button" className={`btn ${deleting ? "btn-dp" : "btn-p"}`} disabled={busy} onClick={onConfirm}>
          {busy ? (deleting ? "Deleting…" : "Closing…") : deleting ? "Yes, delete the account" : "Yes, close it"}
        </button>
      </div>
    </Dialog>
  );
}
