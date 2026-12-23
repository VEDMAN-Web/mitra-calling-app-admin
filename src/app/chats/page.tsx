"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import Icon from "@/components/icons";
import Sk from "@/components/Sk";
import Toast from "@/components/Toast";
import { adminFetch } from "@/lib/api";
import { clockTime, dayLabel, listStamp } from "@/lib/format";
import type { ChatMessage, ChatParty, Conversation } from "@/lib/types";

const LIST_LIMIT = 30;
const MSG_LIMIT = 30;

type Thread = {
  conversation: Pick<Conversation, "id" | "user" | "partner">;
  messages: ChatMessage[];
  total: number;
  page: number;
};

function Face({ party, fallback }: { party: ChatParty | null; fallback: string }) {
  const name = party?.name || fallback;
  return (
    <span className={`av ${party?.avatarUrl ? "pic" : ""}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- remote image, shown as is */}
      {party?.avatarUrl ? <img src={party.avatarUrl} alt="" /> : name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function preview(c: Conversation) {
  const last = c.lastMessage;
  if (!last) return "No messages yet";
  const text = last.text?.trim() || "Photo or call";
  return `${last.senderRole === "partner" ? "Girl" : "User"}: ${text}`;
}

export default function ChatsPage() {
  // The address (?userId=&partnerId=) is only known in the browser.
  return (
    <Suspense fallback={null}>
      <Chats />
    </Suspense>
  );
}

function Chats() {
  // A report opens its chat with ?userId=…&partnerId=…
  const address = useSearchParams();
  const userId = address.get("userId");
  const partnerId = address.get("partnerId");
  const filtered = Boolean(userId || partnerId);

  const [convos, setConvos] = useState<Conversation[] | null>(null);
  const [listTotal, setListTotal] = useState(0);
  const [listPage, setListPage] = useState(1);
  const [listError, setListError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");
  // The search is sent to the backend a moment after typing stops.
  const [term, setTerm] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thread, setThread] = useState<Thread | null>(null);
  const [threadError, setThreadError] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const msgsRef = useRef<HTMLDivElement>(null);
  // What the message box should do after the messages change.
  const scrollTo = useRef<{ kind: "bottom" } | { kind: "keep"; height: number } | null>(null);
  const openRequest = useRef(0);
  const listRequest = useRef(0);
  const autoOpened = useRef(false);

  const loadList = useCallback(async (page: number, search: string) => {
    const request = ++listRequest.current;
    setListError(false);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(LIST_LIMIT) });
      if (search) params.set("search", search);
      if (userId) params.set("userId", userId);
      if (partnerId) params.set("partnerId", partnerId);
      const res = await adminFetch(`/api/admin/chats?${params}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { conversations: Conversation[]; total: number };
      if (request !== listRequest.current) return; // a newer search was started meanwhile
      setListTotal(data.total);
      setListPage(page);
      setConvos((old) => (page === 1 || !old ? data.conversations : [...old, ...data.conversations]));
    } catch {
      if (request === listRequest.current) setListError(true);
    }
  }, [userId, partnerId]);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch on mount and when the search changes
    loadList(1, term);
  }, [loadList, term]);

  // Next.js keeps this page in memory. When a different report (or none) sends us here,
  // forget the chat that was open before, or it would sit next to a list it does not belong to.
  useEffect(() => {
    autoOpened.current = false;
    openRequest.current++;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when the address changes
    setSelectedId(null);
    setThread(null);
    setThreadError(false);
  }, [userId, partnerId]);

  const fetchMessages = useCallback(async (id: string, page: number) => {
    const res = await adminFetch(`/api/admin/chats/${id}/messages?page=${page}&limit=${MSG_LIMIT}`);
    if (!res.ok) throw new Error();
    return (await res.json()) as {
      conversation: Thread["conversation"];
      messages: ChatMessage[];
      total: number;
    };
  }, []);

  const openChat = useCallback(
    async (id: string) => {
      const request = ++openRequest.current;
      setSelectedId(id);
      setThread(null);
      setThreadError(false);
      try {
        const data = await fetchMessages(id, 1);
        if (request !== openRequest.current) return; // another chat was opened meanwhile
        scrollTo.current = { kind: "bottom" };
        setThread({ conversation: data.conversation, messages: data.messages, total: data.total, page: 1 });
      } catch {
        if (request === openRequest.current) setThreadError(true);
      }
    },
    [fetchMessages],
  );

  // Coming from a report: open the chat straight away.
  useEffect(() => {
    if (!filtered || autoOpened.current || !convos || convos.length === 0) return;
    autoOpened.current = true;
    openChat(convos[0].id);
  }, [filtered, convos, openChat]);

  async function loadOlder() {
    if (!thread || loadingOlder) return;
    const request = openRequest.current;
    setLoadingOlder(true);
    try {
      const data = await fetchMessages(thread.conversation.id, thread.page + 1);
      if (request !== openRequest.current) return;
      scrollTo.current = { kind: "keep", height: msgsRef.current?.scrollHeight ?? 0 };
      setThread({ ...thread, messages: [...data.messages, ...thread.messages], page: thread.page + 1, total: data.total });
    } catch {
      setToast("Could not load older messages. Try again.");
    } finally {
      setLoadingOlder(false);
    }
  }

  async function loadMoreChats() {
    setLoadingMore(true);
    await loadList(listPage + 1, term);
    setLoadingMore(false);
  }

  // Scroll after the new messages are on screen: down for a fresh chat,
  // or stay where the reader was when older messages are added above.
  useLayoutEffect(() => {
    const el = msgsRef.current;
    const target = scrollTo.current;
    if (!el || !target) return;
    el.scrollTop = target.kind === "bottom" ? el.scrollHeight : el.scrollHeight - target.height;
    scrollTo.current = null;
  }, [thread]);

  const hideToast = useCallback(() => setToast(null), []);

  const hasMoreChats = convos ? convos.length < listTotal : false;
  const hasOlder = thread ? thread.messages.length < thread.total : false;

  const days = useMemo(
    () =>
      (thread?.messages ?? []).map((m, i, all) => {
        const day = dayLabel(m.createdAt);
        const prev = i > 0 ? all[i - 1] : null;
        const newDay = !prev || dayLabel(prev.createdAt) !== day;
        // Print the name when the speaker changes, so a run of messages is not labelled again and again.
        const showName = newDay || prev.senderRole !== m.senderRole || prev.type === "call" || m.type === "call";
        return { m, day: newDay ? day : null, showName };
      }),
    [thread],
  );

  const open = selectedId !== null;
  const userName = thread?.conversation.user?.name || "Deleted user";
  const partnerName = thread?.conversation.partner?.name || "Deleted girl";

  return (
    <AdminShell>
      <div className="wrap">
        <header className="ph">
          <div className="ph-t">
            <h1>Chats</h1>
            <p className="desc">
              Read the chats between users and girls. This screen is for reading only; nothing can be sent or changed
              here.
            </p>
          </div>
          <div className="ph-act">
            <button
              type="button"
              className="btn btn-s"
              onClick={() => {
                loadList(1, term);
                if (selectedId) openChat(selectedId);
              }}
            >
              Refresh
            </button>
          </div>
        </header>

        {filtered && (
          <div className="alert in" style={{ alignItems: "center", justifyContent: "space-between" }}>
            Showing only the chat from the report.
            <Link href="/chats" className="btn btn-s btn-sm">
              Show all chats
            </Link>
          </div>
        )}

        <div className={`chat ${open ? "open" : ""}`}>
          <section className="card chat-list" aria-label="Conversations">
            <div className="chat-list-h">
              <label className="ig search">
                <Icon name="search" />
                <input
                  type="search"
                  placeholder="Search by name"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search chats"
                />
              </label>
            </div>

            <div className="chat-list-b">
              {listError && (
                <div className="alert er" role="alert" style={{ margin: 16, alignItems: "center", justifyContent: "space-between" }}>
                  Could not load the chats.
                  <button type="button" className="btn btn-s btn-sm" onClick={() => loadList(convos ? listPage + 1 : 1, term)}>
                    Try again
                  </button>
                </div>
              )}

              {!convos &&
                !listError &&
                [0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="cv" aria-busy="true">
                    <Sk w={40} h={40} r={999} />
                    <div className="col" style={{ gap: 8 }}>
                      <Sk w="50%" />
                      <Sk w="80%" h={12} />
                    </div>
                  </div>
                ))}

              {convos?.length === 0 && (
                <p className="mut" style={{ padding: 20, margin: 0 }}>
                  {term ? "No chat matches your search." : filtered ? "These two have no chat." : "There are no chats yet."}
                </p>
              )}

              {convos?.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`cv ${selectedId === c.id ? "on" : ""}`}
                  aria-current={selectedId === c.id ? "true" : undefined}
                  onClick={() => openChat(c.id)}
                >
                  <Face party={c.partner} fallback="G" />
                  <span className="col">
                    <span className="nm">{c.partner?.name || "Deleted girl"}</span>
                    <span className="sm with">with {c.user?.name || "Deleted user"}</span>
                    <span className="sm mut pv">{preview(c)}</span>
                  </span>
                  <span className="when">{listStamp(c.lastMessage?.createdAt ?? c.createdAt)}</span>
                </button>
              ))}

              {hasMoreChats && !listError && (
                <div style={{ padding: 16 }}>
                  <button type="button" className="btn btn-s btn-sm btn-w" disabled={loadingMore} onClick={loadMoreChats}>
                    {loadingMore ? "Loading…" : `Show more chats (${listTotal - (convos?.length ?? 0)} left)`}
                  </button>
                </div>
              )}
            </div>
          </section>

          <section className="card chat-pane" aria-label="Conversation">
            {!open && (
              <div className="chat-empty">
                <div className="col" style={{ alignItems: "center", gap: 8 }}>
                  <Icon name="chat" size={32} />
                  {filtered && convos?.length === 0
                    ? "These two have never chatted, so there is nothing to read."
                    : "Choose a chat from the list to read it."}
                </div>
              </div>
            )}

            {open && (
              <>
                <div className="chat-pane-h">
                  <button type="button" className="icon-btn chat-back" onClick={() => setSelectedId(null)} aria-label="Back to all chats">
                    <Icon name="left" />
                  </button>
                  {thread ? (
                    <>
                      <Face party={thread.conversation.partner} fallback="G" />
                      <span className="col">
                        <span className="h3" style={{ overflowWrap: "anywhere" }}>
                          {partnerName}
                        </span>
                        <span className="sm mut" style={{ overflowWrap: "anywhere" }}>
                          chatting with {userName}
                        </span>
                      </span>
                    </>
                  ) : (
                    <>
                      <Sk w={40} h={40} r={999} />
                      <span className="col" style={{ gap: 8 }}>
                        <Sk w={140} h={18} />
                        <Sk w={100} h={12} />
                      </span>
                    </>
                  )}
                </div>

                {threadError ? (
                  <div className="chat-empty">
                    <div className="col" style={{ alignItems: "center", gap: 12 }}>
                      Could not load this chat.
                      <button type="button" className="btn btn-s btn-sm" onClick={() => selectedId && openChat(selectedId)}>
                        Try again
                      </button>
                    </div>
                  </div>
                ) : !thread ? (
                  <div className="chat-msgs" aria-busy="true">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} style={{ alignSelf: i % 2 ? "flex-end" : "flex-start" }}>
                        <Sk w={i % 2 ? 220 : 180} h={40} r={16} />
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="chat-msgs" ref={msgsRef}>
                    {hasOlder && (
                      <button type="button" className="btn btn-s btn-sm chat-more" disabled={loadingOlder} onClick={loadOlder}>
                        {loadingOlder ? "Loading…" : "Show older messages"}
                      </button>
                    )}
                    {thread.messages.length === 0 && <p className="chat-empty">No messages in this chat yet.</p>}
                    {days.map(({ m, day, showName }) => (
                      <Bubble
                        key={m._id}
                        m={m}
                        day={day}
                        name={showName ? (m.senderRole === "user" ? userName : partnerName) : null}
                      />
                    ))}
                  </div>
                )}

                <div className="chat-ro">Read only · You cannot reply from the admin panel</div>
              </>
            )}
          </section>
        </div>
      </div>
      <Toast text={toast} onDone={hideToast} />
    </AdminShell>
  );
}

