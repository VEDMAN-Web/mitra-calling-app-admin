"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import DiamondPacks from "@/components/DiamondPacks";
import SampleTag from "@/components/SampleTag";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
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
  // Rupees per diamond of the real packs, reported by the packs table below.
  const [rates, setRates] = useState<number[]>([]);

  // The price of a call per minute is real: it is read from and saved to the backend on its own.
  const [savedRate, setSavedRate] = useState<number | null>(null);
  const [rateText, setRateText] = useState("");
  const [rateError, setRateError] = useState(false);
  const [savingRate, setSavingRate] = useState(false);

  const loadRate = useCallback(async () => {
    setRateError(false);
    const res = await adminFetch("/api/admin/call-rates").catch(() => null);
    const rate = res?.ok ? Number((await res.json()).callRates?.ratePerMinute) : NaN;
    if (!Number.isFinite(rate)) return setRateError(true);
    setSavedRate(rate);
    setRateText(String(rate));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    loadRate();
  }, [loadRate]);

  const price = Number(rateText);
  const rateValid = rateText.trim() !== "" && Number.isFinite(price) && price >= 0;
  const rateChanged = savedRate !== null && rateText.trim() !== String(savedRate);

  async function saveRate() {
    if (!rateValid) return setToast("Write the price as a number, 0 or more.");
    setSavingRate(true);
    const res = await adminFetch("/api/admin/call-rates", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ratePerMinute: price }),
    }).catch(() => null);
    setSavingRate(false);
    if (!res?.ok) {
      const message = res ? (await res.json().catch(() => null))?.message : null;
      return setToast(message ?? "Could not save the price. Try again.");
    }
    setSavedRate(price);
    setRateText(String(price));
    setToast("Call price saved. It is used from the next call.");
  }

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
              <span className="h3">Video call with a girl</span>
              <p className="desc">Taken every minute while he talks to a girl. This price is live: press Save price after you change it.</p>
            </div>
            <div className="field">
              {savedRate === null && !rateError ? (
                <Sk h={56} r={12} />
              ) : rateError ? (
                <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
                  Could not load the price.
                  <button type="button" className="btn btn-s btn-sm" onClick={loadRate}>
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <Amount big label="Call price per minute" after="diamonds per minute" value={rateText} onChange={setRateText} />
                  <span className="hint" style={rateText.trim() !== "" && !rateValid ? { color: "var(--er)" } : undefined}>
                    {rateText.trim() !== "" && !rateValid ? "Write a number, 0 or more." : rupees}
                  </span>
                  <span className="row" style={{ gap: 8, marginTop: 4 }}>
                    <button type="button" className="btn btn-p btn-sm" disabled={!rateChanged || !rateValid || savingRate} onClick={saveRate}>
                      {savingRate ? "Saving…" : "Save price"}
                    </button>
                    {rateChanged && (
                      <button type="button" className="btn btn-s btn-sm" disabled={savingRate} onClick={() => setRateText(String(savedRate))}>
                        Undo
                      </button>
                    )}
                  </span>
                </>
              )}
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

        <DiamondPacks onRates={setRates} />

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
