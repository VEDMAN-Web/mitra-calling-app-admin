"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import Icon, { type IconName } from "@/components/icons";
import { adminFetch } from "@/lib/api";
import { useShowMediaManager } from "@/lib/devTools";

// "short" is the label in the bottom bar on phones. Only "tab" screens sit in that bar; the rest are under "More".
type NavLink = { href: string; label: string; short?: string; icon: IconName; tab?: boolean };

const groups: { title?: string; links: NavLink[] }[] = [
  { links: [{ href: "/dashboard", label: "Home", icon: "home", tab: true }] },
  {
    title: "People",
    links: [
      { href: "/profiles", label: "Profiles", icon: "image" },
      { href: "/approvals", label: "Approve girls", short: "Approve", icon: "shield", tab: true },
      { href: "/users", label: "App users", short: "Users", icon: "users", tab: true },
    ],
  },
  {
    title: "Activity",
    links: [
      { href: "/chats", label: "Chats", icon: "chat" },
      { href: "/calls", label: "Calls", icon: "video" },
      { href: "/reports", label: "Reports", icon: "flag" },
    ],
  },
  {
    title: "Money",
    links: [
      { href: "/payments", label: "Payments", icon: "card" },
      { href: "/withdrawals", label: "Withdrawals", short: "Payouts", icon: "wallet", tab: true },
    ],
  },
  {
    title: "Setup",
    links: [
      { href: "/prices", label: "Prices & timings", icon: "sliders" },
      { href: "/settings", label: "Settings", icon: "settings" },
    ],
  },
];

export default function AdminShell({
  children,
  pendingCount,
  withdrawalCount,
}: {
  children: React.ReactNode;
  /** Pass this when the page loads that number itself. null means it is still loading. */
  pendingCount?: number | null;
  /** Withdrawals waiting for the admin. Pass it when the page loads that number itself; otherwise the menu asks the server. */
  withdrawalCount?: number | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const showMediaManager = useShowMediaManager();
  const [fetchedCount, setFetchedCount] = useState(0);
  const [fetchedWithdrawals, setFetchedWithdrawals] = useState(0);
  const badge = pendingCount ?? fetchedCount;
  const withdrawalBadge = withdrawalCount ?? fetchedWithdrawals;
  const [menuOpen, setMenuOpen] = useState(false); // side menu on phones

  const visibleGroups = showMediaManager
    ? [
        ...groups,
        {
          title: "For developer",
          links: [{ href: "/media", label: "Media manager", short: "Media", icon: "video" as IconName }],
        },
      ]
    : groups;

  // Next.js keeps hidden pages in memory, so close the menu when leaving.
  useLayoutEffect(() => () => setMenuOpen(false), []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  useEffect(() => {
    if (pendingCount !== undefined) return;
    adminFetch("/api/admin/partners/pending")
      .then(async (res) => {
        if (res.ok) setFetchedCount((await res.json()).partners.length);
      })
      .catch(() => {});
  }, [pendingCount]);

  // "Requested" withdrawals are the ones the admin still has to pay or reject.
  useEffect(() => {
    if (withdrawalCount !== undefined) return;
    adminFetch("/api/admin/withdrawals?status=requested")
      .then(async (res) => {
        if (res.ok) setFetchedWithdrawals(((await res.json()) as { requests: unknown[] }).requests.length);
      })
      .catch(() => {});
  }, [withdrawalCount]);

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const isActive = (href: string) => pathname.startsWith(href);
  // On phones "More" lights up when the open screen is not one of the tabs.
  const moreActive = !visibleGroups.some((g) => g.links.some((l) => l.tab && isActive(l.href)));

  return (
    <div className="app">
      <aside className="side">
        <nav className="sb" aria-label="Admin menu">
          <div className="sb-brand">
            <BrandLogo />
            <span className="col">
              <span className="sb-name">Crush Call</span>
              <span className="sm mut">Admin panel</span>
            </span>
          </div>

          <div className="sb-nav">
            {visibleGroups.map((group) => (
              <div key={group.title ?? "home"} className="sb-group">
                {group.title && <span className="sb-cap">{group.title}</span>}
                {group.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`sb-i ${link.tab ? "tab" : ""} ${isActive(link.href) ? "on" : ""}`}
                    aria-current={isActive(link.href) ? "page" : undefined}
                  >
                    <span className="sb-ic">
                      <Icon name={link.icon} />
                    </span>
                    <span className="lbl-full">{link.label}</span>
                    <span className="lbl-short">{link.short ?? link.label}</span>
                    {link.href === "/approvals" && badge > 0 && <span className="bd">{badge}</span>}
                    {link.href === "/withdrawals" && withdrawalBadge > 0 && <span className="bd">{withdrawalBadge}</span>}
                  </Link>
                ))}
              </div>
            ))}
            <button
              type="button"
              className={`sb-i sb-more ${moreActive ? "on" : ""}`}
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
            >
              <span className="sb-ic">
                <Icon name="menu" />
              </span>
              <span>More</span>
            </button>
          </div>

          <div className="sb-foot">
            <span className="av">A</span>
            <span style={{ fontWeight: 600, lineHeight: "22px" }}>Admin</span>
            <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Log out" title="Log out">
              <Icon name="logout" />
            </button>
          </div>
        </nav>
      </aside>

      <main className="main">{children}</main>

      {menuOpen && (
        <div className="drawer-bg" onClick={() => setMenuOpen(false)}>
          <nav className="drawer" aria-label="All menus" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-h">
              <span className="av">A</span>
              <span style={{ fontWeight: 600, lineHeight: "22px" }}>Admin</span>
              <button type="button" className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                <Icon name="close" />
              </button>
            </div>

            {visibleGroups.map((group) => (
              <div key={group.title ?? "home"} className="sb-group">
                {group.title && <span className="sb-cap">{group.title}</span>}
                {group.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`dr-i ${isActive(link.href) ? "on" : ""}`}
                    aria-current={isActive(link.href) ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    <Icon name={link.icon} />
                    <span>{link.label}</span>
                    {link.href === "/approvals" && badge > 0 && <span className="pill wa">{badge}</span>}
                  </Link>
                ))}
              </div>
            ))}

            <div className="drawer-f">
              <button type="button" className="btn btn-s btn-w" onClick={handleLogout}>
                <Icon name="logout" />
                Log out
              </button>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
