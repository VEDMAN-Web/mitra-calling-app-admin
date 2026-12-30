"use client";

import { useState } from "react";
import Dialog from "@/components/Dialog";
import Icon from "@/components/icons";
import { adminFetch } from "@/lib/api";

const MAX_MB = 5;
const SAMPLE_URL = "/partners-import-example.csv";
const KNOWN = ["name", "phone", "email", "age", "languages", "bio", "avatarurl", "imageurl", "selfieurl", "previewurl", "videos", "reels"];

type Result = {
  created: number;
  failed: number;
  partners?: { row: number; id: string; name: string }[];
  warnings?: { row: number; id: string; name: string; missing: string[] }[];
  errors?: { row: number; error: string }[];
};

type Picked = {
  file: File;
  rows: number;
  blanks: number;
  unknown: string[];
  problem: string | null;
  header: string[];
  data: string[][];
  nameAt: number;
};

/** Reads CSV text into rows of cells. Handles quotes, commas and line breaks inside quotes, and a leading BOM. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}

async function inspect(file: File): Promise<Picked> {
  const base = { file, rows: 0, blanks: 0, unknown: [] as string[], header: [] as string[], data: [] as string[][], nameAt: -1 };
  if (!/\.csv$/i.test(file.name)) return { ...base, problem: "This is not a .csv file." };
  if (file.size === 0) return { ...base, problem: "This file is empty." };
  if (file.size > MAX_MB * 1024 * 1024) return { ...base, problem: `This file is too big. The limit is ${MAX_MB} MB.` };

  const [header = [], ...data] = parseCsv(await file.text());
  const names = header.map((h) => h.trim().toLowerCase());
  const nameAt = names.indexOf("name");
  if (nameAt < 0) return { ...base, problem: "The first row must be the column names, and one of them must be “name”." };
  if (data.length === 0) return { ...base, problem: "There are no girls in this file, only the column names." };
  return {
    ...base,
    rows: data.length,
    blanks: data.filter((r) => !r[nameAt]?.trim()).length,
    unknown: header.filter((h, i) => h.trim() && !KNOWN.includes(names[i])),
    problem: null,
    header: header.map((h) => h.trim()),
    data,
    nameAt,
  };
}

/** Columns where one cell can hold several values, written with a | between them. */
const LIST_COLUMNS = ["languages", "videos", "reels"];

const oneLine = {
  display: "block",
  maxWidth: 220,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;

/** One cell of the preview. A cell with several values shows one value per line, and every link opens in a new tab. */
function CsvCell({ value, several }: { value: string; several: boolean }) {
  if (!value) return <span className="mut">—</span>;
  const items = several
    ? value
        .split("|")
        .map((v) => v.trim())
        .filter(Boolean)
    : [value];
  const many = items.length > 1;
  return (
    <div className="col" style={{ gap: 4 }}>
      {many && <span className="sm mut">{items.length} items</span>}
      {items.map((item, i) =>
        /^https?:\/\//i.test(item) ? (
          <a key={i} href={item} target="_blank" rel="noopener noreferrer" title={item} style={{ ...oneLine, fontWeight: 600 }}>
            {many && `${i + 1}. `}
            {item}
          </a>
        ) : (
          <span key={i} title={item} style={oneLine}>
            {many && `${i + 1}. `}
            {item}
          </span>
        ),
      )}
    </div>
  );
}

