"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/AdminShell";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import { fetchAll, FILES_TOTAL, filesReady, NORMAL_PARTNERS, VIP_PARTNERS } from "@/lib/profile";
import { SHOW_SAMPLE, sampleVipProfiles } from "@/lib/sample";
import type { Partner } from "@/lib/types";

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
  const [data, setData] = useState<{ vip: Partner[]; normal: Partner[]; sample: boolean } | null>(null);
  const [tab, setTab] = useState<"vip" | "normal">("vip");
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoadError(false);
    const [vip, normal] = await Promise.all([fetchAll(VIP_PARTNERS), fetchAll(NORMAL_PARTNERS)]);
    if (!vip || !normal) {
      setLoadError(true);
      return;
    }
    const sample = vip.length === 0 && normal.length === 0 && SHOW_SAMPLE;
    setData({ vip: sample ? sampleVipProfiles() : vip, normal, sample });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  const rows =
    (tab === "vip" ? data?.vip : data?.normal)?.filter(
      (p) => (filter === "all" || stateOf(p) === filter) && p.name.toLowerCase().includes(search.trim().toLowerCase()),
    ) ?? [];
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
              Every girl that users see in the app. A VIP profile is marked VIP, a normal profile is not. A profile is complete when she has
              a profile photo, a preview video, at least 2 gallery images and 3 profile videos.
            </p>
          </div>
          <div className="ph-act">
            <Link href="/profiles/editor" className="btn btn-p" style={{ color: "#fff" }}>
              Add a profile
            </Link>
          </div>
        </header>

        {data?.sample && <div className="alert in">There is no profile yet. These are sample profiles to show the design.</div>}

        <div className="g2" role="tablist" aria-label="Profile type">
          {(
            [
              ["vip", "VIP profiles", "Girls marked VIP.", data?.vip.length],
              ["normal", "Normal profiles", "Girls who are not marked VIP.", data?.normal.length],
            ] as const
          ).map(([key, title, note, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`tcard ${tab === key ? "on" : ""}`}
              onClick={() => {
                setTab(key);
                setPage(1);
              }}
            >
              <span className="h3">
                {title} <span className="pill nt">{count ?? "…"}</span>
              </span>
              <span className="sm mut">{note}</span>
            </button>
          ))}
        </div>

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
                        <span className="col" style={{ gap: 6, width: 160 }}>
                          <span className="sm num">
                            {ready} of {FILES_TOTAL} files
                          </span>
                          <span className="prog">
                            {Array.from({ length: FILES_TOTAL }, (_, k) => (
                              <i key={k} className={k < ready ? "on" : ""} />
                            ))}
                          </span>
                        </span>
                      </td>
                      <td>
                        {p.verificationStatus !== "approved" ? (
                          <span className="pill er">
                            <span className="dot" />
                            Not approved: users cannot see her
                          </span>
                        ) : (
                          <span className={`pill ${missing ? "wa" : "ok"}`}>
                            <span className="dot" />
                            {missing ? `Not finished: ${missing} file${missing === 1 ? "" : "s"} missing` : "Complete: all files uploaded"}
                          </span>
                        )}
                      </td>
                      <td className="act">
                        <Link
                          href={`/profiles/editor?id=${p._id}`}
                          className={`btn btn-sm ${missing ? "btn-p" : "btn-s"}`}
                          style={missing ? { color: "#fff" } : { color: "var(--tx)" }}
                        >
                          {missing ? "Finish now" : "Edit"}
                        </Link>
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
    </AdminShell>
  );
}