function ChatImage({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="msg-gone">Image not available</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element -- remote image, shown as is */}
      <img src={url} alt="Photo sent in the chat" loading="lazy" onError={() => setFailed(true)} />
    </a>
  );
}

function formatCallLabel(m: ChatMessage): string {
  if (m.text?.trim()) return m.text.trim();
  const status = m.call?.status;
  if (status === "answered") {
    const secs = Math.max(0, Math.round(m.call?.durationSeconds ?? 0));
    const min = Math.floor(secs / 60);
    const rem = secs % 60;
    return `Call ended - ${min}:${String(rem).padStart(2, "0")}`;
  }
  if (status === "missed") return "Missed call";
  if (status === "declined") return "Call declined";
  return "Video call";
}

/** `name` is null when the previous message came from the same person. */
function Bubble({ m, day, name }: { m: ChatMessage; day: string | null; name: string | null }) {
  const role = m.senderRole === "user" ? "User" : "Girl";
  return (
    <>
      {day && <span className="chat-day">{day}</span>}
      {m.type === "call" ? (
        <span className="msg-call">
          <Icon name="video" size={16} />
          {name ? `${name} (${role}) · ` : ""}
          {formatCallLabel(m)} · {clockTime(m.createdAt)}
        </span>
      ) : (
        <div className={`msg ${m.senderRole}`}>
          {name && (
            <span className="from">
              {name} · {role}
            </span>
          )}
          {m.type === "image" && m.imageUrl && <ChatImage url={m.imageUrl} />}
          {m.text}
          <span className="t">{clockTime(m.createdAt)}</span>
        </div>
      )}
    </>
  );
}