/** The file as a table, so the admin can check it before importing. Row numbers match the ones in the error list. */
function CsvPreview({ picked, onClose }: { picked: Picked; onClose: () => void }) {
  return (
    <Dialog title="Check your file" onClose={onClose} wide>
      <p className="desc">
        {picked.file.name} · {picked.rows} row{picked.rows === 1 ? "" : "s"}. Row 1 is the column names, so the first girl is row 2.
      </p>
      <div className="modal-b">
        <div className="tscroll" style={{ maxHeight: "50vh", overflow: "auto", border: "1px solid var(--line)", borderRadius: 12 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Row</th>
                {picked.header.map((h, i) => {
                  const used = KNOWN.includes(h.toLowerCase());
                  return (
                    <th key={i} title={used ? undefined : "This column is not used"} style={used ? undefined : { opacity: 0.55 }}>
                      {h || "(no name)"}
                      {!used && h ? " · not used" : ""}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {picked.data.map((row, r) => {
                const noName = !row[picked.nameAt]?.trim();
                return (
                  <tr key={r} style={noName ? { background: "var(--er-bg, rgba(220,38,38,.06))" } : undefined}>
                    <td className="num mut">
                      {r + 2}
                      {noName && <span className="sm" style={{ display: "block", color: "var(--er)" }}>no name, skipped</span>}
                    </td>
                    {picked.header.map((_, c) => {
                      return (
                        <td key={c}>
                          <CsvCell value={row[c]?.trim() ?? ""} several={LIST_COLUMNS.includes(picked.header[c].toLowerCase())} />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="modal-f">
        <button type="button" className="btn btn-p" onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  );
}

/** Add many girls from one CSV file. The backend copies every picture and video link into our own storage. */
export default function ImportCsvDialog({ onClose, onDone }: { onClose: () => void; onDone: (created: number) => void }) {
  const [picked, setPicked] = useState<Picked | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState(false);
  const [compress, setCompress] = useState(true);

  async function choose(file?: File) {
    if (!file) return;
    setError(null);
    setPicked(await inspect(file));
  }

  async function send() {
    if (!picked || picked.problem) return;
    setSending(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", picked.file);
    fd.append("compress", compress ? "true" : "false");
    const res = await adminFetch("/api/admin/partners/bulk", { method: "POST", body: fd }).catch(() => null);
    setSending(false);
    if (!res) return setError("Could not reach the server. Check your internet and try again.");
    if (res.status === 413) return setError("The server refused this file because it is too big (error 413).");
    const body = await res.json().catch(() => null);
    if (!res.ok) return setError(body?.message ?? `The server did not answer properly (error ${res.status}). Try again.`);
    setResult(body as Result);
  }

  const close = () => (result ? onDone(result.created) : onClose());

  return (
    <>
    <Dialog title="Import girls from a CSV file" onClose={() => !sending && !preview && close()}>
      {result ? (
        <>
          <div className="modal-b">
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              <span className={`pill ${result.created ? "ok" : "nt"}`}>{result.created} added (In review)</span>
              {result.warnings && result.warnings.length > 0 && (
                <span className="pill wa">{result.warnings.length} need missing items</span>
              )}
              <span className={`pill ${result.failed ? "er" : "nt"}`}>{result.failed} not added</span>
            </div>
            {result.created > 0 && (
              <p className="desc">
                All new girls are saved as <b>In review</b> (hidden from users). Add any missing files listed below, then
                approve each girl.
              </p>
            )}
            {result.warnings && result.warnings.length > 0 && (
              <div className="alert wa col" style={{ gap: 8, alignItems: "stretch" }}>
                <span className="lbl" style={{ margin: 0 }}>Warnings — missing items before approval</span>
                <ul className="col" style={{ gap: 6, margin: 0, paddingLeft: 20, maxHeight: 200, overflowY: "auto" }}>
                  {result.warnings.map((w, i) => (
                    <li key={i} className="sm" style={{ overflowWrap: "anywhere" }}>
                      <b>
                        Row {w.row} ({w.name}):
                      </b>{" "}
                      missing {w.missing.join(", ")}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {result.errors && result.errors.length > 0 && (
              <div className="col" style={{ gap: 8 }}>
                <span className="lbl">These rows were skipped</span>
                <span className="hint">Row 1 is the line with the column names, so the first girl is row 2.</span>
                <ul className="col" style={{ gap: 6, margin: 0, paddingLeft: 20, maxHeight: 220, overflowY: "auto" }}>
                  {result.errors.map((e, i) => (
                    <li key={i} className="sm" style={{ overflowWrap: "anywhere" }}>
                      <b>Row {e.row}:</b> {e.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="modal-f">
            <button type="button" className="btn btn-p" onClick={close}>
              Done
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="desc">
            One girl per row. Only <b>name</b> is needed; every other column is optional. All imported girls start as{" "}
            <b>In review</b> (hidden from users) until you add any missing files and approve them. Pictures and videos must be
            links the server can open; each one is copied into our own storage.
          </p>
          <div className="modal-b">
            <label
              className={`dz ${picked && !picked.problem ? "filled" : ""} ${over ? "over" : ""} ${sending ? "disabled" : ""}`}
              style={{ height: 140 }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!sending) setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                if (!sending) choose(e.dataTransfer.files[0]);
              }}
            >
              <span className="dz-in">
                <Icon name="image" size={24} />
                <span className="dz-t">{picked ? "Choose another file" : "Choose a CSV file"}</span>
                <span className="sm">or drag it here · up to {MAX_MB} MB</span>
                {picked && <span className="sm dz-n">{picked.file.name}</span>}
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={sending}
                aria-label="CSV file"
                onChange={(e) => {
                  choose(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>

            {picked?.problem && (
              <div className="alert er" role="alert">
                {picked.problem}
              </div>
            )}
            {picked && !picked.problem && (
              <div className="col" style={{ gap: 6 }}>
                <span className="row" style={{ gap: 8 }}>
                  <span className="sm">
                    <b>{picked.rows}</b> girl{picked.rows === 1 ? "" : "s"} found in this file.
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={() => setPreview(true)}
                    disabled={sending}
                    title="View the file as a table"
                    aria-label="View the file as a table"
                  >
                    <Icon name="eye" size={18} />
                  </button>
                </span>
                {picked.blanks > 0 && (
                  <span className="sm" style={{ color: "var(--wa-tx)" }}>
                    {picked.blanks} row{picked.blanks === 1 ? " has" : "s have"} no name and will be skipped.
                  </span>
                )}
                {picked.unknown.length > 0 && (
                  <span className="sm mut">Not used: {picked.unknown.join(", ")}.</span>
                )}
              </div>
            )}

            <label
              className="row"
              style={{
                alignItems: "flex-start",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid var(--bd)",
                cursor: sending ? "not-allowed" : "pointer",
                opacity: sending ? 0.65 : 1,
              }}
            >
              <input
                type="checkbox"
                checked={compress}
                disabled={sending}
                onChange={(e) => setCompress(e.target.checked)}
                style={{ marginTop: 3 }}
              />
              <span className="col" style={{ gap: 2 }}>
                <span className="sm" style={{ fontWeight: 600 }}>
                  Compress videos &amp; optimize images
                </span>
                <span className="sm mut">
                  {compress
                    ? "Full length, no trimming. Keeps the original automatically if it is already smaller."
                    : "Faster import. Uploads source files as-is (useful for already compressed links)."}
                </span>
              </span>
            </label>

            <details className="sm">
              <summary style={{ cursor: "pointer", fontWeight: 600 }}>Which columns can I use?</summary>
              <div className="col mut" style={{ gap: 6, marginTop: 8 }}>
                <span>
                  <b>name</b> (needed), phone, email, age, bio
                </span>
                <span>
                  <b>Several values in one cell</b>, with a <b>|</b> between them: <b>languages</b> (<code>Hindi|English</code>),{" "}
                  <b>videos</b> and <b>reels</b> (<code>link1|link2|link3</code>)
                </span>
                <span>
                  <b>One link only</b>: avatarUrl (profile photo), selfieUrl, previewUrl (preview video)
                </span>
                <span>A girl whose phone or email is already used is skipped.</span>
                <span>
                  In the sample file the links (<code>pub-xxxxxxxx.r2.dev</code>) are only examples. Replace them with real public
                  links to your files, such as links from your R2 bucket.
                </span>
              </div>
            </details>
            <a href={SAMPLE_URL} download className="sm" style={{ fontWeight: 600 }}>
              Download a sample CSV
            </a>

            {error && (
              <div className="alert er" role="alert">
                {error}
              </div>
            )}
            {sending && (
              <div className="alert in" role="status">
                {compress
                  ? "Importing… the server is copying and compressing the pictures and videos, so this can take a few minutes. Please keep this window open."
                  : "Importing… the server is copying the pictures and videos as-is, so this can take a minute. Please keep this window open."}
              </div>
            )}
          </div>
          <div className="modal-f">
            <button type="button" className="btn btn-s" onClick={onClose} disabled={sending}>
              Cancel
            </button>
            <button type="button" className="btn btn-p" disabled={sending || !picked || Boolean(picked.problem)} onClick={send}>
              {sending ? "Importing…" : picked && !picked.problem ? `Import ${picked.rows} girl${picked.rows === 1 ? "" : "s"}` : "Import"}
            </button>
          </div>
        </>
      )}
    </Dialog>
    {/* Next to the main popup, not inside it: a popup inside a popup would be cut off by its blurred background. */}
    {preview && picked && !picked.problem && <CsvPreview picked={picked} onClose={() => setPreview(false)} />}
    </>
  );
}
