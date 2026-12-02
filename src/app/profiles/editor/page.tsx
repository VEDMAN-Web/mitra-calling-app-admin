"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import Dialog from "@/components/Dialog";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { fileUrl, GALLERY_MAX, GALLERY_MIN, MAX_IMAGE_MB, MAX_VIDEO_MB } from "@/lib/profile";
import { SHOW_SAMPLE, sampleVipProfiles } from "@/lib/sample";
import type { Partner } from "@/lib/types";

const steps = [
  ["Who is she?", "Name, age, languages"],
  ["Photos and video", "Card, cover, gallery"],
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
  // No id in the address means a new girl is being added.
  return id ? <EditLoader key={id} id={id} /> : <Editor key="new" />;
}

function EditLoader({ id }: { id: string }) {
  const [girl, setGirl] = useState<Partner | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    setProblem(null);
    if (id.startsWith("sample-")) {
      const sample = SHOW_SAMPLE ? sampleVipProfiles().find((p) => p._id === id) : undefined;
      if (sample) setGirl(sample);
      else setProblem("This sample girl is gone.");
      return;
    }
    const res = await adminFetch(`/api/admin/partners/${id}`).catch(() => null);
    if (res?.status === 404) return setProblem("This girl was not found. She may have been deleted.");
    if (!res?.ok) return setProblem("Could not load her. Try again.");
    setGirl((await res.json()).partner);
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  if (problem)
    return (
      <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
        {problem}
        <Link href="/profiles" className="btn btn-s btn-sm">
          Back to profiles
        </Link>
      </div>
    );
  if (!girl) return <Loading />;
  return <Editor start={girl} />;
}

// A picture she already has (path) or one just picked (file).
type Pic = { src: string; path?: string; file?: File };
// The cover video is stored on Google Drive, so an old one can only be opened in a new tab.
type Cover = { drive?: string; src?: string; file?: File } | null;
type Media = { card: Pic | null; cover: Cover; gallery: Pic[] };

const mediaOf = (p?: Partner): Media => ({
  card: p?.avatarUrl ? { src: fileUrl(p.avatarUrl)!, path: p.avatarUrl } : null,
  cover: p?.previewUrl ? { drive: p.previewUrl } : null,
  gallery: (p?.assets ?? []).map((path) => ({ src: fileUrl(path)!, path })),
});

const formOf = (p?: Partner) => ({
  name: p?.name ?? "",
  phone: p?.phone ?? "",
  email: p?.email ?? "",
  age: p?.age ? String(p.age) : "",
  languages: p?.languages?.join(", ") ?? "",
  about: p?.bio ?? "",
});

const isSample = (p?: Partner) => Boolean(p?._id.startsWith("sample-"));

