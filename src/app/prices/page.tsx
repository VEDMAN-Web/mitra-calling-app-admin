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

export default function PricesPage() {
  const [form, setForm] = useState(settingsSample);
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  // Rupees per diamond of the real packs, reported by the packs table below.
  const [rates, setRates] = useState<number[]>([]);

  // Call price & partner INR-per-diamond rates are real and persisted via /api/admin/call-rates.
  const [savedRate, setSavedRate] = useState<number | null>(null);
  const [rateText, setRateText] = useState("");
  const [savedCallInr, setSavedCallInr] = useState<number | null>(null);
  const [callInrText, setCallInrText] = useState("");
  const [savedGiftInr, setSavedGiftInr] = useState<number | null>(null);
  const [giftInrText, setGiftInrText] = useState("");
  const [savedUnarchiveHours, setSavedUnarchiveHours] = useState<number | null>(null);
  const [unarchiveHoursText, setUnarchiveHoursText] = useState("");
  const [rateError, setRateError] = useState(false);
  const [savingRate, setSavingRate] = useState(false);

  const loadRate = useCallback(async () => {
    setRateError(false);
    const res = await adminFetch("/api/admin/call-rates").catch(() => null);
    const data = res?.ok ? ((await res.json()).callRates as {
      ratePerMinute?: number;
      partnerInrPerCallDiamond?: number;
      partnerInrPerGiftDiamond?: number;
      realPartnerUnarchiveHours?: number;
    }) : null;
    const rate = Number(data?.ratePerMinute);
    const callInr = Number(data?.partnerInrPerCallDiamond);
    const giftInr = Number(data?.partnerInrPerGiftDiamond);
    const unarchiveHours = Number(data?.realPartnerUnarchiveHours ?? 4);
    if (!Number.isFinite(rate) || !Number.isFinite(callInr) || !Number.isFinite(giftInr) || !Number.isFinite(unarchiveHours)) {
      return setRateError(true);
    }
    setSavedRate(rate);
    setRateText(String(rate));
    setSavedCallInr(callInr);
    setCallInrText(String(callInr));
    setSavedGiftInr(giftInr);
    setGiftInrText(String(giftInr));
    setSavedUnarchiveHours(unarchiveHours);
    setUnarchiveHoursText(String(unarchiveHours));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    loadRate();
  }, [loadRate]);

  const price = Number(rateText);
  const rateValid = rateText.trim() !== "" && Number.isFinite(price) && price >= 0;
  const rateChanged = savedRate !== null && rateText.trim() !== String(savedRate);

  const callInr = Number(callInrText);
  const callInrValid = callInrText.trim() !== "" && Number.isFinite(callInr) && callInr >= 0;
  const callInrChanged = savedCallInr !== null && callInrText.trim() !== String(savedCallInr);

  const giftInr = Number(giftInrText);
  const giftInrValid = giftInrText.trim() !== "" && Number.isFinite(giftInr) && giftInr >= 0;
  const giftInrChanged = savedGiftInr !== null && giftInrText.trim() !== String(savedGiftInr);

  const unarchiveHours = Number(unarchiveHoursText);
  const unarchiveHoursValid = unarchiveHoursText.trim() !== "" && Number.isFinite(unarchiveHours) && unarchiveHours >= 0;
  const unarchiveHoursChanged = savedUnarchiveHours !== null && unarchiveHoursText.trim() !== String(savedUnarchiveHours);

  async function saveRates(payload: {
    ratePerMinute?: number;
    partnerInrPerCallDiamond?: number;
    partnerInrPerGiftDiamond?: number;
    realPartnerUnarchiveHours?: number;
  }, successMsg: string) {
    setSavingRate(true);
    const res = await adminFetch("/api/admin/call-rates", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);
    setSavingRate(false);
    if (!res?.ok) {
      const message = res ? (await res.json().catch(() => null))?.message : null;
      return setToast(message ?? "Could not save the rate. Try again.");
    }
    const updated = (await res.json()).callRates as {
      ratePerMinute: number;
      partnerInrPerCallDiamond: number;
      partnerInrPerGiftDiamond: number;
      realPartnerUnarchiveHours: number;
    };
    setSavedRate(updated.ratePerMinute);
    setRateText(String(updated.ratePerMinute));
    setSavedCallInr(updated.partnerInrPerCallDiamond);
    setCallInrText(String(updated.partnerInrPerCallDiamond));
    setSavedGiftInr(updated.partnerInrPerGiftDiamond);
    setGiftInrText(String(updated.partnerInrPerGiftDiamond));
    setSavedUnarchiveHours(updated.realPartnerUnarchiveHours);
    setUnarchiveHoursText(String(updated.realPartnerUnarchiveHours));
    setToast(successMsg);
  }

  function saveRate() {
    if (!rateValid) return setToast("Write the price as a number, 0 or more.");
    void saveRates({ ratePerMinute: price }, "Call price saved. It is used from the next call.");
  }

  function savePartnerCallInr() {
    if (!callInrValid) return setToast("Write the call rupee rate as a number, 0 or more.");
    void saveRates({ partnerInrPerCallDiamond: callInr }, "Partner call diamond rate saved.");
  }

  function savePartnerGiftInr() {
    if (!giftInrValid) return setToast("Write the gift rupee rate as a number, 0 or more.");
    void saveRates({ partnerInrPerGiftDiamond: giftInr }, "Partner gift diamond rate saved.");
  }

  function saveUnarchiveHours() {
    if (!unarchiveHoursValid) return setToast("Write hours as a number, 0 or more.");
    void saveRates(
      { realPartnerUnarchiveHours: unarchiveHours },
      "Real partner unarchive timing saved."
    );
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
              <span className="h3">Call diamond pay</span>
              <p className="desc">Live INR paid to a real girl for each call diamond deducted from the user.</p>
            </div>
            <div className="field">
              {savedCallInr === null && !rateError ? (
                <Sk h={56} r={12} />
              ) : rateError ? (
                <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
                  Could not load the rate.
                  <button type="button" className="btn btn-s btn-sm" onClick={loadRate}>
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <Amount big label="Call rupee per diamond" before="₹" after="per diamond" value={callInrText} onChange={setCallInrText} />
                  <span className="hint" style={callInrText.trim() !== "" && !callInrValid ? { color: "var(--er)" } : undefined}>
                    {callInrText.trim() !== "" && !callInrValid
                      ? "Write a number, 0 or more."
                      : rateValid
                        ? `= ₹${(price * callInr).toFixed(2)} per minute (at ${price} diamonds/min)`
                        : "—"}
                  </span>
                  <span className="row" style={{ gap: 8, marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-p btn-sm"
                      disabled={!callInrChanged || !callInrValid || savingRate}
                      onClick={savePartnerCallInr}
                    >
                      {savingRate ? "Saving…" : "Save rate"}
                    </button>
                    {callInrChanged && (
                      <button type="button" className="btn btn-s btn-sm" disabled={savingRate} onClick={() => setCallInrText(String(savedCallInr))}>
                        Undo
                      </button>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="setrow">
            <div>
              <span className="h3">Gift bonus</span>
              <p className="desc">Live INR paid to a real girl for every diamond users spend on gifts for her.</p>
            </div>
            <div className="field">
              {savedGiftInr === null && !rateError ? (
                <Sk h={56} r={12} />
              ) : rateError ? (
                <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
                  Could not load the rate.
                  <button type="button" className="btn btn-s btn-sm" onClick={loadRate}>
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <Amount big label="Gift bonus per diamond" before="₹" after="per diamond" value={giftInrText} onChange={setGiftInrText} />
                  <span className="hint" style={giftInrText.trim() !== "" && !giftInrValid ? { color: "var(--er)" } : undefined}>
                    {giftInrText.trim() !== "" && !giftInrValid
                      ? "Write a number, 0 or more."
                      : `= ₹${(100 * giftInr).toFixed(2)} for a 100-diamond Rose gift`}
                  </span>
                  <span className="row" style={{ gap: 8, marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-p btn-sm"
                      disabled={!giftInrChanged || !giftInrValid || savingRate}
                      onClick={savePartnerGiftInr}
                    >
                      {savingRate ? "Saving…" : "Save rate"}
                    </button>
                    {giftInrChanged && (
                      <button type="button" className="btn btn-s btn-sm" disabled={savingRate} onClick={() => setGiftInrText(String(savedGiftInr))}>
                        Undo
                      </button>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>
        </section>

        <DiamondPacks onRates={setRates} />

        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">Profile timings</h2>
              <p className="desc">Live timing controls applied across Discover, Favorites, and video calls.</p>
            </div>
          </div>
          <div className="setrow">
            <div>
              <span className="h3">Real girl unarchive time</span>
              <p className="desc">
                When all call videos of a real partner (isReal) are watched, she archives for that user and automatically
                unarchives after these hours (default 4 hours). Fake partners stay archived permanently.
              </p>
            </div>
            <div className="field">
              {savedUnarchiveHours === null && !rateError ? (
                <Sk h={56} r={12} />
              ) : rateError ? (
                <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
                  Could not load timing.
                  <button type="button" className="btn btn-s btn-sm" onClick={loadRate}>
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  <Amount big label="Real girl unarchive hours" after="hours" value={unarchiveHoursText} onChange={setUnarchiveHoursText} />
                  <span className="hint" style={unarchiveHoursText.trim() !== "" && !unarchiveHoursValid ? { color: "var(--er)" } : undefined}>
                    {unarchiveHoursText.trim() !== "" && !unarchiveHoursValid
                      ? "Write a number, 0 or more."
                      : unarchiveHours === 0
                        ? "Unarchives immediately (useful for testing)"
                        : `Unarchives after ${unarchiveHours} hour${unarchiveHours === 1 ? "" : "s"}`}
                  </span>
                  <span className="row" style={{ gap: 8, marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-p btn-sm"
                      disabled={!unarchiveHoursChanged || !unarchiveHoursValid || savingRate}
                      onClick={saveUnarchiveHours}
                    >
                      {savingRate ? "Saving…" : "Save timing"}
                    </button>
                    {unarchiveHoursChanged && (
                      <button
                        type="button"
                        className="btn btn-s btn-sm"
                        disabled={savingRate}
                        onClick={() => setUnarchiveHoursText(String(savedUnarchiveHours))}
                      >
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
      </div>

      <Toast text={toast} onDone={hideToast} />
    </AdminShell>
  );
}
