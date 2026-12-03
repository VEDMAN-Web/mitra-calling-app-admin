"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import Dialog from "@/components/Dialog";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { SHOW_SAMPLE, sampleReports, type Report } from "@/lib/sample";

const reasons: Record<Report["reason"], { label: string; tone: string }> = {
  sexual_harassment: { label: "Sexual harassment", tone: "er" },
  abusive: { label: "Abusive language", tone: "wa" },
  spam: { label: "Spam", tone: "in" },
  fake_profile: { label: "Fake profile", tone: "nt" },
  other: { label: "Other", tone: "nt" },
};

function timeAgo(date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

export default function ReportsPage() {
  const [data, setData] = useState<{ list: Report[]; sample: boolean } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [tab, setTab] = useState<"open" | "resolved">("open");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [blocking, setBlocking] = useState<Report | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const [open, done] = await Promise.all(
        ["open", "resolved"].map(async (status) => {
          const res = await adminFetch(`/api/admin/reports?status=${status}`);
          if (!res.ok) throw new Error();
          return (await res.json()).reports as Report[];
        }),
      );
      const list = [...open, ...done];
      // Sample complaints appear only when there is no real complaint at all.
      const sample = list.length === 0 && SHOW_SAMPLE;
      setData({ list: sample ? sampleReports() : list, sample });
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  // Next.js keeps hidden pages in memory, so close popups when leaving.
  useLayoutEffect(() => {
    return () => {
      setBlocking(null);
      setToast(null);
    };
  }, []);

  const hideToast = useCallback(() => setToast(null), []);
  const closeDialog = useCallback(() => setBlocking(null), []);

  async function closeReport(report: Report) {
    if (data?.sample) {
      setToast("Sample complaint: nothing was saved.");
      return;
    }
    setBusyId(report.id);
    const res = await adminFetch(`/api/admin/reports/${report.id}/resolve`, { method: "POST" }).catch(() => null);
    setBusyId(null);
    if (!res?.ok) {
      setToast("Could not close the complaint. Try again.");
      return;
    }
    setToast("Complaint closed.");
    load();
  }

  const openCount = data?.list.filter((r) => r.status === "open").length ?? 0;
  const doneCount = data ? data.list.length - openCount : 0;
  const shown = data?.list.filter((r) => r.status === tab) ?? [];

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Complaints</h1>
            <p className="desc">
              A girl reported a user. Read what happened, then press one button. The user is never told which girl
              complained about him.
            </p>
          </div>
          <div className="ph-act">
            <div className="seg" role="tablist" aria-label="Complaint status">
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
                  {data && ` · ${count}`}
                </button>
              ))}
            </div>
          </div>
        </header>

        {data?.sample && (
          <div className="alert in">There is no real complaint right now. These are sample complaints to show the design.</div>
        )}

        {loadError && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load the complaints.
            <button type="button" className="btn btn-s btn-sm" onClick={load}>
              Try again
            </button>
          </div>
        )}

        <div className="col" style={{ gap: 16 }}>
          {!loadError &&
            !data &&
            [0, 1, 2].map((i) => (
              <div key={i} className="card col" style={{ gap: 14 }} aria-busy="true">
                <Sk w={140} h={26} r={999} />
                <Sk w="55%" h={18} />
                <Sk h={44} r={8} />
                <Sk w="40%" />
              </div>
            ))}

          {data && shown.length === 0 && (
            <div className="card mut">{tab === "open" ? "No complaint is waiting." : "No complaint is closed yet."}</div>
          )}

          {shown.map((report) => {
            const reason = reasons[report.reason] ?? reasons.other;
            return (
              <article key={report.id} className="card col" style={{ gap: 14 }}>
                <div className="row" style={{ flexWrap: "wrap", justifyContent: "space-between" }}>
                  <span className={`pill ${reason.tone}`}>{reason.label}</span>
                  <span className="sm mut">{timeAgo(report.createdAt)}</span>
                </div>
                <h2 className="h3" style={{ overflowWrap: "anywhere" }}>
                  {report.user?.name ?? "Deleted user"}{" "}
                  <span style={{ fontWeight: 400 }} className="mut">
                    was reported by
                  </span>{" "}
                  {report.partner?.name ?? "Deleted girl"}
                </h2>
                {report.note && <p className="desc quote">“{report.note}”</p>}
                {report.history && <span className="sm mut">{report.history}</span>}

                {report.status === "open" ? (
                  <div className="acts">
                    <button
                      type="button"
                      className="btn btn-s btn-sm"
                      onClick={() => setToast("Reading the chat is not ready yet. There is no API for it.")}
                    >
                      Read the chat
                    </button>
                    <button
                      type="button"
                      className="btn btn-s btn-sm"
                      disabled={busyId === report.id}
                      onClick={() => closeReport(report)}
                    >
                      Close: no action needed
                    </button>
                    <button type="button" className="btn btn-dp btn-sm" onClick={() => setBlocking(report)}>
                      Block this user
                    </button>
                  </div>
                ) : (
                  <div className="row" style={{ paddingTop: 16, borderTop: "1px solid var(--line)" }}>
                    <span className="pill nt">{report.outcome ?? "Closed"}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {blocking && (
        <Dialog title={`Block ${blocking.user?.name ?? "this user"}?`} onClose={closeDialog}>
          <p className="desc">
            He will be logged out and cannot use the app again with this phone number. The complaint will be closed and
            marked as blocked.
          </p>
          <div className="modal-f">
            <button type="button" className="btn btn-s" onClick={closeDialog}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-dp"
              onClick={() => {
                closeDialog();
                setToast("Not blocked. The block API is not ready yet.");
              }}
            >
              Yes, block him
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} onDone={hideToast} />
    </AdminShell>
  );
}
