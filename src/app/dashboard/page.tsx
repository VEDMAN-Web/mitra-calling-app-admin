"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/AdminShell";
import type { VerificationStatus } from "@/lib/types";

type Counts = Record<VerificationStatus, number>;

const statusLabels: Record<VerificationStatus, string> = {
  not_submitted: "Not submitted",
  in_review: "In review",
  approved: "Approved",
  rejected: "Rejected",
};

const statusBarColors: Record<VerificationStatus, string> = {
  not_submitted: "bg-slate-400 dark:bg-slate-600",
  in_review: "bg-amber-500",
  approved: "bg-green-500",
  rejected: "bg-red-500",
};

async function fetchTotal(query: string) {
  const res = await fetch(`/api/admin/partners?limit=1&${query}`);
  if (!res.ok) return 0;
  const data = await res.json();
  return typeof data.total === "number" ? data.total : 0;
}

export default function DashboardPage() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [totalUsers, setTotalUsers] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [notSubmitted, inReview, approved, rejected, usersRes] = await Promise.all([
          fetchTotal("verificationStatus=not_submitted"),
          fetchTotal("verificationStatus=in_review"),
          fetchTotal("verificationStatus=approved"),
          fetchTotal("verificationStatus=rejected"),
          fetch("/api/admin/users?limit=1"),
        ]);

        setCounts({
          not_submitted: notSubmitted,
          in_review: inReview,
          approved,
          rejected,
        });

        if (usersRes.ok) {
          const usersData = await usersRes.json();
          setTotalUsers(typeof usersData.total === "number" ? usersData.total : 0);
        } else {
          setTotalUsers(0);
        }
      } catch {
        setError("Failed to load dashboard data");
      }
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, []);

  const totalPartners = counts
    ? counts.not_submitted + counts.in_review + counts.approved + counts.rejected
    : 0;

  const stats = [
    {
      label: "Total partners",
      value: totalPartners,
      href: "/partners",
      icon: (
        <path d="M3.172 5.172a4 4 0 0 1 5.656 0L10 6.343l1.172-1.171a4 4 0 1 1 5.656 5.656L10 17.657l-6.828-6.829a4 4 0 0 1 0-5.656Z" />
      ),
    },
    {
      label: "Pending verification",
      value: counts?.in_review ?? 0,
      href: "/partners?status=in_review",
      icon: (
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm1-12a1 1 0 1 0-2 0v4c0 .265.105.52.293.707l2.5 2.5a1 1 0 0 0 1.414-1.414L11 9.586V6Z"
          clipRule="evenodd"
        />
      ),
    },
    {
      label: "Approved partners",
      value: counts?.approved ?? 0,
      href: "/partners?status=approved",
      icon: (
        <path
          fillRule="evenodd"
          d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
          clipRule="evenodd"
        />
      ),
    },
    {
      label: "Total users",
      value: totalUsers ?? 0,
      href: "/users",
      icon: (
        <path
          fillRule="evenodd"
          d="M10 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-7 9a7 7 0 1 1 14 0H3Z"
          clipRule="evenodd"
        />
      ),
    },
  ];

  return (
    <AdminShell>
      <>
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Dashboard</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Overview of partners and users</p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <Link
              key={stat.label}
              href={stat.href}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">{stat.label}</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                  {loading ? "—" : stat.value.toLocaleString()}
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 to-pink-500 text-white shadow-sm">
                <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  {stat.icon}
                </svg>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Verification breakdown</h3>
          <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">Partners by verification status</p>

          <div className="space-y-4">
            {(Object.keys(statusLabels) as VerificationStatus[]).map((status) => {
              const value = counts?.[status] ?? 0;
              const pct = totalPartners > 0 ? Math.round((value / totalPartners) * 100) : 0;
              return (
                <div key={status}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-slate-700 dark:text-slate-300">{statusLabels[status]}</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {loading ? "—" : `${value} (${pct}%)`}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${statusBarColors[status]}`}
                      style={{ width: loading ? "0%" : `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </>
    </AdminShell>
  );
}
