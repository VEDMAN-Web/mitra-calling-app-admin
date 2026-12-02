"use client";

import { useCallback, useLayoutEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import SampleTag from "@/components/SampleTag";
import Toast from "@/components/Toast";
import { settingsSample } from "@/lib/sample";

/** A number box with a word before or after it. */
function Amount({
  value,
  onChange,
  label,
  before,
  after,
  big,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  before?: string;
  after?: string;
  big?: boolean;
}) {
  return (
    <span className={`ig ${big ? "big" : ""}`}>
      {before && <span className="unit">{before}</span>}
      <input value={value} inputMode="decimal" aria-label={label} onChange={(e) => onChange(e.target.value)} />
      {after && <span className="unit">{after}</span>}
    </span>
  );
}

export default function SettingsPage() {
  const [form, setForm] = useState(settingsSample);
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setPack = (index: number, change: Partial<(typeof form.packs)[number]>) =>
    set("packs", form.packs.map((p, i) => (i === index ? { ...p, ...change } : p)));

  // Rupees per diamond, taken from the packs on this page.
  const rate = (p: { price: string; diamonds: string }) => Number(p.price) / Number(p.diamonds);
  const rates = form.packs.filter((p) => p.shown).map(rate).filter((r) => Number.isFinite(r) && r > 0);
  const price = Number(form.realCallPrice);
  const rupees =
    rates.length && price > 0
      ? `About ₹${Math.round(price * Math.min(...rates))} to ₹${Math.round(price * Math.max(...rates))} per minute`
      : "—";

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Prices &amp; timings</h1>
            <p className="desc">
              Change a number, then press Save changes. Every price is in diamonds, with a rough rupee value under it so
              you can compare.
            </p>
          </div>
          <div className="ph-act">
            <SampleTag text="Sample numbers" />
            <button type="button" className="btn btn-s" onClick={() => setForm(settingsSample)}>
              Undo changes
            </button>
            <button
              type="button"
              className="btn btn-p"
              onClick={() => setToast("Not saved. The settings API is not ready yet.")}
            >
              Save changes
            </button>
          </div>
        </header>

        <div className="alert wa">
          <p className="desc">
            <strong>Only the Super admin should change this page.</strong> Every change affects money and every user at the
            same time. New numbers are used from the next call.
          </p>
        </div>

        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">What things cost the user</h2>
              <p className="desc">All prices are in diamonds. The grey line under each box shows roughly what that is in rupees.</p>
            </div>
          </div>
          <div className="setrow">
            <div>
              <span className="h3">Real call with a VIP girl</span>
              <p className="desc">Taken every minute while he talks to a real girl.</p>
            </div>
            <div className="field">
              <Amount big label="Real call price" after="diamonds" value={form.realCallPrice} onChange={(v) => set("realCallPrice", v)} />
              <span className="hint">{rupees}</span>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">What we pay the real girls</h2>
              <p className="desc">Girls see these numbers in their Partner app. Tell them before you change anything.</p>
            </div>
          </div>
          <div className="setrow">
            <div>
              <span className="h3">Daily fixed pay</span>
              <p className="desc">Paid for every day she was online.</p>
            </div>
            <div className="field">
              <Amount big label="Daily fixed pay" before="₹" after="per day" value={form.dailyPay} onChange={(v) => set("dailyPay", v)} />
              <span className="hint" style={{ color: "var(--ok)", fontWeight: 600 }}>
                Agreed
              </span>
            </div>
          </div>
          <div className="setrow">
            <div>
              <span className="h3">Gift bonus</span>
              <p className="desc">Paid for every diamond users spend on gifts for her.</p>
            </div>
            <div className="field">
              <Amount big label="Gift bonus" before="₹" after="per diamond" value={form.giftBonus} onChange={(v) => set("giftBonus", v)} />
              <span className="hint" style={{ color: "var(--wa)", fontWeight: 600 }}>
                Temporary number. Waiting for the Super admin to decide.
              </span>
            </div>
          </div>
        </section>

        <section className="card flush">
          <div className="card-h" style={{ padding: "16px 24px 0" }}>
            <div>
              <h2 className="h2">Diamond packs users can buy</h2>
              <p className="desc">Shown on the Buy diamonds screen in this order. Turn a pack off to hide it without deleting it.</p>
            </div>
            <button
              type="button"
              className="btn btn-s btn-sm"
              onClick={() => set("packs", [...form.packs, { price: "", diamonds: "", shown: false }])}
            >
              Add a pack
            </button>
          </div>
          <div className="tscroll" style={{ borderTop: "1px solid var(--bd)" }}>
            <table className="table packs">
              <thead>
                <tr>
                  <th>Price</th>
                  <th>Diamonds he gets</th>
                  <th className="r">Rupees per diamond</th>
                  <th className="act">Show in app</th>
                </tr>
              </thead>
              <tbody>
                {form.packs.map((pack, i) => (
                  <tr key={i}>
                    <td>
                      <Amount label="Price" before="₹" value={pack.price} onChange={(v) => setPack(i, { price: v })} />
                    </td>
                    <td>
                      <Amount label="Diamonds" after="diamonds" value={pack.diamonds} onChange={(v) => setPack(i, { diamonds: v })} />
                    </td>
                    <td className="r num mut per">{Number.isFinite(rate(pack)) && rate(pack) > 0 ? `₹${rate(pack).toFixed(2)}` : "—"}</td>
                    <td className="act">
                      <button
                        type="button"
                        className={`sw ${pack.shown ? "on" : ""}`}
                        role="switch"
                        aria-checked={pack.shown}
                        aria-label="Show pack"
                        onClick={() => setPack(i, { shown: !pack.shown })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">Gifts</h2>
              <p className="desc">Users send these to real girls during a call. The girl gets her gift bonus for every diamond spent on gifts.</p>
            </div>
          </div>
          <div className="g3 gifts">
            {form.gifts.map((gift, i) => (
              <div key={gift.name} className="field gift">
                <span className="lbl">{gift.name}</span>
                <Amount
                  big
                  label={`${gift.name} price`}
                  after="diamonds"
                  value={gift.diamonds}
                  onChange={(v) => set("gifts", form.gifts.map((g, j) => (j === i ? { ...g, diamonds: v } : g)))}
                />
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">App connections</h2>
              <p className="desc">Your developer sets these up once. You only need to check that each one says Working.</p>
            </div>
          </div>
          <div className="list">
            {form.connections.map((c) => (
              <div key={c.name} className="li">
                <span className="grow col">
                  <span style={{ fontWeight: 600 }}>{c.name}</span>
                  <span className="sm mut">{c.what}</span>
                </span>
                <span className={`pill ${c.tone}`}>
                  <span className="dot" />
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Toast text={toast} onDone={hideToast} />
    </AdminShell>
  );
}
