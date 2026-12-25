"use client";

import { useCallback, useEffect, useState } from "react";
import Sk from "@/components/Sk";
import { adminFetch } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { AgoraUsage as AgoraUsageData } from "@/lib/types";

const num = (n: number) => n.toLocaleString("en-IN");

/** Green until 80% of the free minutes are used, then amber, then red. */
function barColor(percent: number) {
  if (percent >= 95) return "var(--er)";
  if (percent >= 80) return "var(--wa)";
  return "var(--ok)";
}

/**
 * Agora call minutes used this month against the free limit. The backend works it out from our own call logs
 * (Agora's own number is not connected yet), so it is an estimate and can differ a little from the Agora console.
 */
export default function AgoraUsage() {
  const [usage, setUsage] = useState<AgoraUsageData | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch("/api/admin/agora-usage").catch(() => null);
    const data = res?.ok ? ((await res.json().catch(() => null)) as AgoraUsageData | null) : null;
    if (!data || typeof data.usedMinutes !== "number") {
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
  const percent = usage ? Math.min(100, usage.percentUsed) : 0;

  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2 className="h2">Agora call minutes</h2>
          <p className="desc">
            Free video-call minutes used this month. This is an estimate from our own call logs, so the Agora console
            can show a slightly different number.
            {usage && ` Counted ${dateTime(usage.updatedAt)}. It refreshes every 5 minutes.`}
          </p>
        </div>
        <span className="pill nt">Estimate</span>
      </div>

      {loadError && (
        <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
          Could not load the Agora minutes.
          <button type="button" className="btn btn-s btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {loading && (
        <div className="list" aria-busy="true">
          <div className="li">
            <Sk w={200} h={22} />
          </div>
          <div className="li">
            <Sk w={260} h={16} />
          </div>
        </div>
      )}

      {usage && (
        <div className="list">
          <div className="li">
            <span className="grow col" style={{ gap: 8 }}>
              <span style={{ fontWeight: 600, fontSize: 22 }}>
                {num(usage.usedMinutes)} / {num(usage.limitMinutes)} min
              </span>
              <span
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={usage.limitMinutes}
                aria-valuenow={usage.usedMinutes}
                aria-label="Agora free minutes used"
                style={{ display: "block", height: 8, borderRadius: 999, background: "var(--nt-bg)", overflow: "hidden" }}
              >
                <span
                  style={{
                    display: "block",
                    height: "100%",
                    width: `${Math.max(percent, usage.usedMinutes > 0 ? 1 : 0)}%`,
                    background: barColor(usage.percentUsed),
                  }}
                />
              </span>
              <span className="sm mut">
                {usage.percentUsed}% of the free minutes · counted from {dateTime(usage.since)} · {num(usage.calls)}{" "}
                calls
              </span>
            </span>
          </div>
          <div className="li">
            <span className="grow col">
              <span style={{ fontWeight: 600 }}>Live calls</span>
              <span className="sm mut">User and partner talking</span>
            </span>
            <span>{num(usage.realMinutes)} min</span>
          </div>
          <div className="li">
            <span className="grow col">
              <span style={{ fontWeight: 600 }}>Recorded video calls</span>
              <span className="sm mut">Video shown from the library</span>
            </span>
            <span>{num(usage.recordedMinutes)} min</span>
          </div>
          {usage.shortCalls > 0 && (
            <div className="alert wa">
              <p className="desc">
                {num(usage.shortCalls)} of the {num(usage.calls)} calls lasted 5 seconds or less. Agora still counts a full
                minute for each person in them.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
