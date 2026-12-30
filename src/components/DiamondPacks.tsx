"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";

type Pack = {
  _id: string;
  id: string;
  label: string;
  priceInr: number;
  diamonds: number;
  bestValue?: boolean;
  vipUnlock?: boolean;
};

// What the admin is typing. Numbers stay as text until they are saved.
// The "Unlocks VIP" switch is hidden in the screen. The value each pack already has is kept and sent back unchanged when a row is saved.
type Draft = { label: string; price: string; diamonds: string; bestValue: boolean; vipUnlock: boolean };

const draftOf = (p: Pack): Draft => ({
  label: p.label,
  price: String(p.priceInr),
  diamonds: String(p.diamonds),
  bestValue: Boolean(p.bestValue),
  vipUnlock: Boolean(p.vipUnlock),
});

const perDiamond = (price: string, diamonds: string) => Number(price) / Number(diamonds);
const rupees = (n: number) => `₹${n.toFixed(2)}`;
const comingSoon = "Not available yet";

/** Diamond packs from the backend. Editing works. Adding and deleting are switched off for now. */
export default function DiamondPacks({ onRates }: { onRates?: (rates: number[]) => void }) {
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loadError, setLoadError] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch("/api/admin/diamond-packages").catch(() => null);
    if (!res?.ok) {
      setLoadError(true);
      return;
    }
    const list: Pack[] = (await res.json()).packages;
    setPacks(list);
    setDrafts(Object.fromEntries(list.map((p) => [p._id, draftOf(p)])));
    setErrors({});
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  // Tell the page the real rupees-per-diamond, so it can show what a call costs in rupees.
  const rates = useMemo(() => packs?.map((p) => p.priceInr / p.diamonds).filter((r) => r > 0) ?? [], [packs]);
  useEffect(() => {
    if (packs) onRates?.(rates);
  }, [packs, rates, onRates]);

  const change = (id: string, patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const problem = (d: Draft) => {
    if (!d.label.trim()) return "Give the pack a name.";
    if (!(Number(d.price) > 0)) return "Price must be more than 0.";
    if (!Number.isInteger(Number(d.diamonds)) || Number(d.diamonds) < 1) return "Diamonds must be a whole number, 1 or more.";
    return null;
  };

  async function save(pack: Pack) {
    const d = drafts[pack._id];
    const bad = problem(d);
    if (bad) {
      setErrors((e) => ({ ...e, [pack._id]: bad }));
      return;
    }
    setSavingId(pack._id);
    setErrors((e) => ({ ...e, [pack._id]: "" }));
    const res = await adminFetch(`/api/admin/diamond-packages/${pack._id}`, {
      method: "PATCH",
      body: JSON.stringify({
        label: d.label.trim(),
        priceInr: Number(d.price),
        diamonds: Number(d.diamonds),
        bestValue: d.bestValue,
        vipUnlock: d.vipUnlock,
      }),
    }).catch(() => null);
    setSavingId(null);
    if (!res?.ok) {
      const message = res ? (await res.json().catch(() => null))?.message : null;
      setErrors((e) => ({ ...e, [pack._id]: message ?? "Could not save. Try again." }));
      return;
    }
    setToast(`${d.label.trim()} saved.`);
    setEditingId(null);
    load(); // show exactly what the backend now has
  }

  return (
    <section className="card flush">
      <div className="card-h" style={{ padding: "16px 24px 0" }}>
        <div>
          <h2 className="h2">Diamond packs users can buy</h2>
          <p className="desc">
            Shown on the Buy diamonds screen. These are the real packs. Press Save on a row and the app uses the new
            numbers.
          </p>
        </div>
        <button type="button" className="btn btn-s btn-sm off" disabled title={comingSoon}>
          Add a pack
        </button>
      </div>

      {loadError && (
        <div className="alert er" role="alert" style={{ margin: "0 24px 16px", alignItems: "center", justifyContent: "space-between" }}>
          Could not load the packs.
          <button type="button" className="btn btn-s btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      )}

      <div className="tscroll" style={{ borderTop: "1px solid var(--bd)" }}>
        <table className="table packs">
          <thead>
            <tr>
              <th>Pack name</th>
              <th>Price</th>
              <th>Diamonds he gets</th>
              <th className="r">₹ per diamond</th>
              <th>Best value</th>
              <th className="act">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {!packs &&
              !loadError &&
              [0, 1, 2, 3].map((i) => (
                <tr key={i} aria-hidden="true">
                  {[150, 120, 150, 60, 52, 52, 90].map((w, k) => (
                    <td key={k}>
                      <Sk w={w} h={k > 3 && k < 6 ? 32 : 44} r={k > 3 && k < 6 ? 999 : 12} />
                    </td>
                  ))}
                </tr>
              ))}

            {packs?.map((pack) => {
              const d = drafts[pack._id] ?? draftOf(pack);
              const base = draftOf(pack);
              const changed = (Object.keys(base) as (keyof Draft)[]).some((k) => base[k] !== d[k]);
              const isEditing = editingId === pack._id;
              const highlighted = isEditing || changed;
              const activeBox = highlighted ? { borderColor: "var(--p)", boxShadow: "0 0 0 3px var(--p-100)" } : undefined;
              const rate = perDiamond(d.price, d.diamonds);
              const busy = savingId === pack._id;
              return (
                <tr key={pack._id} className={highlighted ? "sel" : ""}>
                  <td className="c-name">
                    <label className="ig" style={activeBox}>
                      <input
                        id={`pack-name-${pack._id}`}
                        value={d.label}
                        aria-label="Pack name"
                        onFocus={() => setEditingId(pack._id)}
                        onChange={(e) => change(pack._id, { label: e.target.value })}
                      />
                    </label>
                  </td>
                  <td className="c-price">
                    <label className="ig" style={activeBox}>
                      <span className="unit">₹</span>
                      <input
                        value={d.price}
                        inputMode="decimal"
                        aria-label="Price"
                        onFocus={() => setEditingId(pack._id)}
                        onChange={(e) => change(pack._id, { price: e.target.value })}
                      />
                    </label>
                  </td>
                  <td className="c-dia">
                    <label className="ig" style={{ minWidth: 172, ...activeBox }}>
                      <input
                        value={d.diamonds}
                        inputMode="numeric"
                        aria-label="Diamonds"
                        onFocus={() => setEditingId(pack._id)}
                        onChange={(e) => change(pack._id, { diamonds: e.target.value })}
                      />
                      <span className="unit">diamonds</span>
                    </label>
                  </td>
                  <td className="r num mut per">{Number.isFinite(rate) && rate > 0 ? rupees(rate) : "—"}</td>
                  <td className="c-sw">
                    <span className="swl">
                      <button
                        type="button"
                        className={`sw ${d.bestValue ? "on" : ""}`}
                        role="switch"
                        aria-checked={d.bestValue}
                        aria-label="Best value tag"
                        onClick={() => change(pack._id, { bestValue: !d.bestValue })}
                      />
                      <span className="sm only-sm">Best value tag</span>
                    </span>
                  </td>
                  <td className="act c-act">
                    <span className="row" style={{ justifyContent: "flex-end", gap: 8, whiteSpace: "nowrap" }}>
                      {changed || isEditing ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-s btn-sm"
                            disabled={busy}
                            onClick={() => {
                              change(pack._id, base);
                              setEditingId(null);
                              setErrors((e) => ({ ...e, [pack._id]: "" }));
                            }}
                          >
                            {changed ? "Undo" : "Cancel"}
                          </button>
                          <button type="button" className="btn btn-p btn-sm" disabled={busy || !changed} onClick={() => save(pack)}>
                            {busy ? "Saving…" : "Save"}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-s btn-sm"
                          style={{ height: 36, padding: "0 12px", fontSize: 13 }}
                          title={`Edit ${pack.label}`}
                          aria-label={`Edit ${pack.label}`}
                          onClick={() => {
                            setEditingId(pack._id);
                            const el = document.getElementById(`pack-name-${pack._id}`) as HTMLInputElement | null;
                            el?.focus();
                          }}
                        >
                          <Icon name="edit" size={15} />
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 44, opacity: 0.45, cursor: "not-allowed" }}
                        disabled
                        title={comingSoon}
                        aria-label={`Delete ${pack.label} (${comingSoon.toLowerCase()})`}
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </span>
                    {errors[pack._id] && (
                      <span className="sm" style={{ display: "block", marginTop: 6, color: "var(--er)", fontWeight: 600 }} role="alert">
                        {errors[pack._id]}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {packs?.length === 0 && <p className="mut" style={{ padding: "16px 24px", margin: 0 }}>There are no diamond packs yet.</p>}
      </div>

      <Toast text={toast} onDone={hideToast} />
    </section>
  );
}
