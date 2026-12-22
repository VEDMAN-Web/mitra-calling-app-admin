"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Icon, { type IconName } from "@/components/icons";
import { adminFetch } from "@/lib/api";

// "short" is the label in the bottom bar on phones.
const links: { href: string; label: string; short: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Home", short: "Home", icon: "home" },
  { href: "/profiles", label: "Profiles", short: "Profiles", icon: "image" },
  { href: "/approvals", label: "Approve girls", short: "Approve", icon: "shield" },
  { href: "/users", label: "App users", short: "Users", icon: "users" },
  { href: "/chats", label: "Chats", short: "Chats", icon: "chat" },
  { href: "/calls", label: "Calls", short: "Calls", icon: "video" },
  { href: "/withdrawals", label: "Withdrawals", short: "Payouts", icon: "wallet" },
  { href: "/reports", label: "Reports", short: "Reports", icon: "flag" },
  { href: "/prices", label: "Prices & timings", short: "Prices", icon: "sliders" },
  { href: "/settings", label: "Settings", short: "Settings", icon: "settings" },
];

export default function AdminShell({
  children,
  pendingCount,
}: {
  children: React.ReactNode;
  /** Pass this when the page loads that number itself. null means it is still loading. */
  pendingCount?: number | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [fetchedCount, setFetchedCount] = useState(0);
  const badge = pendingCount ?? fetchedCount;
  const [menuOpen, setMenuOpen] = useState(false); // side menu on phones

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

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="app">
      <aside className="side">
        <nav className="sb" aria-label="Admin menu">
          <div className="sb-brand">
            <button
              type="button"
              className="icon-btn sb-menu"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Icon name="menu" />
            </button>
            <span className="sb-logo">
              <Icon name="video" />
            </span>
            <span className="col">
              <span className="sb-name">Mitra</span>
              <span className="sm mut">Admin panel</span>
            </span>
            <button type="button" className="icon-btn sb-out" onClick={handleLogout} aria-label="Log out" title="Log out">
              <Icon name="logout" />
            </button>
          </div>

          <div className="sb-nav">
            <span className="sb-cap">Menu</span>
            {links.map((link) => {
              const active = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`sb-i ${active ? "on" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  <span className="sb-ic">
                    <Icon name={link.icon} />
                  </span>
                  <span className="lbl-full">{link.label}</span>
                  <span className="lbl-short">{link.short}</span>
                  {link.href === "/approvals" && badge > 0 && <span className="bd">{badge}</span>}
                </Link>
              );
            })}
          </div>

          <div className="sb-foot">
            <span className="av">A</span>
            <span className="col">
              <span style={{ fontWeight: 600, lineHeight: "22px" }}>Admin</span>
              <span className="sm mut">Super admin</span>
            </span>
          </div>
        </nav>
      </aside>

      <main className="main">{children}</main>

      {menuOpen && (
        <div className="drawer-bg" onClick={() => setMenuOpen(false)}>
          <nav className="drawer" aria-label="All menus" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-h">
              <span className="av">A</span>
              <span className="col">
                <span style={{ fontWeight: 600, lineHeight: "22px" }}>Admin</span>
                <span className="sm mut">Super admin</span>
              </span>
              <button type="button" className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                <Icon name="close" />
              </button>
            </div>

            {links.map((link) => {
              const active = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`dr-i ${active ? "on" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon name={link.icon} />
                  <span>{link.label}</span>
                  {link.href === "/approvals" && badge > 0 && <span className="pill wa">{badge}</span>}
                </Link>
              );
            })}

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
