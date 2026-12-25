"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/AdminShell";
import Icon, { type IconName } from "@/components/icons";
import Sk from "@/components/Sk";
import { adminFetch } from "@/lib/api";
import { rupeesFromPaise } from "@/lib/format";
import type { DashboardData, Partner } from "@/lib/types";

// Real girls are the approved partners.
const GIRLS = "/api/admin/partners?verificationStatus=approved";
const LIST_SIZE = 5;

/** True when every number the screen needs is in the answer. */
function isDashboard(d: DashboardData | null): d is DashboardData {
  if (!d) return false;
  const ok = (o: object | undefined, keys: string[]) =>
    !!o && keys.every((k) => Number.isFinite((o as Record<string, unknown>)[k]));
  return (
    ok(d.money, ["todayPaise", "todayPayments", "yesterdayPaise", "differenceFromYesterdayPaise"]) &&
    ok(d.users, ["usingNow", "newToday", "total"]) &&
    ok(d.partners, ["realOnline", "realTotal"]) &&
    ok(d.calls, ["realToday"]) &&
    ok(d.jobs, ["pendingApprovals", "openReports", "incompleteProfiles"])
  );
}

const count = (n: number) => n.toLocaleString("en-IN");

function moneyNote(m: DashboardData["money"]) {
  const payments = `${count(m.todayPayments)} payment${m.todayPayments === 1 ? "" : "s"}`;
  const diff = m.differenceFromYesterdayPaise;
  if (diff === 0) return `${payments} · same as yesterday`;
  return `${payments} · ${rupeesFromPaise(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than yesterday`;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState(false);
  // The list of girls is separate: if it fails, the numbers above still show.
  const [girls, setGirls] = useState<Partner[] | null>(null);
  const [girlsError, setGirlsError] = useState(false);
  const [date, setDate] = useState<string | null>(null);

  const loadGirls = useCallback(async () => {
    setGirlsError(false);
    const get = async (url: string) => {
      const res = await adminFetch(url).catch(() => null);
      if (!res?.ok) throw new Error(url);
      return (await res.json()).partners as Partner[];
    };
    try {
      // Online girls first, then others, five in total.
      const online = await get(`${GIRLS}&isOnline=true&limit=${LIST_SIZE}`);
      const list = [...online];
      if (list.length < LIST_SIZE) {
        const others = (await get(`${GIRLS}&limit=50`)).filter((p) => !p.isOnline);
        list.push(...others.slice(0, LIST_SIZE - list.length));
      }
      setGirls(list);
    } catch {
      setGirlsError(true);
    }
  }, []);

  const load = useCallback(async () => {
    setError(false);
    const res = await adminFetch("/api/admin/dashboard", { cache: "no-store" }).catch(() => null);
    const body = res?.ok ? ((await res.json().catch(() => null)) as DashboardData | null) : null;
    if (!isDashboard(body)) {
      setError(true);
      return;
    }
    setData(body);
    setDate(
      new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }),
    );
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
    loadGirls();
  }, [load, loadGirls]);

  const loading = !data && !error;
  const pending = (width: number) => (loading ? <Sk w={width} h="1em" /> : "—");

  const stats: { icon: IconName; label: string; value: React.ReactNode; note: React.ReactNode; href?: string }[] = [
    {
      icon: "wallet",
      label: "Money received",
      value: data ? rupeesFromPaise(data.money.todayPaise) : pending(96),
      note: data ? moneyNote(data.money) : pending(160),
    },
    {
      icon: "users",
      label: "People using the app now",
      value: data ? count(data.users.usingNow) : pending(72),
      note: data ? `${count(data.users.newToday)} new people joined today · ${count(data.users.total)} in total` : pending(160),
      href: "/users",
    },
    {
      icon: "shield",
      label: "Real girls online",
      value: data ? `${count(data.partners.realOnline)} of ${count(data.partners.realTotal)}` : pending(96),
      note: "Approved girls",
    },
    {
      icon: "video",
      label: "Calls today",
      value: data ? count(data.calls.realToday) : pending(72),
      note: "Real calls with girls",
    },
  ];

  const jobs = [
    {
      count: data?.jobs.pendingApprovals ?? pending(18),
      title: "Girls waiting for approval",
      why: "They signed up in the Partner app. Check each ID and selfie, then approve or reject them.",
      button: "Review them now",
      href: "/approvals",
      bg: "var(--wa-bg)",
      color: "#92400E",
    },
    {
      count: data?.jobs.openReports ?? pending(18),
      title: "Reports to check",
      why: "A girl or a user reported bad behaviour. Read what happened, then close the report or delete the reported account.",
      button: "Open reports",
      href: "/reports",
      bg: "var(--er-bg)",
      color: "#991B1B",
    },
    {
      count: data?.jobs.incompleteProfiles ?? pending(18),
      title: "Profiles not finished",
      why: "Some images or videos are missing. Open each profile and upload every file.",
      button: "Finish profiles",
      href: "/profiles",
      bg: "var(--nt-bg)",
      color: "#334155",
    },
  ];

  return (
    <AdminShell pendingCount={data?.jobs.pendingApprovals ?? null}>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Hello, Admin</h1>
            <p className="desc">
              Here is how the app is doing today. Start with the jobs waiting for you, then check the numbers.
            </p>
          </div>
        </header>

        {error && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load the numbers.
            <button type="button" className="btn btn-s btn-sm" onClick={load}>
              Try again
            </button>
          </div>
        )}

        <section className="sec">
          <div className="sec-h">
            <h2>Today in numbers</h2>
            {date && <span className="pill nt">{date} · India time</span>}
            {loading && <Sk w={150} h={28} r={999} />}
          </div>
          <div className="g4 tiles">
            {stats.map((stat, i) => {
              const body = (
                <>
                  <span className="stat-top">
                    <span className="lbl">{stat.label}</span>
                    <span className="stat-ic">
                      <Icon name={stat.icon} />
                    </span>
                  </span>
                  <span className="val">{stat.value}</span>
                  <span className="note">{stat.note}</span>
                </>
              );
              const cls = `card stat ${i === 0 ? "hero" : ""}`;
              return stat.href ? (
                <Link key={stat.label} href={stat.href} className={cls} style={{ textDecoration: "none", color: "inherit" }}>
                  {body}
                </Link>
              ) : (
                <div key={stat.label} className={cls}>
                  {body}
                </div>
              );
            })}
          </div>
        </section>

        <section className="sec">
          <div className="sec-h">
            <div>
              <h2>Jobs waiting for you</h2>
              <p className="desc">Finish these first. Each card tells you what to do and why.</p>
            </div>
          </div>
          <div className="g3">
            {jobs.map((job) => (
              <article key={job.href} className="card col job">
                <div className="row" style={{ gap: 16 }}>
                  <span className="badge-n" style={{ background: job.bg, color: job.color }}>
                    {job.count}
                  </span>
                  <h3 className="h3">{job.title}</h3>
                </div>
                <p className="desc">{job.why}</p>
                <Link href={job.href} className="btn btn-p btn-w" style={{ color: "#fff" }}>
                  {job.button}
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">Real girls right now</h2>
              <p className="desc">Green means she is online.</p>
            </div>
          </div>
          <div className="list">
            {!girls && !girlsError &&
              [0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="li" aria-hidden="true">
                  <Sk w={40} h={40} r={999} />
                  <span className="grow col" style={{ gap: 8 }}>
                    <Sk w="40%" />
                    <Sk w="65%" h={12} />
                  </span>
                  <Sk w={72} h={26} r={999} />
                </div>
              ))}
            {girls?.map((girl) => (
              <div key={girl._id} className="li">
                <span className="av">{girl.name.slice(0, 2).toUpperCase()}</span>
                <span className="grow col">
                  <span style={{ fontWeight: 600 }}>{girl.name}</span>
                  <span className="sm mut">
                    {[girl.partnerCode, girl.languages?.join(", ")].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className={`pill ${girl.isOnline ? "ok" : "nt"}`}>
                  <span className="dot" />
                  {girl.isOnline ? "Online" : "Offline"}
                </span>
              </div>
            ))}
            {girls && girls.length === 0 && <p className="mut">No real girls yet.</p>}
            {girlsError && (
              <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
                Could not load the girls.
                <button type="button" className="btn btn-s btn-sm" onClick={loadGirls}>
                  Try again
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
