"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import { adminFetch } from "@/lib/api";
import { maskPhone } from "@/lib/format";
import { fileUrl } from "@/lib/profile";
import { SHOW_SAMPLE, sampleApplicants } from "@/lib/sample";
import type { IdDocumentType, Partner } from "@/lib/types";

const questions = [
  { text: "Is the ID photo clear and easy to read?", reason: "ID photo is blurry" },
  { text: "Does the selfie match the face on the ID?", reason: "Selfie does not match the ID" },
  { text: "Is she 18 or older on the ID?", reason: "She is under 18" },
];
const reasons = [...questions.map((q) => q.reason), "ID looks fake or edited"];

const idLabels: Record<IdDocumentType, string> = {
  aadhaar: "Aadhaar card",
  driving_licence: "Driving licence",
  passport: "Passport",
  voter_id: "Voter ID",
};

type Answers = (boolean | null)[];
const unanswered: Answers = [null, null, null];

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function ago(createdAt: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000));
  const [n, unit] =
    minutes < 60 ? [minutes, "minute"] : minutes < 1440 ? [Math.floor(minutes / 60), "hour"] : [Math.floor(minutes / 1440), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
}

const signedUp = (createdAt: string) => `signed up ${ago(createdAt)}`;

/** Same shape as the real screen, so nothing jumps when the data arrives. */
function ApprovalSkeleton() {
  return (
    <div className="split" role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <section className="card col" style={{ gap: 24 }}>
        <div className="row" style={{ gap: 16 }}>
          <Sk w={56} h={56} r={999} />
          <div className="col" style={{ gap: 8, flex: 1 }}>
            <Sk w="45%" h={18} />
            <Sk w="70%" />
          </div>
        </div>
        <div className="g2" style={{ gap: 16, gridTemplateColumns: "repeat(auto-fit,minmax(min(220px,100%),1fr))" }}>
          {[0, 1].map((i) => (
            <div key={i} className="sk" style={{ aspectRatio: "4/3", borderRadius: 12 }} />
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Sk h={64} r={12} />
          <Sk h={64} r={12} />
        </div>
      </section>
      <section className="card col" style={{ gap: 24 }}>
        <Sk w="60%" h={20} />
        {[0, 1, 2].map((i) => (
          <div key={i} className="col" style={{ gap: 12 }}>
            <Sk w="85%" />
            <Sk h={44} r={12} />
          </div>
        ))}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Sk h={48} r={12} />
          <Sk h={48} r={12} />
        </div>
      </section>
    </div>
  );
}

export default function ApprovalsPage() {
  const [partners, setPartners] = useState<Partner[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [sample, setSample] = useState(false); // made-up girls, shown only when nobody is really waiting
  // The girl being checked. Empty means the list of waiting girls is shown.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Answers belong to one partner, so they can never carry over to the next one.
  const [check, setCheck] = useState<{ id: string; answers: Answers; reason?: string }>({ id: "", answers: unanswered });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "in" | "er"; text: string } | null>(null);
  const [zoom, setZoom] = useState<{ src: string; title: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    const res = await adminFetch("/api/admin/partners/pending").catch(() => null);
    if (!res?.ok) {
      setLoadError(true);
      return;
    }
    const list: Partner[] = (await res.json()).partners;
    const useSample = list.length === 0 && SHOW_SAMPLE;
    setSample(useSample);
    setPartners(useSample ? sampleApplicants() : list);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    load();
  }, [load]);

  // Close the photo popup when leaving the page.
  useLayoutEffect(() => {
    return () => {
      setZoom(null);
      setNotice(null);
    };
  }, []);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setZoom(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);

  const total = partners?.length ?? 0;
  const position = partners?.findIndex((p) => p._id === selectedId) ?? -1;
  const current = position >= 0 ? partners?.[position] : undefined;

  const answers = current && check.id === current._id ? check.answers : unanswered;
  const anyNo = answers.some((a) => a === false);
  const allYes = answers.every((a) => a === true);
  const firstNo = answers.indexOf(false);
  const reason = (current && check.id === current._id && check.reason) || reasons[Math.max(0, firstNo)];

  const idImage = fileUrl(current?.idDocument?.imageUrl);
  const selfie = fileUrl(current?.selfieImageUrl);
  const hasPhotos = Boolean(idImage && selfie);
  const canApprove = allYes && hasPhotos && !busy;

  function answer(question: number, value: boolean) {
    if (!current) return;
    const next = answers.map((a, i) => (i === question ? value : a));
    setCheck({ id: current._id, answers: next, reason: check.id === current._id ? check.reason : undefined });
    setNotice(null);
  }

  /** Opens the girl at this place in the list, or the list itself when there is none. */
  function go(to: number | null) {
    setSelectedId(to === null ? null : (partners?.[to]._id ?? null));
    setCheck({ id: "", answers: unanswered });
    setNotice(null);
    window.scrollTo({ top: 0 });
  }

  async function decide(action: "approve" | "reject") {
    if (!current) return;
    if (sample) {
      setPartners((list) => list?.filter((p) => p._id !== current._id) ?? null);
      setSelectedId(null);
      setCheck({ id: "", answers: unanswered });
      setNotice({ tone: "in", text: `Sample girl: nothing was saved.` });
      window.scrollTo({ top: 0 });
      return;
    }
    setBusy(true);
    setNotice(null);
    const res = await adminFetch(`/api/admin/partners/${current._id}/${action}`, {
      method: "POST",
      ...(action === "reject" && { body: JSON.stringify({ reason }) }),
    }).catch(() => null);
    setBusy(false);

    if (!res?.ok) {
      setNotice({ tone: "er", text: `Could not ${action} ${current.name}. Please try again.` });
      return;
    }
    setPartners((list) => list?.filter((p) => p._id !== current._id) ?? null);
    setSelectedId(null);
    setCheck({ id: "", answers: unanswered });
    setNotice({ tone: "in", text: `${current.name} was ${action === "approve" ? "approved" : "rejected"}.` });
    window.scrollTo({ top: 0 });
  }

  function handleReject() {
    if (!anyNo) {
      setNotice({ tone: "er", text: "First press No on what is wrong, then pick a reason and press Reject." });
      return;
    }
    decide("reject");
  }

  const help = !hasPhotos
    ? "Approve is locked because a photo is missing."
    : allYes
      ? "All good. Press Approve to let her start taking calls."
      : anyNo
        ? "Pick a reason above, then press Reject."
        : "Answer all 3 questions to continue.";

  const photos = [
    {
      src: idImage,
      title: "ID card photo",
      caption: current?.idDocument?.type ? idLabels[current.idDocument.type] : "ID card",
    },
    { src: selfie, title: "Selfie", caption: "Taken in the app" },
  ];

  return (
    <AdminShell pendingCount={partners ? (sample ? 0 : total) : null}>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Approve new girls</h1>
            <p className="desc">
              {current
                ? "Look at her ID and selfie, answer the 3 questions, then approve or reject her."
                : "Girls who signed up in the Partner app and are waiting. Pick a girl to check her ID and selfie, then approve or reject her."}
            </p>
          </div>
          <div className="ph-act">
            {current ? (
              <>
                <button type="button" className="btn btn-s" disabled={busy} onClick={() => go(null)}>
                  <Icon name="left" />
                  Back to the list
                </button>
                <span className="pill nt count">
                  Girl {position + 1} of {total}
                </span>
              </>
            ) : (
              partners &&
              total > 0 && <span className="pill nt count">{total} waiting</span>
            )}
          </div>
        </header>

        {sample && total > 0 && (
          <div className="alert in">Nobody is really waiting. These are sample girls to show the design.</div>
        )}

        {notice && (
          <div className={`alert ${notice.tone}`} role="status">
            {notice.text}
          </div>
        )}

        {loadError && (
          <div className="alert er" role="alert" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Could not load the list.
            <button type="button" className="btn btn-s btn-sm" onClick={load}>
              Try again
            </button>
          </div>
        )}

        {!loadError && !partners && <ApprovalSkeleton />}

        {!loadError && partners && total === 0 && (
          <div className="card" style={{ textAlign: "center", padding: "48px 24px" }}>
            <h2 className="h2">No one is waiting</h2>
            <p className="mut" style={{ marginTop: 8 }}>
              New sign ups from the Partner app will show up here.
            </p>
          </div>
        )}

        {partners && total > 0 && !current && (
          <section className="card flush">
            <div className="tscroll">
              <table className="table stack s-sm">
                <thead>
                  <tr>
                    <th>Girl</th>
                    <th>Signed up</th>
                    <th>ID and selfie</th>
                    <th className="act">
                      <span className="sr-only">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {partners.map((p, i) => {
                    const photosOk = Boolean(p.idDocument?.imageUrl && p.selfieImageUrl);
                    return (
                      <tr key={p._id}>
                        <td data-label="Girl" className="full">
                          <span className="who">
                            <span className="av">{initials(p.name)}</span>
                            <span className="col">
                              <span className="nm" style={{ overflowWrap: "anywhere" }}>
                                {p.name}
                              </span>
                              <span className="sm mut" style={{ overflowWrap: "anywhere" }}>
                                {p.phone ? maskPhone(p.phone) : (p.email ?? "No phone or email")}
                              </span>
                            </span>
                          </span>
                        </td>
                        <td data-label="Signed up">{ago(p.createdAt)}</td>
                        <td data-label="ID and selfie">
                          <span className={`pill ${photosOk ? "ok" : "wa"}`}>
                            <span className="dot" />
                            {photosOk ? "Both uploaded" : "A photo is missing"}
                          </span>
                        </td>
                        <td data-label="Action" className="act">
                          <button type="button" className="btn btn-p btn-sm" onClick={() => go(i)}>
                            Review
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {current && (
          <>
            <div className="split">
              <section className="card">
                <div className="row" style={{ gap: 16, marginBottom: 24 }}>
                  <span className="av lg">{initials(current.name)}</span>
                  <span className="col" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                    <h2 className="h2">{current.name}</h2>
                    <span className="sm mut">
                      {current.phone ? maskPhone(current.phone) : current.email} · {signedUp(current.createdAt)}
                    </span>
                  </span>
                </div>

                <div className="g2" style={{ gap: 16, gridTemplateColumns: "repeat(auto-fit,minmax(min(220px,100%),1fr))" }}>
                  {photos.map((photo) => (
                    <figure key={photo.title} className="col" style={{ margin: 0 }}>
                      {photo.src ? (
                        <button
                          type="button"
                          className="photo"
                          onClick={() => setZoom({ src: photo.src!, title: photo.title })}
                          aria-label={`Zoom ${photo.title}`}
                        >
                          <img src={photo.src} alt={photo.title} />
                        </button>
                      ) : (
                        <div className="drop" style={{ aspectRatio: "4/3", cursor: "default" }}>
                          <Icon name="image" size={28} />
                          <span>{photo.title} not uploaded</span>
                        </div>
                      )}
                      <figcaption className="sm mut" style={{ marginTop: 8 }}>
                        {photo.caption}
                        {photo.src && " · tap to zoom"}
                      </figcaption>
                    </figure>
                  ))}
                </div>

                <div
                  className="g3"
                  style={{ marginTop: 24, gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(min(140px,100%),1fr))" }}
                >
                  {[
                    { k: "Age", v: current.age ? `${current.age} years` : "Not given" },
                    { k: "Languages", v: current.languages?.join(", ") || "Not given" },
                  ].map((fact) => (
                    <div key={fact.k} className="fact">
                      <span className="k">{fact.k}</span>
                      <span className="v text">
                        {fact.v}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="card" style={{ display: "flex", flexDirection: "column" }}>
                <div className="card-h" style={{ marginBottom: 4 }}>
                  <div>
                    <h2 className="h2">Check these 3 things</h2>
                    <p className="desc">Answer each question. Approve unlocks only when all three answers are Yes.</p>
                  </div>
                </div>

                <div>
                  {questions.map((q, i) => (
                    <div key={q.text} className="qrow">
                      <span style={{ flex: "1 1 200px", fontWeight: 500 }}>{q.text}</span>
                      <span className="yn">
                        <button
                          type="button"
                          className={answers[i] === true ? "yes" : ""}
                          aria-pressed={answers[i] === true}
                          onClick={() => answer(i, true)}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          className={answers[i] === false ? "no" : ""}
                          aria-pressed={answers[i] === false}
                          onClick={() => answer(i, false)}
                        >
                          No
                        </button>
                      </span>
                    </div>
                  ))}
                </div>

                {anyNo && (
                  <label className="field" style={{ marginTop: 8 }}>
                    <span className="lbl">Why are you rejecting her?</span>
                    <select
                      className="select"
                      value={reason}
                      onChange={(e) => setCheck({ id: current._id, answers, reason: e.target.value })}
                    >
                      {reasons.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                    <span className="hint">She will see this reason in the Partner app and can try again.</span>
                  </label>
                )}

                <div className="g2" style={{ gap: 12, marginTop: 24, gridTemplateColumns: "1fr 1fr" }}>
                  <button type="button" className={`btn ${anyNo ? "btn-dp" : "btn-d"}`} disabled={busy} onClick={handleReject}>
                    Reject
                  </button>
                  <button
                    type="button"
                    className={`btn ${canApprove ? "btn-p" : "off"}`}
                    disabled={busy}
                    aria-disabled={!canApprove}
                    onClick={() => canApprove && decide("approve")}
                  >
                    <Icon name="check" size={18} />
                    Approve
                  </button>
                </div>
                <p className="hint" style={{ marginTop: 12, textAlign: "center" }}>
                  {help}
                </p>
              </section>
            </div>

            <div className="bar" style={{ paddingTop: 20 }}>
              <button
                type="button"
                className={`btn ${position === 0 ? "off" : "btn-s"}`}
                disabled={position === 0 || busy}
                onClick={() => go(position - 1)}
              >
                <Icon name="left" />
                Previous girl
              </button>
              <button
                type="button"
                className={`btn ${position >= total - 1 ? "off" : "btn-s"}`}
                disabled={position >= total - 1 || busy}
                onClick={() => go(position + 1)}
              >
                Skip for now
                <Icon name="right" />
              </button>
            </div>
          </>
        )}
      </div>

      {zoom && (
        <div className="modal-bg" onClick={() => setZoom(null)}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-label={zoom.title} onClick={(e) => e.stopPropagation()}>
            <h2>{zoom.title}</h2>
            <button type="button" className="icon-btn modal-x" onClick={() => setZoom(null)} aria-label="Close">
              <Icon name="close" />
            </button>
            <img className="zoomed" src={zoom.src} alt={zoom.title} />
          </div>
        </div>
      )}
    </AdminShell>
  );
}
