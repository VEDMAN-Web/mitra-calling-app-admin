"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/AdminShell";
import SampleTag from "@/components/SampleTag";
import Sk from "@/components/Sk";
import { adminFetch } from "@/lib/api";
import { fetchAll, FILES_TOTAL, filesReady } from "@/lib/profile";
import { dashboardSample, SHOW_SAMPLE } from "@/lib/sample";
import type { Partner } from "@/lib/types";

type Data = {
  date: string;
  users: number;
  girls: Partner[];
  girlsTotal: number;
  girlsOnline: number;
  approvals: number;
  complaints: number;
  unfinished: number;
};

async function getJson(url: string) {
  const res = await adminFetch(url);
  if (!res.ok) throw new Error(url);
  return res.json();
}

// Real girls are the approved VIP partners.
const GIRLS = "/api/admin/partners?isVip=true&verificationStatus=approved";

export default function DashboardPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const [users, online, all, pending, reports] = await Promise.all([
        getJson("/api/admin/users?limit=1"),
        getJson(`${GIRLS}&isOnline=true&limit=5`),
        fetchAll(`${GIRLS}&limit=100`).then((list) => {
          if (!list) throw new Error("girls");
          return { partners: list, total: list.length };
        }),
        getJson("/api/admin/partners/pending"),
        getJson("/api/admin/reports?status=open"),
      ]);
      // Online girls first, then others, five in total.
      const offline = (all.partners as Partner[]).filter((p) => !p.isOnline);
      setData({
        date: new Date().toLocaleDateString("en-GB", {
          weekday: "short",
          day: "numeric",
          month: "short",
          timeZone: "Asia/Kolkata",
        }),
        users: users.total,
        girls: [...(online.partners as Partner[]), ...offline].slice(0, 5),
        girlsTotal: all.total,
        girlsOnline: online.total,
        approvals: pending.partners.length,
        complaints: reports.reports.length,
        unfinished: (all.partners as Partner[]).filter((p) => filesReady(p) < FILES_TOTAL).length,
      });
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  const loading = !data && !error;
  const pending = (width: number) => (loading ? <Sk w={width} h="1em" /> : "—");

  // Numbers with "sample: true" are made up: the backend has no API for them yet.
  const none = { value: "—", note: "Waiting for the backend API" };
  const made = <T extends { value: string; note: string }>(item: T) => (SHOW_SAMPLE ? { ...item, sample: true } : { ...none, sample: false });
  const stats = [
    { label: "Money received", ...made(dashboardSample.money) },
    { label: "People using the app now", ...made(dashboardSample.usingNow), href: "/users" },
    {
      label: "Real girls online",
      value: data ? `${data.girlsOnline} of ${data.girlsTotal}` : pending(96),
      note: "Approved VIP girls",
      sample: false,
    },
    { label: "Calls today", ...made(dashboardSample.calls) },
  ];

  const jobs = [
    {
      count: data?.approvals ?? pending(18),
      title: "Girls waiting for approval",
      why: "They signed up in the Partner app. Check each ID and selfie, then approve or reject them.",
      button: "Review them now",
      href: "/approvals",
      bg: "var(--wa-bg)",
      color: "#92400E",
      sample: false,
    },
    {
      count: data?.complaints ?? pending(18),
      title: "Complaints to check",
      why: "A girl reported a user for bad behaviour. Read what happened, then close it or block the user.",
      button: "Open complaints",
      href: "/reports",
      bg: "var(--er-bg)",
      color: "#991B1B",
      sample: false,
    },
    {
      count: data?.unfinished ?? pending(18),
      title: "Profiles not finished",
      why: "Some photos or the cover video are missing. Open each profile and upload every file.",
      button: "Finish profiles",
      href: "/profiles",
      bg: "var(--nt-bg)",
      color: "#334155",
      sample: false,
    },
  ];

  return (
    <AdminShell pendingCount={data?.approvals ?? null}>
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
            {data && <span className="pill nt">{data.date} · India time</span>}
            {loading && <Sk w={150} h={28} r={999} />}
          </div>
          <div className="g4 tiles">
            {stats.map((stat) => {
              const body = (
                <>
                  <span className="row" style={{ justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
                    <span className="lbl">{stat.label}</span>
                    {stat.sample && <SampleTag />}
                  </span>
                  <span className="val">{stat.value}</span>
                  <span className="note">{stat.note}</span>
                </>
              );
              return "href" in stat && stat.href ? (
                <Link key={stat.label} href={stat.href} className="card stat" style={{ textDecoration: "none", color: "inherit" }}>
                  {body}
                </Link>
              ) : (
                <div key={stat.label} className="card stat">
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
              <article key={job.href} className="card col" style={{ gap: 16 }}>
                <div className="row" style={{ gap: 16 }}>
                  <span className="badge-n" style={{ background: job.bg, color: job.color }}>
                    {job.count}
                  </span>
                  <h3 className="h3">{job.title}</h3>
                  {job.sample && <SampleTag />}
                </div>
                <p className="desc">{job.why}</p>
                <Link href={job.href} className="btn btn-p btn-w" style={{ marginTop: "auto", color: "#fff" }}>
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
            {loading &&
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
            {data?.girls.map((girl) => (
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
            {data && data.girls.length === 0 && <p className="mut">No real girls yet.</p>}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
