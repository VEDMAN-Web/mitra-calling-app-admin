"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import DeleteGirlDialog from "@/components/DeleteGirlDialog";
import Dialog from "@/components/Dialog";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import {
  fileUrl,
  GALLERY_MAX,
  GALLERY_MIN,
} from "@/lib/profile";
import { SHOW_SAMPLE, sampleProfiles } from "@/lib/sample";
import { useUploadLimits } from "@/lib/uploadLimits";
import {
  commitStagedVideo,
  isAlreadyCompressedVideoName,
  prepareStagedVideo,
  type StagedVideoKind,
} from "@/lib/videoUpload";
import type { Partner } from "@/lib/types";

const steps = [
  ["Who is she?", "Name, age, languages"],
  ["Photos", "Profile photo and gallery"],
  ["Videos and reels", "Preview, videos, reels"],
  ["Check", "Final check"],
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
      const sample = SHOW_SAMPLE ? sampleProfiles().find((p) => p._id === id) : undefined;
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

// Each part of a profile has its own backend address, and every one takes ONE file per request:
//   profile photo -> PATCH  /partners/{id}                  field "avatar"
//   gallery image -> POST   /partners/{id}/assets           field "asset"          (1 to 5, 2 MB each)
//   preview video -> POST   /partners/{id}/preview-video    field "previewVideo"   (optional, replaces the old one)
//   profile video -> POST   /partners/{id}/videos           field "video"          (optional, any number)
//   reel          -> POST   /partners/{id}/reels            field "reel"           (optional, any number)
type Section = "avatar" | "gallery" | "preview" | "videos" | "reels";
type Spec = {
  method: "POST" | "PATCH";
  path: string;
  field: string;
  /** The key of the Partner that changes, so we know the answer holds the new list. */
  key: keyof Partner;
  video: boolean;
  noun: string;
};

const SPECS: Record<Section, Spec> = {
  avatar: { method: "PATCH", path: "", field: "avatar", key: "avatarUrl", video: false, noun: "profile photo" },
  gallery: { method: "POST", path: "/assets", field: "asset", key: "assets", video: false, noun: "gallery image" },
  preview: { method: "POST", path: "/preview-video", field: "previewVideo", key: "previewUrl", video: true, noun: "preview video" },
  videos: { method: "POST", path: "/videos", field: "video", key: "videos", video: true, noun: "profile video" },
  reels: { method: "POST", path: "/reels", field: "reel", key: "reels", video: true, noun: "reel" },
};

type Result = { ok: true; partner?: Partial<Partner> } | { ok: false; message: string };

/** Calls our API and turns every kind of failure into one readable message. */
async function callApi(url: string, init: RequestInit): Promise<Result> {
  const res = await adminFetch(url, init).catch(() => null);
  if (!res) return { ok: false, message: "Could not reach the server. Check your internet and try again." };
  if (res.ok) return { ok: true, partner: (await res.json().catch(() => null))?.partner };
  if (res.status === 413) {
    // The server in front of the backend (nginx) has an upload size limit.
    return { ok: false, message: "The server refused this file because it is too big (error 413). Send a smaller file, or ask the backend developer to raise the upload limit (nginx client_max_body_size)." };
  }
  const message = (await res.json().catch(() => null))?.message;
  return { ok: false, message: message ?? `The server did not answer properly (error ${res.status}). Nothing was changed.` };
}

const MAX_RAW_VIDEO_MB = 500;

/** Returns why a picked file cannot be used, or null if it is fine. */
function checkFile(file: File, spec: Spec, maxMb: number) {
  if (!file.type.startsWith(spec.video ? "video/" : "image/")) return `is not ${spec.video ? "a video" : "an image"}.`;
  // Videos go through ffmpeg auto-compression before the final size limit is enforced.
  const limitMb = spec.video ? MAX_RAW_VIDEO_MB : maxMb;
  if (file.size > limitMb * 1024 * 1024) return `is too big. The limit is ${limitMb} MB.`;
  return null;
}

const STAGED_KIND: Partial<Record<Section, StagedVideoKind>> = {
  preview: "preview",
  videos: "video",
  reels: "reel",
};

const formOf = (p?: Partner) => ({
  name: p?.name ?? "",
  phone: p?.phone ?? "",
  email: p?.email ?? "",
  age: p?.age ? String(p.age) : "",
  languages: p?.languages?.join(", ") ?? "",
  about: p?.bio ?? "",
});

/** Keeps only what a phone number can hold: an optional leading +, then digits (up to 15). */
const cleanPhone = (v: string) => (v.trimStart().startsWith("+") ? "+" : "") + v.replace(/\D/g, "").slice(0, 15);

// Each returns a message when the value is filled in but wrong. An empty value is fine: these fields are optional.
const phoneProblem = (v: string) => (v && !/^\+?\d{10,15}$/.test(v) ? "Enter 10 to 15 digits. A + at the start is allowed." : null);
const emailProblem = (v: string) => (v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "Enter a valid email, like name@example.com." : null);
const ageProblem = (v: string) => (v && !(/^\d{1,3}$/.test(v) && Number(v) >= 18 && Number(v) <= 99) ? "Age must be a whole number from 18 to 99." : null);

const isSample = (p?: Partner) => Boolean(p?._id.startsWith("sample-"));

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Editor({ start }: { start?: Partner }) {
  const router = useRouter();
  const { limits } = useUploadLimits();
  const [step, setStep] = useState(0);
  // Empty while a new girl is being added. Filled once her details are saved.
  const [girl, setGirl] = useState<Partner | undefined>(start);
  const [form, setForm] = useState(() => formOf(start));
  const [busy, setBusy] = useState(false); // saving her details
  // The one upload or removal that is running now. Files go one at a time, so only one can run.
  const [job, setJob] = useState<{ section: Section; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState<{ section: Section; text: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [removing, setRemoving] = useState<{ kind: "avatar" } | { kind: "assets" | "videos" | "reels"; index: number } | null>(null);
  const [deciding, setDeciding] = useState(false); // approving or rejecting
  const [rejecting, setRejecting] = useState(false); // the reject popup is open

  useLayoutEffect(() => {
    return () => {
      setToast(null);
      setDeleting(false);
      setRemoving(null);
      setRejecting(false);
    };
  }, []);
  const hideToast = useCallback(() => setToast(null), []);
  const closeDelete = useCallback(() => setDeleting(false), []);
  const closeRemoving = useCallback(() => setRemoving(null), []);
  const closeRejecting = useCallback(() => setRejecting(false), []);

  // A new step starts at the top of the page. So does a message there, so it is seen.
  // Uploading never scrolls: its problems are shown next to the box that was used.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);
  useEffect(() => {
    if (error) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [error]);

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const gallery = girl?.assets ?? [];
  const videos = girl?.videos ?? [];
  const reels = girl?.reels ?? [];
  const galleryCount = gallery.length;
  const dirty = !girl || JSON.stringify(form) !== JSON.stringify(formOf(girl));
  const working = busy || deciding || job !== null;

  const problems = { age: ageProblem(form.age), phone: phoneProblem(form.phone), email: emailProblem(form.email) };
  const detailsOk = Boolean(
    form.name.trim() && form.age && form.languages.trim() && !problems.age && !problems.phone && !problems.email,
  );
  const checks = [
    {
      ok: detailsOk,
      done: "Name, age (18+) and languages are filled in",
      fix: "Fill in her name, age (18 or more) and languages",
      step: 0,
    },
    { ok: Boolean(girl?.avatarUrl), done: "Profile photo is uploaded", fix: "Profile photo is missing", step: 1 },
    { ok: Boolean(girl?.previewUrl), done: "Preview video is uploaded", fix: "Preview video is missing", step: 2 },
    {
      ok: galleryCount >= GALLERY_MIN,
      done: `Gallery has ${plural(galleryCount, "image")}`,
      fix: `Gallery needs at least ${plural(GALLERY_MIN, "image")}. It has ${galleryCount}`,
      step: 1,
    },
    {
      ok: videos.length >= 1,
      done: `Profile videos has ${plural(videos.length, "video")}`,
      fix: "At least 1 profile video is needed",
      step: 2,
    },
  ];
  const optional = [{ label: "Reels", value: plural(reels.length, "reel") }];
  const missing = checks.filter((c) => !c.ok);
  const bad = missing.length;
  // She can only be approved once everything that is needed is in.
  const canApprove = bad === 0;
  const last = step === steps.length - 1;
  const approved = !girl || girl.verificationStatus === "approved";
  const approval = {
    approved: { label: "Approved: users can see her", tone: "ok" },
    in_review: { label: "Waiting for approval", tone: "wa" },
    rejected: { label: "Rejected", tone: "er" },
    not_submitted: { label: "Not approved yet", tone: "wa" },
  }[girl?.verificationStatus ?? "not_submitted"];

  /** Puts the backend's answer into what is on screen. The answer holds only the part that changed. */
  async function applyAnswer(spec: Spec, partner?: Partial<Partner>) {
    if (partner && spec.key in partner) {
      setGirl((g) => (g ? { ...g, ...partner } : g));
      return;
    }
    // The answer did not hold the new list: ask for her again.
    const res = await adminFetch(`/api/admin/partners/${girl!._id}`).catch(() => null);
    if (res?.ok) setGirl((await res.json()).partner);
  }

  function go(to: number) {
    if (to > 0 && !girl) {
      setError("Save her details first. Press “Save and continue”.");
      return;
    }
    setError(null);
    setStep(to);
  }

  /** Creates her (first time) or saves her details. Photos and videos are saved on their own as they are added. */
  async function saveDetails(): Promise<boolean> {
    setError(null);
    if (isSample(girl)) {
      setToast("Sample girl: nothing was saved.");
      return true;
    }
    if (!form.name.trim()) {
      setStep(0);
      setError("Write her name first.");
      return false;
    }
    const wrong = problems.age ?? problems.phone ?? problems.email;
    if (wrong) {
      setStep(0);
      setError(wrong);
      return false;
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
    if (form.phone.trim()) fd.append("phone", form.phone.trim());
    if (form.email.trim()) fd.append("email", form.email.trim().toLowerCase());

    setBusy(true);
    const r = await callApi(girl ? `/api/admin/partners/${girl._id}` : "/api/admin/partners", {
      method: girl ? "PATCH" : "POST",
      body: fd,
    });
    setBusy(false);
    if (!r.ok) {
      setStep(0);
      setError(r.message);
      return false;
    }
    const saved = r.partner as Partner | undefined;
    if (saved?._id) {
      setGirl(saved);
      setForm(formOf(saved));
    }
    setToast(girl ? "Details saved." : "Girl created. Now add her photos.");
    return true;
  }

  /** The biggest file allowed for a section. The admin sets these numbers on the Settings page. */
  const maxMbOf = (section: Section) =>
    ({ avatar: limits.avatarMb, gallery: limits.galleryMb, preview: limits.previewMb, videos: limits.videoMb, reels: limits.reelMb })[section];

  /** Sends the picked files one at a time. Each file is its own request and is saved as soon as it arrives. */
  async function upload(section: Section, picked: File[]) {
    if (!girl || picked.length === 0) return;
    if (isSample(girl)) {
      setToast("Sample girl: nothing was saved.");
      return;
    }
    const spec = SPECS[section];
    setError(null);
    setSectionError(null);
    const notes: string[] = [];

    // The profile photo and preview video replace the old one, so only one file is used.
    let files = section === "avatar" || section === "preview" ? picked.slice(0, 1) : picked;
    if (picked.length > files.length) notes.push(`Only one ${spec.noun} can be sent at a time. The extra files were left out.`);
    if (section === "gallery") {
      const room = Math.max(0, GALLERY_MAX - galleryCount);
      if (files.length > room) {
        notes.push(`The gallery holds at most ${GALLERY_MAX} images, so ${files.length - room} file${files.length - room === 1 ? " was" : "s were"} left out.`);
        files = files.slice(0, room);
      }
    }
    const queue: File[] = [];
    for (const file of files) {
      const problem = checkFile(file, spec, maxMbOf(section));
      if (problem) notes.push(`“${file.name}” ${problem}`);
      else queue.push(file);
    }

    let added = 0;
    let lastSavedNote = "";
    const stagedKind = STAGED_KIND[section];
    const maxMb = maxMbOf(section);

    for (const [i, file] of queue.entries()) {
      const prefix = queue.length > 1 ? `[${i + 1}/${queue.length}] ${file.name}: ` : `${file.name}: `;
      if (stagedKind) {
        setJob({ section, text: `${prefix}Preparing…` });
        const prepared = await prepareStagedVideo(file, stagedKind, {
          compress: !isAlreadyCompressedVideoName(file.name),
          onProgress: (label) => setJob({ section, text: `${prefix}${label}` }),
        });
        if (!prepared.ok) {
          notes.push(`“${file.name}” was not added. ${prepared.message}`);
          break;
        }
        const { staged } = prepared;
        const effectiveMaxMb = staged.maxMb ?? maxMb;
        if (staged.exceedsLimit ?? staged.finalBytes > effectiveMaxMb * 1024 * 1024) {
          notes.push(
            `“${file.name}” is still ${staged.finalMb.toFixed(1)} MB after compression (limit is ${effectiveMaxMb} MB).`
          );
          break;
        }

        setJob({ section, text: `${prefix}Saving to R2…` });
        const committed = await commitStagedVideo(girl._id, staged, "last");
        if (!committed.ok) {
          notes.push(`“${file.name}” was not added. ${committed.message}`);
          break;
        }
        await applyAnswer(spec, committed.partner);
        if (staged.wasCompressed) {
          lastSavedNote = `Compressed ${staged.originalMb.toFixed(1)} MB → ${staged.finalMb.toFixed(1)} MB (${staged.savedPercent}% saved).`;
        }
        added++;
      } else {
        setJob({ section, text: queue.length > 1 ? `Uploading ${i + 1} of ${queue.length}: ${file.name}` : `Uploading ${file.name}…` });
        const fd = new FormData();
        fd.append(spec.field, file);
        const r = await callApi(`/api/admin/partners/${girl._id}${spec.path}`, { method: spec.method, body: fd });
        if (!r.ok) {
          notes.push(`“${file.name}” was not added. ${r.message}`);
          break;
        }
        await applyAnswer(spec, r.partner);
        added++;
      }
    }
    setJob(null);

    if (notes.length) setSectionError({ section, text: `${added ? `${plural(added, spec.noun)} added. ` : ""}${notes.join(" ")}` });
    else if (added) {
      const base = `${added === 1 ? "1" : added} ${spec.noun}${added === 1 ? "" : "s"} saved.`;
      setToast(added === 1 && lastSavedNote ? `${base} ${lastSavedNote}` : base);
    }
  }

  async function removeConfirmed() {
    const target = removing;
    setRemoving(null);
    if (!girl || !target) return;
    if (isSample(girl)) {
      setToast("Sample girl: nothing was removed.");
      return;
    }
    const section: Section =
      target.kind === "avatar"
        ? "avatar"
        : target.kind === "assets"
          ? "gallery"
          : target.kind === "videos"
            ? "videos"
            : "reels";
    setError(null);
    setSectionError(null);
    setJob({ section, text: "Removing…" });
    const url =
      target.kind === "avatar"
        ? `/api/admin/partners/${girl._id}/avatar`
        : `/api/admin/partners/${girl._id}/${target.kind}/${target.index}`;
    const r = await callApi(url, { method: "DELETE" });
    if (r.ok) await applyAnswer(SPECS[section], r.partner);
    setJob(null);
    if (r.ok) setToast("Removed.");
    else setSectionError({ section, text: r.message });
  }

  /** Approving lets users see her in the app. Rejecting hides her; the reason is kept with her. */
  async function decide(action: "approve" | "reject", reason?: string) {
    if (!girl) return;
    if (action === "approve" && !canApprove) {
      setError("She cannot be approved yet. Add everything that is still missing first.");
      return;
    }
    if (isSample(girl)) {
      setRejecting(false);
      setToast("Sample girl: nothing was changed.");
      return;
    }
    setError(null);
    setDeciding(true);
    const r = await callApi(`/api/admin/partners/${girl._id}/${action}`, {
      method: "POST",
      ...(action === "reject" && { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) }),
    });
    setDeciding(false);
    setRejecting(false);
    if (!r.ok) return setError(r.message);
    setGirl((g) => (g ? { ...g, ...r.partner } : g));
    setToast(action === "approve" ? "Approved. Users can now see her." : "Rejected. Users cannot see her.");
  }

  async function next() {
    if (last) {
      if (dirty && !(await saveDetails())) return;
      router.push("/profiles");
      return;
    }
    if (step === 0 && dirty && !(await saveDetails())) return;
    // Not go(): a girl just created is not in this function's copy of the page yet, and go() would wrongly refuse.
    setError(null);
    setStep(step + 1);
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

  const status = (section: Section) =>
    job?.section === section ? (
      <div className="alert in" role="status">
        {job.text}
      </div>
    ) : (
      sectionError?.section === section && (
        <div className="alert er" role="alert">
          {sectionError.text}
        </div>
      )
    );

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
            Save her details first, then add her photos, videos and reels. Every photo and video is saved on its own as soon as you
            add it, one file at a time.
          </p>
        </div>
        <div className="ph-act">
          <button type="button" className="btn btn-s" disabled={working} onClick={() => saveDetails()}>
            Save details
          </button>
        </div>
      </header>

      {error && (
        <div className="alert er" role="alert">
          {error}
        </div>
      )}

      {!approved && (
        <div className="alert wa" style={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <span style={{ flex: "1 1 260px", minWidth: 0 }}>
            {girl?.verificationStatus === "rejected"
              ? "She was rejected, so users cannot see her in the app. "
              : "Users cannot see her in the app yet. A new girl is hidden until she is approved. "}
            {canApprove
              ? "Her profile is complete. Press “Approve her” to show her to users."
              : `She can be approved only after her profile is complete. Still missing: ${missing.map((c) => c.fix.charAt(0).toLowerCase() + c.fix.slice(1)).join("; ")}.`}
          </span>
          <button type="button" className="btn btn-p btn-sm" disabled={working || !canApprove} onClick={() => decide("approve")}>
            {deciding ? "Please wait…" : "Approve her"}
          </button>
        </div>
      )}

      <ol className="steps" aria-label="Steps">
        {steps.map(([title, sub], i) => (
          <li key={title}>
            <button
              type="button"
              className={`step ${i === step ? "on" : i < step ? "done" : ""}`}
              aria-current={i === step ? "step" : undefined}
              onClick={() => go(i)}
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
                  ? `Her details. Her girl code is ${girl.partnerCode ?? "not made yet"}.`
                  : "Write the new girl's details and press “Save and continue”. Her photos and videos are added in the next steps."}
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
              <input
                className="input num"
                inputMode="numeric"
                maxLength={2}
                aria-invalid={Boolean(problems.age)}
                style={problems.age ? { borderColor: "var(--er)" } : undefined}
                value={form.age}
                onChange={(e) => set("age", e.target.value.replace(/\D/g, "").slice(0, 2))}
              />
              <span className="hint" style={problems.age ? { color: "var(--er)" } : undefined}>
                {problems.age ?? "Must be 18 or more."}
              </span>
            </label>
            <label className="field">
              <span className="lbl">Languages she speaks</span>
              <input className="input" value={form.languages} onChange={(e) => set("languages", e.target.value)} />
              <span className="hint">Separate them with commas.</span>
            </label>
            <label className="field">
              <span className="lbl">Phone (optional)</span>
              <input
                className="input"
                inputMode="tel"
                autoComplete="off"
                placeholder="+919876543210"
                aria-invalid={Boolean(problems.phone)}
                style={problems.phone ? { borderColor: "var(--er)" } : undefined}
                value={form.phone}
                onChange={(e) => set("phone", cleanPhone(e.target.value))}
              />
              <span className="hint" style={problems.phone ? { color: "var(--er)" } : undefined}>
                {problems.phone ?? "Digits only, with the country code if you have it. No other girl can have the same phone."}
              </span>
            </label>
            <label className="field">
              <span className="lbl">Email (optional)</span>
              <input
                className="input"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="name@example.com"
                aria-invalid={Boolean(problems.email)}
                style={problems.email ? { borderColor: "var(--er)" } : undefined}
                value={form.email}
                onChange={(e) => set("email", e.target.value.replace(/\s/g, ""))}
              />
              <span className="hint" style={problems.email ? { color: "var(--er)" } : undefined}>
                {problems.email ?? "No other girl can have the same email."}
              </span>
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

      {step === 1 && girl && (
        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">Photos</h2>
              <p className="desc">
                Click a box or drag a file onto it. Each photo is saved as soon as you add it. Both parts on this step are needed
                before her profile counts as complete.
              </p>
            </div>
          </div>

          <div className="up-stack">
          <div className="up-gallery">
              <UpHead
                title="Profile photo"
                where={`Her main photo. It is the small photo in the list of girls on the Home tab. Up to ${limits.avatarMb} MB.`}
                zone={[0, 1, 0]}
                chip={girl.avatarUrl ? "Added" : "Needed"}
                ok={Boolean(girl.avatarUrl)}
              />
              {status("avatar")}
            <div className="up-tiles">
              <Dropzone
                label="Profile photo"
                accept="image/*"
                src={fileUrl(girl.avatarUrl)}
                saved={Boolean(girl.avatarUrl)}
                disabled={working}
                onFiles={(files) => upload("avatar", files)}
                onRemove={girl.avatarUrl && !working ? () => setRemoving({ kind: "avatar" }) : undefined}
              />
            </div>
          </div>
          <div className="up-gallery">
            <UpHead
              title="Gallery images"
              where={`Shown in the gallery on her profile. She needs at least ${GALLERY_MIN} and can have up to ${GALLERY_MAX}, each up to ${limits.galleryMb} MB. You can pick several at once; they are sent one by one.`}
              zone={[0, 0, 1]}
              chip={`${galleryCount} of ${GALLERY_MAX}`}
              ok={galleryCount >= GALLERY_MIN}
            />
            {status("gallery")}
            <div className="up-tiles">
              {gallery.map((path, i) => (
                <Tile
                  key={path}
                  label={`Gallery image ${i + 1}`}
                  src={fileUrl(path)!}
                  badge={String(i + 1)}
                  onRemove={working ? undefined : () => setRemoving({ kind: "assets", index: i })}
                />
              ))}
              {galleryCount < GALLERY_MAX && (
                <Dropzone
                  label="Add gallery images"
                  accept="image/*"
                  multiple
                  disabled={working}
                  onFiles={(files) => upload("gallery", files)}
                />
              )}
            </div>
          </div>
          </div>
        </section>
      )}

      {step === 2 && girl && (
        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">Videos and reels</h2>
              <p className="desc">
                The preview video and at least 1 profile video are needed. Reels are optional. Each video is saved as soon as you add it, one file at a time.
              </p>
            </div>
          </div>

          <div className="up-stack">
          <div className="up-gallery">
              <UpHead
                title="Preview video"
                where={`A short preview clip at the top when a user opens her profile. A new one replaces the old one. Up to ${limits.previewMb} MB.`}
                zone={[1, 0, 0]}
                chip={girl.previewUrl ? "Added" : "Needed"}
                ok={Boolean(girl.previewUrl)}
              />
              {status("preview")}
            <div className="up-tiles">
              <Dropzone
                label="Preview video"
                accept="video/*"
                video
                src={fileUrl(girl.previewUrl)}
                saved={Boolean(girl.previewUrl)}
                disabled={working}
                onFiles={(files) => upload("preview", files)}
              />
            </div>
              {girl.previewUrl && (
                <a href={fileUrl(girl.previewUrl)} target="_blank" rel="noreferrer" className="sm" style={{ fontWeight: 600 }}>
                  Watch the current video
                </a>
              )}
          </div>
          <div className="up-gallery">
            <UpHead
              title="Profile videos"
              where={`Recorded videos of her used for calls. At least 1 is required before approval, each up to ${limits.videoMb} MB.`}
              zone={[0, 1, 0]}
              chip={videos.length > 0 ? plural(videos.length, "video") : "Needed (min 1)"}
              ok={videos.length > 0}
            />
            {status("videos")}
            <div className="up-tiles">
              {videos.map((path, i) => (
                <Tile
                  key={path}
                  label={`Profile video ${i + 1}`}
                  src={fileUrl(path)!}
                  video
                  badge={String(i + 1)}
                  onRemove={working ? undefined : () => setRemoving({ kind: "videos", index: i })}
                />
              ))}
              <Dropzone
                label="Add profile videos"
                accept="video/*"
                video
                multiple
                disabled={working}
                onFiles={(files) => upload("videos", files)}
              />
            </div>
          </div>

          <div className="up-gallery">
            <UpHead
              title="Reels"
              where={`Short vertical clips. She can have any number, each up to ${limits.reelMb} MB. You can pick several at once; they are sent one by one.`}
              zone={[0, 1, 0]}
              chip={plural(reels.length, "reel")}
              ok={reels.length > 0}
            />
            {status("reels")}
            <div className="up-tiles">
              {reels.map((path, i) => (
                <Tile
                  key={path}
                  label={`Reel ${i + 1}`}
                  src={fileUrl(path)!}
                  video
                  badge={String(i + 1)}
                  onRemove={working ? undefined : () => setRemoving({ kind: "reels", index: i })}
                />
              ))}
              <Dropzone
                label="Add reels"
                accept="video/*"
                video
                multiple
                disabled={working}
                onFiles={(files) => upload("reels", files)}
              />
            </div>
          </div>
          </div>
        </section>
      )}

      {last && (
        <section className="card">
          <div className="card-h">
            <div>
              <h2 className="h2">Check</h2>
              <p className="desc">
                These are needed for a complete profile. Press “Fix this” to jump to the step with the problem. You can still finish
                now; she will show as “Not finished” in the list until it is fixed.
              </p>
            </div>
          </div>
          <div className={`alert ${bad ? "er" : "in"}`} style={{ marginBottom: 8 }}>
            {bad ? `${bad} thing${bad === 1 ? " needs" : "s need"} fixing before her profile is complete.` : "Her profile is complete."}
          </div>
          <div className="list">
            {checks.map((c) => (
              <div key={c.done} className="li" style={{ minHeight: 64 }}>
                <span className={`pill ${c.ok ? "ok" : "er"}`} style={{ width: 72, justifyContent: "center" }}>
                  {c.ok ? "Done" : "Fix"}
                </span>
                <span className="grow">{c.ok ? c.done : c.fix}</span>
                {!c.ok && (
                  <button type="button" className="btn btn-s btn-sm" onClick={() => go(c.step)}>
                    Fix this
                  </button>
                )}
              </div>
            ))}
            {optional.map((o) => (
              <div key={o.label} className="li" style={{ minHeight: 64 }}>
                <span className="pill nt" style={{ width: 72, justifyContent: "center" }}>
                  Optional
                </span>
                <span className="grow">
                  {o.label}: {o.value}
                </span>
                <button type="button" className="btn btn-s btn-sm" onClick={() => go(2)}>
                  Open
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {last && girl && (
        <section className="card">
          <div className="card-h" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="h2">Approval</h2>
              <p className="desc">Users can see her in the app only after she is approved. You can change this at any time.</p>
            </div>
            <span className={`pill ${approval.tone}`}>
              <span className="dot" />
              {approval.label}
            </span>
          </div>
          {girl.verificationStatus === "rejected" && girl.rejectionReason && (
            <div className="alert wa" style={{ marginTop: 16 }}>
              Rejected because: {girl.rejectionReason}
            </div>
          )}
          <div className="acts" style={{ marginTop: 16 }}>
            {girl.verificationStatus !== "rejected" && (
              <button type="button" className="btn btn-d" disabled={working} onClick={() => setRejecting(true)}>
                Reject her
              </button>
            )}
            {girl.verificationStatus !== "approved" && (
              <button type="button" className="btn btn-p" disabled={working || !canApprove} onClick={() => decide("approve")}>
                {deciding ? "Please wait…" : "Approve her"}
              </button>
            )}
          </div>
          {girl.verificationStatus !== "approved" && !canApprove && (
            <p className="hint" style={{ marginTop: 8, textAlign: "right" }}>
              Approve unlocks when everything in the list above is Done.
            </p>
          )}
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
                This deletes her whole account with her images, videos and reels. She cannot log in again and it cannot be undone.
              </p>
            </div>
            <button type="button" className="btn btn-d" onClick={() => setDeleting(true)}>
              Delete {girl.name}
            </button>
          </div>
        </section>
      )}

      <div className="bar">
        <button type="button" className={`btn ${step === 0 ? "off" : "btn-s"}`} disabled={step === 0 || working} onClick={() => go(step - 1)}>
          <Icon name="left" />
          Back
        </button>
        <span className="sm mut">
          Step {step + 1} of {steps.length}
        </span>
        <button type="button" className="btn btn-p" disabled={working} onClick={next}>
          {busy ? "Saving…" : step === 0 ? "Save and continue" : last ? "Finish" : "Next step"}
        </button>
      </div>

      {deleting && girl && <DeleteGirlDialog name={girl.name} onClose={closeDelete} onConfirm={remove} />}
      {rejecting && girl && <RejectDialog name={girl.name} onClose={closeRejecting} onConfirm={(reason) => decide("reject", reason)} />}
      {removing && (
        <Dialog
          title={
            removing.kind === "avatar"
              ? "Remove this profile photo?"
              : removing.kind === "assets"
                ? "Remove this gallery image?"
                : removing.kind === "videos"
                  ? "Remove this profile video?"
                  : "Remove this reel?"
          }
          onClose={closeRemoving}
        >
          <p className="desc">
            {removing.kind === "avatar"
              ? "It is deleted for good and cannot be brought back. A profile photo is needed before approval."
              : removing.kind === "assets" && galleryCount <= GALLERY_MIN
                ? `It is deleted for good and cannot be brought back. At least ${GALLERY_MIN} gallery image is needed before approval.`
                : removing.kind === "videos" && videos.length <= 1
                  ? "It is deleted for good and cannot be brought back. At least 1 profile video is needed before approval."
                  : "It is deleted for good and cannot be brought back."}
          </p>
          <div className="modal-f">
            <button type="button" className="btn btn-s" onClick={closeRemoving}>
              Cancel
            </button>
            <button type="button" className="btn btn-dp" onClick={removeConfirmed}>
              Yes, remove it
            </button>
          </div>
        </Dialog>
      )}
      <Toast text={toast} onDone={hideToast} />
    </div>
  );
}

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

/** A file that is already saved. Videos can be played in place. */
function Tile({
  label,
  src,
  video,
  badge,
  onRemove,
}: {
  label: string;
  src: string;
  video?: boolean;
  badge?: string;
  onRemove?: () => void;
}) {
  return (
    <div className="pic">
      <div className="tile">
        {video ? (
          <video src={src} controls playsInline preload="metadata" aria-label={label} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- remote image, shown as is
          <img src={src} alt={label} loading="lazy" />
        )}
        {badge && <span className="dz-badge">{badge}</span>}
      </div>
      {onRemove && (
        <button type="button" className="icon-btn pic-x" onClick={onRemove} aria-label={`Remove ${label}`}>
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}

/** A box to click or drop a file on. Shows the saved picture, or the video's first picture, once it has one. */
function Dropzone({
  label,
  accept,
  video,
  multiple,
  src,
  saved,
  disabled,
  onFiles,
  onRemove,
}: {
  label: string;
  accept: string;
  video?: boolean;
  multiple?: boolean;
  src?: string;
  saved?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  onRemove?: () => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <div className="pic">
      <label
        className={`dz ${saved ? "filled" : ""} ${src ? "media" : ""} ${over ? "over" : ""} ${disabled ? "disabled" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled) onFiles([...e.dataTransfer.files]);
        }}
        // Written here too, so the whole picture shows (not cropped) even when the page still has an old stylesheet.
        style={src ? { background: "#E8ECF2" } : undefined}
      >
        {src &&
          (video ? (
            <video src={src} muted playsInline preload="metadata" style={{ objectFit: "contain" }} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- remote image, shown as is
            <img src={src} alt={label} style={{ objectFit: "contain" }} />
          ))}
        <span className="dz-in">
          <Icon name={video ? "video" : "image"} size={24} />
          <span className="dz-t">{saved ? "Replace" : video ? (multiple ? "Add videos" : "Add video") : multiple ? "Add images" : "Add image"}</span>
          {!saved && <span className="sm">or drag {multiple ? "them" : "it"} here</span>}
        </span>
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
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

function RejectDialog({ name, onClose, onConfirm }: { name: string; onClose: () => void; onConfirm: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <Dialog title={`Reject ${name}?`} onClose={() => !busy && onClose()}>
      <p className="desc">Users will not see her in the app. You can approve her again later.</p>
      <div className="modal-b">
        <label className="field">
          <span className="lbl">Reason (optional)</span>
          <textarea className="textarea" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
          <span className="hint">If you leave it empty, “Not specified” is saved.</span>
        </label>
      </div>
      <div className="modal-f">
        <button type="button" className="btn btn-s" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-dp"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm(reason.trim());
            setBusy(false);
          }}
        >
          {busy ? "Rejecting…" : "Yes, reject her"}
        </button>
      </div>
    </Dialog>
  );
}
