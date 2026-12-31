"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import AdminShell from "@/components/AdminShell";
import Dialog from "@/components/Dialog";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { joinedOn, maskPhone, rupeesFromPaise } from "@/lib/format";
import type { User } from "@/lib/types";

const LIMIT = 20;
const MAX_GIFT = 10000;

function contact(user: User) {
  if (user.isGuest) return "Guest";
  if (user.phone) return maskPhone(user.phone);
  return user.email || "No phone or email";
}

/** Real money paid by this user. A dash if the backend does not send it. */
function spentText(user: User) {
  return typeof user.totalSpentPaise === "number" ? rupeesFromPaise(user.totalSpentPaise) : "—";
}

/** Same columns and card as the real screen, so nothing jumps when the data arrives. */
function UsersSkeleton() {
  return (
    <div className="split" role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <section className="card flush" aria-hidden="true">
        <table className="table users">
          <thead>
            <tr>
              <th>User</th>
              <th className="wide">Joined</th>
              <th className="r">Diamonds</th>
              <th className="r wide">Spent</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <tr key={i}>
                <td>
                  <div className="col" style={{ gap: 8 }}>
                    <Sk w={i % 2 ? 110 : 130} />
                    <Sk w={60} h={12} />
                  </div>
                </td>
                <td className="wide">
                  <Sk w={60} />
                </td>
                <td>
                  <div className="col" style={{ alignItems: "flex-end" }}>
                    <Sk w={34} />
                  </div>
                </td>
                <td className="wide">
                  <div className="col" style={{ alignItems: "flex-end" }}>
                    <Sk w={20} />
                  </div>
                </td>
                <td>
                  <Sk w={56} h={26} r={999} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <aside className="card person" aria-hidden="true">
        <div className="col" style={{ gap: 8 }}>
          <Sk w="60%" h={20} />
          <Sk w="45%" />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Sk h={68} r={12} />
          <Sk h={68} r={12} />
        </div>
        <Sk h={48} r={12} />
        <Sk h={48} r={12} />
      </aside>
    </div>
  );
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [shown, setShown] = useState(""); // which page and search the list on screen belongs to
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false); // the one-person view on small screens
  const [giftFor, setGiftFor] = useState<User | null>(null);
  const [notice, setNotice] = useState<{ id: string; text: string } | null>(null);
  const [blocking, setBlocking] = useState<User | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const latest = useRef(0);

  // Search while typing, after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = query.trim();
      if (next === search) return;
      setSearch(next);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, search]);

  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoadError(false);
    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    // The backend reads the search text as a pattern, so "+91" would crash it without this.
    if (search) params.set("search", search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const res = await adminFetch(`/api/admin/users?${params}`).catch(() => null);
    const data = res?.ok ? await res.json() : null;
    if (request !== latest.current) return; // a newer search has started
    if (!data) {
      setLoadError(true);
      return;
    }
    setUsers(data.users);
    setTotal(data.total);
    setShown(`${page}|${search}`);
  }, [page, search]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount/filter-change
    load();
  }, [load]);

  // Next.js keeps hidden pages in memory, so close popups when leaving.
  useLayoutEffect(() => {
    return () => {
      setSheet(false);
      setGiftFor(null);
      setBlocking(null);
      setNotice(null);
      setToast(null);
    };
  }, []);

  useEffect(() => {
    if (!sheet || giftFor || blocking) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet, giftFor, blocking]);

  const hideToast = useCallback(() => setToast(null), []);
  const closeBlock = useCallback(() => setBlocking(null), []);

  const loading = !loadError && (!users || shown !== `${page}|${search}`);
  const current = users?.find((u) => u._id === selectedId) ?? users?.[0];
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  function pick(id: string) {
    setSelectedId(id);
    setSheet(true);
    setNotice(null);
  }

  const detail = current && (
    <>
      <div style={{ overflowWrap: "anywhere" }}>
        <h2 className="h2">{current.name}</h2>
        <span className="sm mut">
          {contact(current)} · joined {joinedOn(current.createdAt)}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="fact">
          <span className="k">Diamonds left</span>
          <span className="v">{(current.diamondBalance ?? 0).toLocaleString("en-IN")}</span>
        </div>
        <div className="fact">
          <span className="k">Total spent</span>
          <span className="v">{spentText(current)}</span>
        </div>
      </div>

      {notice?.id === current._id && (
        <div className="alert in" role="status">
          {notice.text}
        </div>
      )}

      <div className="col" style={{ gap: 12 }}>
        <button type="button" className="btn btn-s btn-w" onClick={() => setGiftFor(current)}>
          Give free diamonds
        </button>
        <button type="button" className="btn btn-d btn-w" onClick={() => setBlocking(current)}>
          Block this user
        </button>
      </div>
    </>
  );

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>App users</h1>
            <p className="desc">
              Everyone who uses the Crush Call app, including guests. Click a row to see one person, help him with diamonds, or
              block him.
            </p>
          </div>
          <div className="ph-act">
            <label className="ig search">
              <Icon name="search" />
              <input
                type="search"
                placeholder="Name, phone or email"
                aria-label="Search users"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
        </header>

        {loadError && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load the users.
            <button type="button" className="btn btn-s btn-sm" onClick={load}>
              Try again
            </button>
          </div>
        )}

        {loading && <UsersSkeleton />}

        {!loading && users && users.length === 0 && (
          <div className="card mut">{search ? "No users match this search." : "No users yet."}</div>
        )}

        {!loading && users && current && (
          <div className="split">
            <div className="col" style={{ gap: 16, minWidth: 0 }}>
              <section className="card flush">
                <div className="tscroll">
                  <table className="table users">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th className="wide">Joined</th>
                        <th className="r">Diamonds</th>
                        <th className="r wide">Spent</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user) => (
                        <tr
                          key={user._id}
                          className={user._id === current._id ? "sel" : ""}
                          onClick={() => pick(user._id)}
                        >
                          <td>
                            <button type="button" className="rowbtn" aria-label={`Open ${user.name}`}>
                              <span style={{ fontWeight: 600 }}>{user.name}</span>
                              <span className="sm mut">{contact(user)}</span>
                            </button>
                          </td>
                          <td className="mut wide">{joinedOn(user.createdAt)}</td>
                          <td className="r num">{(user.diamondBalance ?? 0).toLocaleString("en-IN")}</td>
                          <td className="r num wide">{spentText(user)}</td>
                          <td>
                            {/* Nobody can be blocked yet, so everyone is active. */}
                            <span className="pill ok">Active</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {totalPages > 1 && (
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${page <= 1 ? "off" : "btn-s"}`}
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <span className="sm mut">
                    Page {page} of {totalPages} · {total} users
                  </span>
                  <button
                    type="button"
                    className={`btn btn-sm ${page >= totalPages ? "off" : "btn-s"}`}
                    disabled={page >= totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            <aside className="card person">{detail}</aside>
          </div>
        )}
      </div>

      {sheet && detail && (
        <div className="modal-bg person-bg" onClick={() => setSheet(false)}>
          <div className="modal person-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="icon-btn modal-x" onClick={() => setSheet(false)} aria-label="Close">
              <Icon name="close" />
            </button>
            {detail}
          </div>
        </div>
      )}

      {blocking && (
        <Dialog title={`Block ${blocking.name}?`} onClose={closeBlock}>
          <p className="desc">
            He will be logged out and cannot use the app again with this phone number. His unused diamonds are not
            refunded.
          </p>
          <div className="modal-b">
            <label className="field">
              <span className="lbl">Reason (only staff see this)</span>
              <select className="select">
                <option>Abusive to girls</option>
                <option>Fake or spam account</option>
                <option>Payment fraud</option>
                <option>Other</option>
              </select>
            </label>
          </div>
          <div className="modal-f">
            <button type="button" className="btn btn-s" onClick={closeBlock}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-dp"
              onClick={() => {
                closeBlock();
                setToast("Not blocked. The block API is not ready yet.");
              }}
            >
              Yes, block him
            </button>
          </div>
        </Dialog>
      )}

      <Toast text={toast} onDone={hideToast} />

      {giftFor && (
        <GiftModal
          user={giftFor}
          onClose={() => setGiftFor(null)}
          onGiven={(updated, amount) => {
            // Keep the spent amount: the save API does not send it back.
            setUsers((list) => list?.map((u) => (u._id === updated._id ? { ...u, ...updated } : u)) ?? null);
            setNotice({
              id: updated._id,
              text: `${amount} diamonds given. New balance: ${updated.diamondBalance}.`,
            });
            setGiftFor(null);
          }}
        />
      )}
    </AdminShell>
  );
}

function GiftModal({
  user,
  onClose,
  onGiven,
}: {
  user: User;
  onClose: () => void;
  onGiven: (updated: User, amount: number) => void;
}) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = Number(value);
  const valid = Number.isInteger(amount) && amount >= 1 && amount <= MAX_GIFT;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function give(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);

    // There is no "add diamonds" API yet, so read the newest balance and save the new total.
    const url = `/api/admin/users/${user._id}`;
    const read = await adminFetch(url).catch(() => null);
    if (!read?.ok) {
      setBusy(false);
      setError("Could not read the balance. Nothing was changed. Try again.");
      return;
    }
    const form = new FormData();
    form.append("diamondBalance", String(((await read.json()).user.diamondBalance ?? 0) + amount));
    const res = await adminFetch(url, { method: "PATCH", body: form }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError("Could not save. Check this user's balance before you try again.");
      return;
    }
    onGiven((await res.json()).user, amount);
  }

  return (
    <div className="modal-bg" onClick={() => !busy && onClose()}>
      <form className="modal" role="dialog" aria-modal="true" onSubmit={give} onClick={(e) => e.stopPropagation()} noValidate>
        <button type="button" className="icon-btn modal-x" onClick={onClose} disabled={busy} aria-label="Close">
          <Icon name="close" />
        </button>
        <h2>Give free diamonds</h2>
        <p className="desc">
          To {user.name}. Use this only to say sorry for a problem, for example a failed call.
        </p>
        <div className="modal-b">
          <label className="field">
            <span className="lbl">How many diamonds?</span>
            <span className="ig big">
              <input value={value} inputMode="numeric" placeholder="50" onChange={(e) => setValue(e.target.value)} />
              <span className="unit">diamonds</span>
            </span>
            <span className="hint">Maximum {MAX_GIFT} at a time.</span>
          </label>
          <label className="field">
            <span className="lbl">Why?</span>
            <select className="select">
              <option>Call failed or dropped</option>
              <option>Paid but got no diamonds</option>
              <option>Other</option>
            </select>
            <span className="hint">The reason is not saved yet.</span>
          </label>
          {error && (
            <div className="alert er" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="modal-f">
          <button type="button" className="btn btn-s" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={`btn ${valid ? "btn-p" : "off"}`} disabled={!valid || busy}>
            {busy ? "Giving…" : "Give diamonds"}
          </button>
        </div>
      </form>
    </div>
  );
}
