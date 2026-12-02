"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { fileUrl, slots, VIP_PARTNERS } from "@/lib/profile";
import { SHOW_SAMPLE, sampleVipProfiles } from "@/lib/sample";
import type { Partner } from "@/lib/types";

const steps = [
  ["Who is she?", "Girl, name, age"],
  ["Photos", "4 files"],
  ["Check & publish", "Final check"],
];

function Loading() {
  return (
    <div className="card col" style={{ gap: 20 }} aria-busy="true">
      <Sk w="35%" h={20} />
      <Sk h={48} r={12} />
      <Sk h={48} r={12} />
      <Sk h={110} r={12} />
    </div>
  );
}

export default function ProfileEditorPage() {
  return (
    <AdminShell>
      {/* The address (?id=) is only known in the browser. */}
      <Suspense fallback={<Loading />}>
        <Loader />
      </Suspense>
    </AdminShell>
  );
}

function Loader() {
  const id = useSearchParams().get("id");
  const [girls, setGirls] = useState<Partner[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch(VIP_PARTNERS).catch(() => null);
    if (!res?.ok) {
      setLoadError(true);
      return;
    }
    const list: Partner[] = (await res.json()).partners;
    setGirls(list.length === 0 && SHOW_SAMPLE ? sampleVipProfiles() : list);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  if (loadError)
    return (
      <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
        Could not load the girls.
        <button type="button" className="btn btn-s btn-sm" onClick={load}>
          Try again
        </button>
      </div>
    );
  if (!girls) return <Loading />;
  return <Editor key={id ?? "new"} girls={girls} start={girls.find((g) => g._id === id)} />;
}

function formFrom(girl?: Partner) {
  return {
    girlId: girl?._id ?? "",
    name: girl?.name ?? "",
    age: girl?.age ? String(girl.age) : "",
    languages: girl?.languages?.join(", ") ?? "",
    city: "",
    about: girl?.bio ?? "",
  };
}

type Media = { src: string; video: boolean };

const mediaFrom = (girl?: Partner): (Media | null)[] =>
  slots.map((slot) => {
    const path = slot.get(girl);
    return path ? { src: fileUrl(path)!, video: /\.(mp4|webm|mov)$/i.test(path) } : null;
  });

function Editor({ girls, start }: { girls: Partner[]; start?: Partner }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() => formFrom(start));
  const [media, setMedia] = useState(() => mediaFrom(start));
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => () => setToast(null), []);
  const hideToast = useCallback(() => setToast(null), []);

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  function pickGirl(id: string) {
    const girl = girls.find((g) => g._id === id);
    setForm(formFrom(girl));
    setMedia(mediaFrom(girl));
  }

  function pickFile(index: number, file?: File) {
    if (!file) return;
    setMedia((list) =>
      list.map((m, i) => (i === index ? { src: URL.createObjectURL(file), video: file.type.startsWith("video") } : m)),
    );
  }

  const checks = [
    {
      ok: Boolean(form.girlId && form.name.trim() && Number(form.age) >= 18 && form.languages.trim()),
      done: "Girl, name, age (18+) and languages are filled in",
      fix: "Choose the girl and fill in name, age (18 or more) and languages",
      step: 0,
    },
    { ok: Boolean(media[0] && media[1]), done: "Card photo and profile cover are uploaded", fix: "Card photo or profile cover is missing", step: 1 },
    { ok: Boolean(media[2] && media[3]), done: "Extra items 1 and 2 are uploaded", fix: "An extra item is missing", step: 1 },
  ];
  const bad = checks.filter((c) => !c.ok).length;
  const last = step === steps.length - 1;
  const notSaved = "Not saved. The upload API is not ready yet.";

  return (
    <div className="wrap">
      <header className="ph">
        <div className="ph-t">
          <h1>{start ? `Edit ${start.name}` : "Add a profile"}</h1>
          <p className="desc">Three short steps for a real girl&apos;s VIP profile. The profile goes live only after the last step.</p>
        </div>
        <div className="ph-act">
          <button type="button" className="btn btn-s" onClick={() => setToast(notSaved)}>
            Save and finish later
          </button>
        </div>
      </header>

      <ol className="steps" aria-label="Steps">
        {steps.map(([title, sub], i) => (
          <li key={title}>
            <button
              type="button"
              className={`step ${i === step ? "on" : i < step ? "done" : ""}`}
              aria-current={i === step ? "step" : undefined}
              onClick={() => setStep(i)}
            >
              <span className="n">{i < step ? "✓" : i + 1}</span>
              <span className="col">
                <span style={{ fontWeight: 600, lineHeight: "22px" }}>{title}</span>
                <span className="sm mut">{sub}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">Who is she?</h2>
              <p className="desc">Choose the real girl first. Only approved girls are shown in this list.</p>
            </div>
          </div>
          <label className="field" style={{ maxWidth: 480 }}>
            <span className="lbl">Which real girl is this?</span>
            <select className="select" value={form.girlId} onChange={(e) => pickGirl(e.target.value)}>
              <option value="">Choose a girl</option>
              {girls.map((g) => (
                <option key={g._id} value={g._id}>
                  {g.name}
                  {g.partnerCode ? ` · ${g.partnerCode}` : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="g2" style={{ gap: 20, marginTop: 24 }}>
            <label className="field">
              <span className="lbl">Name shown in the app</span>
              <input className="input" value={form.name} onChange={(e) => set("name", e.target.value)} />
              <span className="hint">First name only. Do not use a real surname.</span>
            </label>
            <label className="field">
              <span className="lbl">Age</span>
              <input className="input num" inputMode="numeric" value={form.age} onChange={(e) => set("age", e.target.value)} />
              <span className="hint">Must be 18 or more.</span>
            </label>
            <label className="field">
              <span className="lbl">Languages she speaks</span>
              <input className="input" value={form.languages} onChange={(e) => set("languages", e.target.value)} />
              <span className="hint">Separate them with commas.</span>
            </label>
            <label className="field">
              <span className="lbl">City (optional)</span>
              <input className="input" placeholder="e.g. Pune" value={form.city} onChange={(e) => set("city", e.target.value)} />
            </label>
          </div>
          <label className="field" style={{ marginTop: 20 }}>
            <span className="row" style={{ justifyContent: "space-between" }}>
              <span className="lbl">About her</span>
              <span className="hint num">{form.about.length} / 150</span>
            </span>
            <textarea className="textarea" maxLength={150} value={form.about} onChange={(e) => set("about", e.target.value)} />
            <span className="hint">Shown under her photo. Keep it short and friendly.</span>
          </label>
        </section>
      )}

      {step === 1 && (
        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">Photos and videos for her profile</h2>
              <p className="desc">Upload 4 files. The small phone next to each box shows where that file appears in the app.</p>
            </div>
          </div>
          <div className="g4">
            {slots.map((slot, i) => {
              const m = media[i];
              return (
                <div key={slot.title} className="col" style={{ gap: 12 }}>
                  <div className="row slot-h" style={{ alignItems: "flex-start" }}>
                    <span className="phone" aria-hidden="true">
                      <i style={{ height: 10 }} className={slot.zone[0] ? "hl" : ""} />
                      <i style={{ flex: 1 }} className={slot.zone[1] ? "hl" : ""} />
                      <i style={{ height: 26 }} className={slot.zone[2] ? "hl" : ""} />
                    </span>
                    <span className="col" style={{ gap: 4 }}>
                      <span style={{ fontWeight: 600, lineHeight: "22px" }}>{slot.title}</span>
                      <span className="desc sm">{slot.where}</span>
                    </span>
                  </div>
                  <label className={`drop upload ${m ? "has" : ""}`}>
                    {m && (m.video ? <video src={m.src} muted playsInline /> : <img src={m.src} alt={slot.title} />)}
                    <span className="over">
                      <Icon name="image" size={24} />
                      <span>{m ? "Uploaded · Replace" : "Upload a file"}</span>
                      <span className="sm" style={{ fontWeight: 500 }}>
                        {slot.rule}
                      </span>
                    </span>
                    <input type="file" accept={slot.accept} onChange={(e) => pickFile(i, e.target.files?.[0])} />
                  </label>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {last && (
        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">Check and publish</h2>
              <p className="desc">Everything must be green before she can go live. Press “Fix this” to jump to the step with the problem.</p>
            </div>
          </div>
          <div className={`alert ${bad ? "er" : "in"}`} style={{ marginBottom: 8 }}>
            {bad ? `You cannot publish yet. ${bad} thing${bad === 1 ? " needs" : "s need"} fixing first.` : "Everything is ready."}
          </div>
          <div className="list">
            {checks.map((c) => (
              <div key={c.done} className="li" style={{ minHeight: 64 }}>
                <span className={`pill ${c.ok ? "ok" : "er"}`}>{c.ok ? "Done" : "Fix"}</span>
                <span className="grow">{c.ok ? c.done : c.fix}</span>
                {!c.ok && (
                  <button type="button" className="btn btn-s btn-sm" onClick={() => setStep(c.step)}>
                    Fix this
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="bar">
        <button type="button" className={`btn ${step === 0 ? "off" : "btn-s"}`} disabled={step === 0} onClick={() => setStep(step - 1)}>
          <Icon name="left" />
          Back
        </button>
        <span className="sm mut">
          Step {step + 1} of {steps.length}
        </span>
        <button
          type="button"
          className={`btn ${last && bad ? "off" : "btn-p"}`}
          disabled={Boolean(last && bad)}
          onClick={() => (last ? setToast("Not published. The upload API is not ready yet.") : setStep(step + 1))}
        >
          {last ? "Publish profile" : "Next step"}
        </button>
      </div>

      <Toast text={toast} onDone={hideToast} />
    </div>
  );
}
