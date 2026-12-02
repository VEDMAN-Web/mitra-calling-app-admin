"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/AdminShell";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import { adminFetch } from "@/lib/api";
import { filesReady, slots, VIP_PARTNERS } from "@/lib/profile";
import { SHOW_SAMPLE, sampleVipProfiles } from "@/lib/sample";
import type { Partner } from "@/lib/types";

const tints = ["#4F46E5", "#0E7490", "#7C3AED", "#0F766E", "#B45309", "#1D4ED8", "#BE185D", "#334155"];
const filters = [
  ["all", "All"],
  ["live", "Live in the app"],
  ["draft", "Not finished"],
  ["off", "Turned off"],
] as const;
type Filter = (typeof filters)[number][0];

// The backend has no "turned off" state yet, so a profile is either complete or not finished.
const stateOf = (p: Partner): Filter => (filesReady(p) === slots.length ? "live" : "draft");

export default function ProfilesPage() {
  const [data, setData] = useState<{ list: Partner[]; sample: boolean } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch(VIP_PARTNERS).catch(() => null);
    if (!res?.ok) {
      setLoadError(true);
      return;
    }
    const list: Partner[] = (await res.json()).partners;
    const sample = list.length === 0 && SHOW_SAMPLE;
    setData({ list: sample ? sampleVipProfiles() : list, sample });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  const rows =
    data?.list.filter(
      (p) => (filter === "all" || stateOf(p) === filter) && p.name.toLowerCase().includes(search.trim().toLowerCase()),
    ) ?? [];

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Profiles</h1>
            <p className="desc">
              Real girls that users see in the app. A VIP profile belongs to a real girl. Check which profiles still have
              files missing.
            </p>
          </div>
          <div className="ph-act">
            <Link href="/profiles/editor" className="btn btn-p" style={{ color: "#fff" }}>
              Add a profile
            </Link>
          </div>
        </header>

        {data?.sample && <div className="alert in">There is no VIP profile yet. These are sample profiles to show the design.</div>}

        <div className="tcard on" style={{ cursor: "default", alignSelf: "flex-start" }}>
          <span className="h3">
            VIP profiles <span className="pill nt">{data?.list.length ?? "…"}</span>
          </span>
          <span className="sm mut">A real girl takes the call when she is free.</span>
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
                  onClick={() => setFilter(key)}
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
                onChange={(e) => setSearch(e.target.value)}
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
                {rows.map((p, i) => {
                  const ready = filesReady(p);
                  const missing = slots.length - ready;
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
                            {ready} of {slots.length} files
                          </span>
                          <span className="prog">
                            {slots.map((slot, k) => (
                              <i key={slot.title} className={k < ready ? "on" : ""} />
                            ))}
                          </span>
                        </span>
                      </td>
                      <td>
                        <span className={`pill ${missing ? "wa" : "ok"}`}>
                          <span className="dot" />
                          {missing ? `Not finished: ${missing} file${missing === 1 ? "" : "s"} missing` : "Live: users can see her"}
                        </span>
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
      </div>
    </AdminShell>
  );
}