function Editor({ start }: { start?: Partner }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  // Empty while a new girl is being added. Filled once she is saved.
  const [girl, setGirl] = useState<Partner | undefined>(start);
  const [form, setForm] = useState(() => formOf(start));
  const [media, setMedia] = useState(() => mediaOf(start));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useLayoutEffect(() => {
    return () => {
      setToast(null);
      setDeleting(false);
    };
  }, []);
  const hideToast = useCallback(() => setToast(null), []);
  const closeDelete = useCallback(() => setDeleting(false), []);

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  function show(p?: Partner) {
    setGirl(p);
    setForm(formOf(p));
    setMedia(mediaOf(p));
    setError(null);
  }

  // Checks a picked file, returns a message if it cannot be used.
  function tooBig(file: File, video: boolean) {
    const limit = video ? MAX_VIDEO_MB : MAX_IMAGE_MB;
    if (file.type.startsWith(video ? "video/" : "image/") === false) return `Pick ${video ? "a video" : "a photo"}.`;
    if (file.size > limit * 1024 * 1024) return `${video ? "Video" : "Photo"} is too big. The limit is ${limit} MB.`;
    return null;
  }

  function pick(kind: "card" | "cover" | "gallery", file: File | undefined, index = -1) {
    if (!file) return;
    const problem = tooBig(file, kind === "cover");
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    const src = URL.createObjectURL(file);
    setMedia((m) => {
      if (kind === "card") return { ...m, card: { src, file } };
      if (kind === "cover") return { ...m, cover: { src, file } };
      const gallery = [...m.gallery];
      if (index >= 0 && index < gallery.length) gallery[index] = { src, file };
      else gallery.push({ src, file });
      return { ...m, gallery };
    });
  }

  // Photos dropped or chosen together go into the free gallery places.
  function pickMany(files: File[]) {
    const room = GALLERY_MAX - media.gallery.length;
    const accepted: Pic[] = [];
    for (const file of files.slice(0, Math.max(0, room))) {
      const problem = tooBig(file, false);
      if (problem) return setError(problem);
      accepted.push({ src: URL.createObjectURL(file), file });
    }
    setError(files.length > room ? `Only ${GALLERY_MAX} gallery photos fit. The extra ones were left out.` : null);
    if (accepted.length) setMedia((m) => ({ ...m, gallery: [...m.gallery, ...accepted] }));
  }

  const original = girl?.assets ?? [];
  const galleryChanged =
    media.gallery.some((g) => g.file) ||
    media.gallery.length !== original.length ||
    media.gallery.some((g, i) => g.path !== original[i]);
  const age = Number(form.age);
  const galleryCount = media.gallery.length;

  const checks = [
    {
      ok: Boolean(form.name.trim() && Number.isInteger(age) && age >= 18 && form.languages.trim()),
      done: "Name, age (18+) and languages are filled in",
      fix: "Fill in her name, age (18 or more) and languages",
      step: 0,
    },
    { ok: Boolean(media.card), done: "Card photo is uploaded", fix: "Card photo is missing", step: 1 },
    { ok: Boolean(media.cover), done: "Cover video is uploaded", fix: "Cover video is missing", step: 1 },
    { ok: galleryCount >= GALLERY_MIN, done: `Gallery has ${galleryCount} photos`, fix: `Gallery needs at least ${GALLERY_MIN} photos`, step: 1 },
  ];
  const bad = checks.filter((c) => !c.ok).length;
  const last = step === steps.length - 1;
  const alreadyVip = Boolean(girl?.isVip);
  const approved = !girl || girl.verificationStatus === "approved";

  async function submit(publish: boolean) {
    setError(null);
    if (isSample(girl)) {
      setToast("Sample girl: nothing was saved.");
      return;
    }
    if (!form.name.trim()) {
      setStep(0);
      return setError("Write her name first.");
    }
    if (form.age && !(Number.isInteger(age) && age >= 18)) {
      setStep(0);
      return setError("Age must be a whole number, 18 or more.");
    }
    if (girl && galleryChanged && original.length > 0 && galleryCount === 0) {
      return setError("Keep at least one gallery photo. The backend cannot remove all of them.");
    }

    const fd = new FormData();
    fd.append("name", form.name.trim());
    if (form.age) fd.append("age", form.age);
    form.languages
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((l) => fd.append("languages", l));
    fd.append("bio", form.about);
    if (!girl) {
      if (form.phone.trim()) fd.append("phone", form.phone.trim());
      if (form.email.trim()) fd.append("email", form.email.trim());
    }
    if (media.card?.file) fd.append("avatar", media.card.file);
    if (media.cover?.file) fd.append("previewVideo", media.cover.file);
    if (!girl) {
      media.gallery.forEach((g) => g.file && fd.append("assets", g.file));
    } else if (galleryChanged) {
      fd.append("keepAssets", JSON.stringify(media.gallery.filter((g) => g.path).map((g) => g.path)));
      media.gallery.filter((g) => g.file).forEach((g) => fd.append("assets", g.file!));
    }
    if (publish) fd.append("isVip", "true");

    setBusy(true);
    const res = await adminFetch(girl ? `/api/admin/partners/${girl._id}` : "/api/admin/partners", {
      method: girl ? "PATCH" : "POST",
      body: fd,
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const message = res ? (await res.json().catch(() => null))?.message : null;
      setError(message ?? "Could not save. Check your internet and try again.");
      return;
    }
    const saved: Partner | undefined = (await res.json().catch(() => null))?.partner;
    if (saved) show(saved);
    if (publish) router.push("/profiles");
    else setToast(girl ? "Saved. You can finish later." : "Girl created. Press Next to add her photos.");
  }

  async function remove() {
    if (!girl) return;
    if (isSample(girl)) {
      setDeleting(false);
      setToast("Sample girl: nothing was deleted.");
      return;
    }
    const res = await adminFetch(`/api/admin/partners/${girl._id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setDeleting(false);
      setError("Could not delete her. Try again.");
      return;
    }
    router.push("/profiles");
  }

  return (
    <div className="wrap">
      <header className="ph">
        <div className="ph-t">
          <Link href="/profiles" className="btn btn-g btn-sm" style={{ marginLeft: -8, marginBottom: 4 }}>
            <Icon name="left" size={18} />
            Back to profiles
          </Link>
          <h1>{girl ? `Edit ${girl.name}` : "Add a profile"}</h1>
          <p className="desc">
            Three short steps for a real girl&apos;s VIP profile. Fill in her details, then add her photos and cover video.
          </p>
        </div>
        <div className="ph-act">
          <button type="button" className="btn btn-s" disabled={busy} onClick={() => submit(false)}>
            Save and finish later
          </button>
        </div>
      </header>

      {error && (
        <div className="alert er" role="alert">
          {error}
        </div>
      )}

      {!approved && (
        <div className="alert wa">
          She is not approved yet, so users cannot see her profile. She needs to be approved first.
        </div>
      )}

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
              <p className="desc">
                {girl
                  ? `Her details. Her girl code is ${girl.partnerCode ?? "not made yet"}${girl.isVip ? " and she is a VIP." : "."}`
                  : "Write the new girl's details. Saving the last step makes her a VIP profile."}
              </p>
            </div>
          </div>
          <div className="g2" style={{ gap: 20 }}>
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
            {!girl && (
              <>
                <label className="field">
                  <span className="lbl">Phone (optional)</span>
                  <input className="input" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                  <span className="hint">No other girl can have the same phone.</span>
                </label>
                <label className="field">
                  <span className="lbl">Email (optional)</span>
                  <input className="input" inputMode="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
                  <span className="hint">No other girl can have the same email.</span>
                </label>
              </>
            )}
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
              <h2 className="h2">Photos and video for her profile</h2>
              <p className="desc">
                Click a box or drag a file onto it. Photos can be up to {MAX_IMAGE_MB} MB and the video up to {MAX_VIDEO_MB} MB.
                The small phone shows where the file appears in the app.
              </p>
            </div>
          </div>

          <div className="up-top">
            <div className="col" style={{ gap: 12 }}>
              <UpHead
                title="Card photo"
                where="The small photo in the list of girls on the Home tab."
                zone={[0, 1, 0]}
                chip={media.card ? "Added" : "Needed"}
                ok={Boolean(media.card)}
              />
              <Dropzone
                label="Card photo"
                accept="image/*"
                src={media.card?.src}
                saved={Boolean(media.card)}
                name={media.card?.file?.name}
                size={media.card?.file?.size}
                onFiles={(files) => pick("card", files[0])}
              />
            </div>
            <div className="col" style={{ gap: 12 }}>
              <UpHead
                title="Cover video"
                where="The short clip at the top when a user opens her profile."
                zone={[1, 0, 0]}
                chip={media.cover ? "Added" : "Needed"}
                ok={Boolean(media.cover)}
              />
              <Dropzone
                label="Cover video"
                accept="video/*"
                video
                src={media.cover?.file ? media.cover.src : undefined}
                saved={Boolean(media.cover)}
                name={media.cover?.file?.name ?? (media.cover?.drive ? "Current video is on Google Drive" : undefined)}
                size={media.cover?.file?.size}
                onFiles={(files) => pick("cover", files[0])}
              />
              {media.cover?.drive && !media.cover.file && (
                <a href={media.cover.drive} target="_blank" rel="noreferrer" className="sm" style={{ fontWeight: 600 }}>
                  Watch the current video
                </a>
              )}
            </div>
          </div>

          <div className="up-gallery">
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
              <UpHead
                title="Gallery photos"
                where={`Shown in the gallery under her cover. Add at least ${GALLERY_MIN}, up to ${GALLERY_MAX}.`}
                zone={[0, 0, 1]}
                chip={`${galleryCount} of ${GALLERY_MAX}`}
                ok={galleryCount >= GALLERY_MIN}
              />
            </div>
            <div className="up-tiles">
              {media.gallery.map((g, i) => (
                <Dropzone
                  key={g.src}
                  label={`Gallery photo ${i + 1}`}
                  accept="image/*"
                  src={g.src}
                  saved
                  badge={String(i + 1)}
                  name={g.file?.name}
                  size={g.file?.size}
                  onFiles={(files) => pick("gallery", files[0], i)}
                  onRemove={() => setMedia((m) => ({ ...m, gallery: m.gallery.filter((_, k) => k !== i) }))}
                />
              ))}
              {galleryCount < GALLERY_MAX && (
                <Dropzone
                  label="Add gallery photos"
                  accept="image/*"
                  multiple
                  onFiles={pickMany}
                />
              )}
            </div>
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
                <span className={`pill ${c.ok ? "ok" : "er"}`} style={{ width: 72, justifyContent: "center" }}>
                  {c.ok ? "Done" : "Fix"}
                </span>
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

      {last && girl && (
        <section className="card" style={{ borderColor: "var(--er-bd)" }}>
          <div className="card-h" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="h2" style={{ color: "var(--er)" }}>
                Delete this girl
              </h2>
              <p className="desc">
                This deletes her whole account with her photos and video. She cannot log in again and it cannot be undone.
              </p>
            </div>
            <button type="button" className="btn btn-d" onClick={() => setDeleting(true)}>
              Delete {girl.name}
            </button>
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
          disabled={busy || Boolean(last && bad)}
          onClick={() => (last ? submit(true) : setStep(step + 1))}
        >
          {busy ? "Saving…" : last ? (alreadyVip ? "Save changes" : "Publish as VIP") : "Next step"}
        </button>
      </div>

      {deleting && girl && <DeleteDialog name={girl.name} onClose={closeDelete} onConfirm={remove} />}
      <Toast text={toast} onDone={hideToast} />
    </div>
  );
}

const sizeText = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** Title, one line about where the file shows in the app, and a small phone with that place lit up. */
function UpHead({
  title,
  where,
  zone,
  chip,
  ok,
}: {
  title: string;
  where: string;
  zone: [number, number, number];
  chip: string;
  ok: boolean;
}) {
  return (
    <div className="up-head">
      <span className="phone" aria-hidden="true">
        <i style={{ height: 8 }} className={zone[0] ? "hl" : ""} />
        <i style={{ flex: 1 }} className={zone[1] ? "hl" : ""} />
        <i style={{ height: 20 }} className={zone[2] ? "hl" : ""} />
      </span>
      <span className="col" style={{ gap: 2, minWidth: 0 }}>
        <span className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <span className="h3">{title}</span>
          <span className={`pill ${ok ? "ok" : "wa"}`}>{chip}</span>
        </span>
        <span className="desc sm">{where}</span>
      </span>
    </div>
  );
}

/** A box to click or drop a file on. Shows the picture, or the video's first picture, once it has one. */
function Dropzone({
  label,
  accept,
  video,
  multiple,
  src,
  saved,
  name,
  size,
  badge,
  onFiles,
  onRemove,
}: {
  label: string;
  accept: string;
  video?: boolean;
  multiple?: boolean;
  src?: string;
  saved?: boolean;
  name?: string;
  size?: number;
  badge?: string;
  onFiles: (files: File[]) => void;
  onRemove?: () => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <div className="pic">
      <label
        className={`dz ${saved ? "filled" : ""} ${over ? "over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onFiles([...e.dataTransfer.files]);
        }}
      >
        {src && (video ? <video src={src} muted playsInline preload="metadata" /> : <img src={src} alt={label} />)}
        {badge && <span className="dz-badge">{badge}</span>}
        <span className="dz-in">
          <Icon name={video ? "video" : "image"} size={24} />
          <span className="dz-t">{saved ? "Replace" : multiple ? "Add photos" : video ? "Add video" : "Add photo"}</span>
          {!saved && <span className="sm">or drag {multiple ? "them" : "it"} here</span>}
          {name && (
            <span className="sm dz-n">
              {name}
              {size ? ` · ${sizeText(size)}` : ""}
            </span>
          )}
        </span>
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          aria-label={label}
          onChange={(e) => {
            onFiles([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </label>
      {onRemove && (
        <button type="button" className="icon-btn pic-x" onClick={onRemove} aria-label={`Remove ${label}`}>
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}

function DeleteDialog({ name, onClose, onConfirm }: { name: string; onClose: () => void; onConfirm: () => Promise<void> }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const match = typed.trim().toLowerCase() === name.trim().toLowerCase();

  return (
    <Dialog title={`Delete ${name}?`} onClose={() => !busy && onClose()}>
      <p className="desc">
        Her whole account, photos and video will be deleted for good. She cannot log in again. This cannot be undone.
      </p>
      <div className="modal-b">
        <label className="field">
          <span className="lbl">Type her name to confirm</span>
          <input className="input" value={typed} placeholder={name} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
        </label>
      </div>
      <div className="modal-f">
        <button type="button" className="btn btn-s" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className={`btn ${match ? "btn-dp" : "off"}`}
          disabled={!match || busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
          }}
        >
          {busy ? "Deleting…" : "Yes, delete her"}
        </button>
      </div>
    </Dialog>
  );
}
