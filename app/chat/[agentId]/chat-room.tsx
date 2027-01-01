"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowUp, CaretDown, Microphone, Phone, Plus, Smiley, Trash, WarningCircle, X } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import { MoreSheet } from "@/components/app/calm";
import { BOLD, SOFT, toneOf, type Tone } from "@/components/app/calm-tokens";
import { Sheet } from "@/components/app/ui";
import { Markdown } from "@/components/app/markdown";
import type { PersonalAgent } from "@/lib/agents/personalize";
import { TOOLS } from "@/lib/agents/tools";
import { toolGlyph } from "@/lib/tool-icons";
import { api, ApiError } from "@/lib/api";
import { MAX_PICTURES } from "@/lib/chat-limits";
import { shrinkPicture, toBase64, type Picture } from "@/lib/media";
import { clockTime, dayLabel } from "@/lib/format";
import { CREDIT_COSTS } from "@/lib/pricing";
import type { ChatMessage, ChatThread } from "@/lib/types";
import { ChatList, untitled } from "./chat-list";
import { canRate, NoteRating } from "@/components/app/note-rating";
import { ReactionBadge, ReactionPicker } from "./reactions";
import { useVoice, VoiceBar, VoiceMark, type Recording } from "./voice";
import { tr } from "@/lib/i18n";

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

type Pending = ChatMessage & { pending?: true; previews?: Picture[] };
type Page = { messages: ChatMessage[]; has_more: boolean };

const byActivity = (a: ChatThread, b: ChatThread) => b.last_message_at.localeCompare(a.last_message_at);

/** Text chats with one agent, one per topic (the agent and its memory are the same in all of them). Calling stays
 * one tap away in the header. */
export function ChatRoom({
  agent,
  threads: initialThreads,
  threadId: initialThreadId,
  initial,
  hasMore: initialHasMore,
  credits,
  timezone,
  locale,
  say,
}: {
  agent: PersonalAgent;
  threads: ChatThread[];
  threadId: string | null;
  initial: ChatMessage[];
  hasMore: boolean;
  credits: number;
  timezone: string;
  locale: string;
  /** Words to start the message with (Home's More sheet: "Remember that …"). */
  say?: string;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [messages, setMessages] = useState<Pending[]>(initial);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [draft, setDraft] = useState(say ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; status: number; retry?: () => void } | null>(null);
  const [pictures, setPictures] = useState<Picture[]>([]);
  // A voice message being written out, before it's sent.
  const [hearing, setHearing] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const fail = useCallback((text: string) => setError({ text, status: 0 }), []);
  const voice = useVoice((r) => void sendVoice(r), fail);
  const [menu, setMenu] = useState<"closed" | "open" | "confirm">("closed");
  const [threads, setThreads] = useState<ChatThread[]>(initialThreads);
  const [threadId, setThreadId] = useState<string | null>(initialThreadId);
  const [switching, setSwitching] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [more, setMore] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  // The chat on screen, for replies and pages that come back after they switched away.
  const shown = useRef(initialThreadId);
  const titleTimers = useRef<number[]>([]);
  const empty = messages.length === 0;
  const tone = toneOf(agent);
  // A row that is only a reaction shows as the emoji on the other message; what the agent did on the way still shows.
  const visible = messages.filter((m) => !m.silent || m.tools.length > 0);
  const lastWords = visible.findLast((m) => !m.silent);
  const thread = threads.find((t) => t.id === threadId) ?? null;

  useEffect(() => () => titleTimers.current.forEach((t) => window.clearTimeout(t)), []);

  // iPhone Safari doesn't shrink 100dvh for the keyboard: follow the visual viewport so the composer stays above it.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => {
      if (!root.current) return;
      const covered = window.innerHeight - vv.height;
      root.current.style.height = covered > 80 ? `${vv.height}px` : "";
      if (covered > 80) window.scrollTo(0, 0);
    };
    vv.addEventListener("resize", fit);
    return () => vv.removeEventListener("resize", fit);
  }, []);

  const refreshThreads = useCallback(async () => {
    const list = await api<ChatThread[]>(`/agents/${agent.id}/chats`).catch(() => null);
    if (list) setThreads(list);
  }, [agent.id]);

  function show(id: string | null) {
    shown.current = id;
    setThreadId(id);
    // Keep the open chat in the URL (?t=<id>, or ?t=new) without a server round trip.
    window.history.replaceState(null, "", `?t=${id ?? "new"}`);
  }

  async function pick(id: string | null) {
    setListOpen(false);
    setMenu("closed");
    setError(null);
    if (id === threadId) return;
    voice.cancel();
    show(id);
    stick.current = true;
    if (id === null) {
      setMessages([]);
      setHasMore(false);
      input.current?.focus();
      return;
    }
    setSwitching(true);
    try {
      const page = await api<Page>(`/agents/${agent.id}/chats/${id}/messages`);
      if (shown.current !== id) return;
      setMessages(page.messages);
      setHasMore(page.has_more);
    } catch (err) {
      if (shown.current === id) {
        setMessages([]);
        setError({ text: err instanceof Error ? err.message : tr("Couldn't open that chat."), status: 0 });
      }
    } finally {
      if (shown.current === id) setSwitching(false);
    }
  }

  async function rename(id: string, title: string) {
    const before = threads;
    setThreads((list) => list.map((t) => (t.id === id ? { ...t, title } : t)));
    try {
      const saved = await api<ChatThread>(`/agents/${agent.id}/chats/${id}`, { method: "PATCH", body: { title } });
      setThreads((list) => list.map((t) => (t.id === id ? saved : t)));
    } catch {
      setThreads(before);
    }
  }

  async function remove(id: string) {
    setMenu("closed");
    try {
      await api(`/agents/${agent.id}/chats/${id}`, { method: "DELETE" });
    } catch (err) {
      setError({ text: err instanceof Error ? err.message : tr("Couldn't delete that chat."), status: 0 });
      return;
    }
    const rest = threads.filter((t) => t.id !== id);
    setThreads(rest);
    if (id === threadId) void pick(rest[0]?.id ?? null);
  }

  // Follow the conversation down, unless they scrolled up to read.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight, behavior: messages.length > 1 ? "smooth" : "auto" });
  }, [messages, busy]);

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  async function addPictures(list: Iterable<File>) {
    const chosen = [...list].filter((f) => f.type.startsWith("image/"));
    if (!chosen.length) return;
    setError(null);
    const room = MAX_PICTURES - pictures.length;
    try {
      const made = await Promise.all(chosen.slice(0, Math.max(room, 0)).map(shrinkPicture));
      setPictures((p) => [...p, ...made].slice(0, MAX_PICTURES));
      if (chosen.length > room) fail(tr("Up to {0} pictures at a time.", MAX_PICTURES));
    } catch (err) {
      fail(err instanceof Error ? err.message : tr("That picture couldn't be opened."));
    }
    input.current?.focus();
  }

  async function sendVoice(r: Recording) {
    const chat = shown.current;
    setHearing(true);
    setError(null);
    let text: string;
    try {
      ({ text } = await api<{ text: string }>("/voice-messages", { method: "POST", body: { audio: await toBase64(r.blob), mime: r.blob.type } }));
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      // Nobody should have to say it all again because the connection dropped.
      if (shown.current === chat) setError({ text: err instanceof Error ? err.message : tr("That didn't go through."), status, retry: status === 422 ? undefined : () => void sendVoice(r) });
      return;
    } finally {
      setHearing(false);
    }
    if (shown.current === chat) void send(text, { voice: r.seconds });
  }

  /** `reactionTo`: the emoji they put on the agent's question, sent as their answer to it. */
  async function send(text = draft, { reactionTo, voice: seconds, shots = reactionTo ? [] : pictures }: { reactionTo?: string; voice?: number; shots?: Picture[] } = {}) {
    text = text.trim();
    if ((!text && !shots.length) || busy) return;
    setBusy(true);
    setError(null);
    if (!reactionTo) {
      if (seconds === undefined) setDraft("");
      setPictures([]);
    }
    stick.current = true;
    const temp: Pending = {
      id: `pending-${Date.now()}`,
      who: "you",
      text,
      tools: [],
      created_at: new Date().toISOString(),
      pending: true,
      silent: Boolean(reactionTo),
      voice: seconds,
      previews: shots,
    };
    setMessages((m) => [...m, temp]);
    let target = threadId;
    try {
      if (target === null) {
        // A new chat is only made once they actually write something.
        const made = await api<ChatThread>(`/agents/${agent.id}/chats`, { method: "POST" });
        setThreads((list) => [made, ...list.filter((t) => t.id !== made.id)]);
        show(made.id);
        target = made.id;
      }
      const res = await api<{ messages: ChatMessage[]; thread: ChatThread }>(
        `/agents/${agent.id}/chats/${target}/messages`,
        { method: "POST", body: { text, reaction_to: reactionTo, voice: seconds, images: shots.length ? shots.map((s) => s.data) : undefined } },
      );
      setThreads((list) => [res.thread, ...list.filter((t) => t.id !== res.thread.id)].sort(byActivity));
      if (shown.current === target) setMessages((m) => [...m.filter((x) => x.id !== temp.id), ...res.messages]);
      // The first reply names the chat in the background: pick the title up once it's there.
      if (!res.thread.title) {
        titleTimers.current.push(
          window.setTimeout(() => void refreshThreads(), 2500),
          window.setTimeout(() => void refreshThreads(), 7000),
        );
      }
      // Credits and anything the agent changed (memory, reminders) show elsewhere in the app.
      router.refresh();
    } catch (err) {
      if (shown.current !== target) return;
      setMessages((m) => m.filter((x) => x.id !== temp.id));
      const status = err instanceof ApiError ? err.status : 0;
      setError({ text: err instanceof Error ? err.message : tr("Something went wrong. Try again."), status, retry: seconds === undefined ? undefined : () => void send(text, { voice: seconds, shots }) });
      if (reactionTo) return;
      if (seconds === undefined) setDraft((d) => d || text);
      setPictures((p) => (p.length ? p : shots));
    } finally {
      setBusy(false);
      if (!reactionTo) input.current?.focus();
    }
  }

  async function react(m: ChatMessage, emoji: string | null) {
    if (!threadId) return;
    const put = (reaction: string | null | undefined, note = m.note) =>
      setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, reaction, note } : x)));
    put(emoji);
    try {
      const res = await api<{ message: ChatMessage; answer: boolean }>(
        `/agents/${agent.id}/chats/${threadId}/messages/${m.id}/reaction`,
        { method: "PUT", body: { emoji } },
      );
      if (res.message.note) put(emoji, res.message.note); // the emoji said whether it was useful
      // A 👍 on "Want me to…?" is a yes: the agent gets on with it.
      if (res.answer && emoji && shown.current === threadId) void send(emoji, { reactionTo: m.id });
    } catch (err) {
      put(m.reaction);
      setError({ text: err instanceof Error ? err.message : tr("Couldn't add that. Try again."), status: 0 });
    }
  }

  async function loadEarlier() {
    const first = messages[0];
    if (!first || !threadId) return;
    const id = threadId;
    const res = await api<Page>(
      `/agents/${agent.id}/chats/${id}/messages?before=${encodeURIComponent(first.created_at)}`,
    );
    if (shown.current !== id) return;
    stick.current = false;
    setMessages((m) => [...res.messages, ...m]);
    setHasMore(res.has_more);
  }

  const list = (
    <ChatList
      threads={threads}
      current={threadId}
      agentName={agent.name}
      timezone={timezone}
      locale={locale}
      onPick={(id) => void pick(id)}
      onNew={() => void pick(null)}
      onRename={rename}
      onDelete={remove}
    />
  );

  return (
    <div
      ref={root}
      onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        void addPictures(e.dataTransfer.files);
      }}
      className="calm flex h-dvh flex-col bg-page font-body text-ink">
      {/* header: back, who you're talking to (and which chat, tap to switch), call */}
      <header className="relative z-10 shrink-0 bg-page pt-[calc(env(safe-area-inset-top)+20px)] md:pt-7">
        <div className="mx-auto flex max-w-[720px] items-center gap-3 px-4 pb-2 sm:px-6">
          <Link
            href="/app"
            aria-label={tr("Back to Home")}
            className="grid size-12 shrink-0 place-items-center rounded-full border border-ink/[0.08] bg-plate text-[18px] shadow-[0_4px_14px_rgb(18_18_18/0.06)] dark:shadow-none"
          >
            <ArrowLeft />
          </Link>
          <button
            type="button"
            onClick={() => setListOpen(true)}
            aria-haspopup="dialog"
            aria-label={tr("{0}: {1}. Switch chat", agent.name, thread ? (thread.title ?? untitled()) : tr("new chat"))}
            className="mx-auto flex min-w-0 flex-col items-center rounded-[22px] px-3 py-1 transition-colors hover:bg-ink/[0.04]"
          >
            <span className="flex items-center gap-2">
              <span className="size-8 shrink-0 overflow-hidden rounded-full">
                <AgentAvatar agent={agent} halo={false} state={busy ? "thinking" : "idle"} className="size-full" />
              </span>
              <span className="font-display text-[19px] font-medium tracking-[-0.02em]">{agent.name}</span>
            </span>
            <span className="flex max-w-[52vw] items-center gap-1 text-[13px] text-ink-soft sm:max-w-[360px]">
              <span className="truncate">
                {busy ? "typing…" : thread ? (thread.title ?? untitled()) : tr("New chat")}
              </span>
              <CaretDown weight="bold" className="shrink-0 text-[11px]" />
            </span>
          </button>
          <Link
            href={`/call/${agent.id}`}
            aria-label={tr("Call {0}", agent.name)}
            className={cn("grid size-12 shrink-0 place-items-center rounded-full text-[20px] text-[#0E0E10] transition-transform hover:scale-105", BOLD[tone])}
          >
            <Phone weight="fill" />
          </Link>
        </div>
      </header>

        {/* messages */}
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex-1 overflow-y-auto overscroll-contain"
        onClick={() => menu !== "closed" && setMenu("closed")}
      >
        <div className="mx-auto flex min-h-full max-w-[720px] flex-col px-4 pb-4 pt-4 sm:px-6">
          {switching ? (
            <div className="m-auto flex gap-1.5" aria-label={tr("Loading chat")}>
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-2 animate-pulse rounded-full bg-ink/25" style={{ animationDelay: `${i * 150}ms` }} />
              ))}
            </div>
          ) : empty ? (
            <Welcome agent={agent} onPick={(t) => { setDraft(t); input.current?.focus(); }} />
          ) : (
            <>
              {hasMore && (
                <button
                  type="button"
                  onClick={loadEarlier}
                  className="mx-auto mb-4 rounded-full bg-ink/[0.06] px-4 py-1.5 text-[13px] font-semibold text-ink-soft transition-colors hover:bg-ink/10"
                >{tr("Show earlier")}</button>
              )}
              <div className="flex flex-col gap-1.5">
                {visible.map((m, i) => {
                  const prev = visible[i - 1];
                  const day = dayLabel(m.created_at, timezone, locale);
                  const newDay = !prev || dayLabel(prev.created_at, timezone, locale) !== day;
                  const grouped = !newDay && prev?.who === m.who;
                  return (
                    <Fragment key={m.id}>
                      {newDay && (
                        <p className="my-3 text-center text-[12px] font-semibold uppercase tracking-wider text-ink-soft/80">
                          {day}
                        </p>
                      )}
                      <Bubble agent={agent} message={m} tone={tone} last={m === lastWords && !busy} grouped={grouped} timezone={timezone} locale={locale} onReact={(emoji) => void react(m, emoji)} />
                    </Fragment>
                  );
                })}
                <AnimatePresence>{busy && <Typing agent={agent} />}</AnimatePresence>
              </div>
            </>
          )}
        </div>
      </div>


      {/* composer: a floating pill, More on the left, send on the right */}
      <div className="shrink-0 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-2">
        <div className="mx-auto max-w-[720px] px-4 sm:px-6">
            <AnimatePresence>
            {error && (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mb-2 flex items-center gap-2 rounded-2xl bg-coral/10 px-3.5 py-2.5 text-[14px] text-[#B0412C] dark:text-coral"
                role="alert"
              >
                <WarningCircle weight="fill" className="shrink-0" />
                <span className="min-w-0 flex-1">{error.text}</span>
                {error.status === 402 ? (
                  <Link href="/app/billing" className="shrink-0 font-semibold underline underline-offset-4">{tr("Top up")}</Link>
                ) : (
                  error.retry && (
                    <button
                      type="button"
                      onClick={error.retry}
                      className="shrink-0 font-semibold underline underline-offset-4"
                    >{tr("Try again")}</button>
                  )
                )}
              </motion.div>
            )}
          </AnimatePresence>
          <input
            ref={files}
            type="file"
            accept="image/*"
            multiple
            hidden
            aria-label={tr("Pictures")}
            onChange={(e) => {
              void addPictures(e.target.files ?? []);
              e.target.value = "";
            }}
          />
          {pictures.length > 0 && (
            <ul className="mb-2 flex gap-2">
              {pictures.map((p, i) => (
                <li key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={tr("Picture {0}", i + 1)} className="size-[72px] rounded-2xl object-cover" />
                  <button
                    type="button"
                    aria-label={tr("Remove picture {0}", i + 1)}
                    onClick={() => setPictures((list) => list.filter((x) => x !== p))}
                    className="absolute -right-4 -top-4 grid size-11 place-items-center"
                  >
                    <span className="grid size-6 place-items-center rounded-full bg-ink text-[12px] text-page">
                      <X weight="bold" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {voice.on ? <VoiceBar voice={voice} /> : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-end gap-2 rounded-[28px] border border-ink/[0.06] bg-plate p-1.5 shadow-[0_6px_22px_rgb(18_18_18/0.08)] dark:border-white/[0.08] dark:shadow-none"
          >
            <button
              type="button"
              onClick={() => setMore(true)}
              aria-label={tr("More options")}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-ink/[0.05] text-[18px] transition-colors hover:bg-ink/10"
            >
              <Plus weight="bold" />
            </button>
            <label htmlFor="chat-input" className="sr-only">{tr("Message {0}", agent.name)}</label>
            <textarea
              id="chat-input"
              ref={input}
              rows={1}
              value={draft}
              maxLength={4000}
              onChange={(e) => setDraft(e.target.value)}
              onPaste={(e) => {
                const pasted = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
                if (!pasted.length) return;
                e.preventDefault();
                void addPictures(pasted);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover)").matches) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder={hearing ? tr("Listening to your message…") : tr("Message {0}", agent.name)}
              className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-1 py-2.5 text-[16px] leading-snug text-ink outline-none placeholder:text-ink-soft/70"
            />
            {!draft.trim() && !pictures.length ? (
              <button
                type="button"
                aria-label={tr("Record a voice message")}
                disabled={busy || switching || hearing}
                onClick={() => {
                  setError(null);
                  void voice.start();
                }}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-[20px] text-page transition-[transform,opacity] duration-200 hover:scale-105 active:scale-95 disabled:pointer-events-none disabled:opacity-25"
              >
                <Microphone weight="fill" />
              </button>
            ) : (
            <button
              type="submit"
              aria-label={tr("Send")}
              disabled={busy || switching || hearing}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-[19px] text-page transition-[transform,opacity,background-color] duration-200 hover:scale-105 active:scale-95 disabled:pointer-events-none disabled:opacity-25"
            >
              <ArrowUp weight="bold" />
            </button>
            )}
          </form>
          )}
          <p className="mt-2 text-center text-[12px] text-ink-soft/80">{tr("{0} replies per credit · {1} credits left", CREDIT_COSTS.chatRepliesPerCredit, credits)}</p>
        </div>
      </div>

      {/* switch chat: every chat with this agent, a new one, and deleting this one */}
      <Sheet open={listOpen} onClose={() => setListOpen(false)} title={tr("Chats with {0}", agent.name)}>
        <div className="-mx-2">{list}</div>
        {threadId && (
          <button
            type="button"
            onClick={() => {
              if (menu !== "confirm") setMenu("confirm");
              else void remove(threadId).then(() => setListOpen(false));
            }}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-[#B0412C] transition-colors hover:bg-coral/10 dark:text-coral"
          >
            <Trash /> {menu === "confirm" ? tr("Tap again to delete this chat") : tr("Delete this chat")}
          </button>
        )}
      </Sheet>
      <MoreSheet agent={agent} open={more} onClose={() => setMore(false)} onPicture={() => files.current?.click()} />
    </div>
  );
}

function Welcome({ agent, onPick }: { agent: PersonalAgent; onPick: (text: string) => void }) {
  const ideas = [tr("What's on my calendar today?"), tr("Remind me to call Mum at 6pm"), tr("Remember that I'm vegetarian")];
  return (
    <div className="m-auto flex max-w-sm flex-col items-center py-10 text-center">
      <span className="relative">
        <span aria-hidden className="absolute -inset-6 rounded-full opacity-50 blur-2xl" style={{ background: agent.face.skin }} />
        <span className="relative block size-24 overflow-hidden rounded-full shadow-[0_18px_40px_-20px_rgb(0_0_0/0.6)] ring-4 ring-page">
          <AgentAvatar agent={agent} halo={false} className="size-full" />
        </span>
      </span>
      <h1 className="mt-6 font-display text-[30px] leading-tight font-medium tracking-[-0.04em]">{tr("Message {0}", agent.name)}</h1>
      <p className="mt-2 text-[15px] text-ink-soft">{tr("Same {0}, same memory, in writing. For anything you'd rather talk through, call instead.", agent.name)}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {ideas.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onPick(t)}
            className="rounded-full calm-card px-3.5 py-2 text-[14px] text-ink transition-transform duration-200 hover:-translate-y-0.5"
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

function Bubble({
  agent,
  message: m,
  tone,
  last,
  grouped,
  timezone,
  locale,
  onReact,
}: {
  agent: PersonalAgent;
  message: Pending;
  tone: Tone;
  /** The newest message: its react button always shows, so touch screens have one too. */
  last: boolean;
  grouped: boolean;
  timezone: string;
  locale: string;
  onReact: (emoji: string | null) => void;
}) {
  const reduce = useReducedMotion();
  const [picking, setPicking] = useState(false);
  const hold = useRef<number | undefined>(undefined);
  const mine = m.who === "you";
  const canReact = !mine && !m.silent && !m.pending;
  const letGo = () => window.clearTimeout(hold.current);
  return (
    <motion.div
      layout={reduce ? false : "position"}
      initial={reduce ? false : { opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: m.pending ? 0.7 : 1, y: 0, scale: 1 }}
      transition={SPRING}
      className={cn("group flex flex-col", mine ? "items-end" : "items-start", !grouped && "mt-2")}
    >
      {mine && <Pictures message={m} />}
      {!m.silent && m.text && (
        <div
          title={clockTime(m.created_at, timezone, locale)}
          // Hold a message on a touch screen to react, like in any chat app.
          onTouchStart={canReact ? () => (hold.current = window.setTimeout(() => setPicking(true), 450)) : undefined}
          onTouchEnd={letGo}
          onTouchMove={letGo}
          onTouchCancel={letGo}
          className={cn(
            "relative max-w-[85%] break-words px-4 py-2.5 text-[16px] leading-[1.45] sm:max-w-[75%]",
            mine ? cn("whitespace-pre-wrap rounded-[22px] text-ink", SOFT[tone]) : "min-w-0 px-0 text-ink sm:max-w-[92%]",
          )}
        >
          {m.voice != null && <VoiceMark seconds={m.voice} className="mb-0.5" />}
          {mine ? <Linked text={m.text} /> : <Markdown text={m.text} />}
          {canReact && !last && !m.reaction && (
            <ReactButton onClick={() => setPicking(true)} className="absolute -right-9 top-1.5 hidden opacity-0 focus-visible:opacity-100 group-hover:opacity-100 sm:grid" />
          )}
        </div>
      )}
      {mine && m.reaction && (
        <ReactionBadge emoji={m.reaction} label={`${agent.name} reacted ${m.reaction}`} className="-mt-2 mr-3" />
      )}
      {m.tools.length > 0 && (
        <ul className="mt-2 flex max-w-[85%] flex-col gap-1.5 pl-1">
          {m.tools.map((t, i) => (
            <ToolChip key={i} tool={t} tile={agent.face.tile} />
          ))}
        </ul>
      )}
      {canReact && (m.reaction || last || picking) && (
        <div className="relative mt-0.5 flex h-8 items-center">
          {m.reaction ? (
            <ReactionBadge emoji={m.reaction} label={tr("You reacted {0}. Change it", m.reaction)} onClick={() => setPicking(true)} />
          ) : (
            last && <ReactButton onClick={() => setPicking(true)} className="-ml-1.5 grid" />
          )}
          <ReactionPicker
            open={picking}
            current={m.reaction ?? null}
            onClose={() => setPicking(false)}
            onPick={(emoji) => {
              setPicking(false);
              onReact(emoji === m.reaction ? null : emoji);
            }}
          />
        </div>
      )}
      {m.note && canRate(m.created_at) && <NoteRating id={m.note.id} useful={m.note.useful} className="mt-2" />}
    </motion.div>
  );
}

/** The pictures in one of their messages. Each opens full size. */
function Pictures({ message: m }: { message: Pending }) {
  const list = m.previews?.length ? m.previews : (m.images ?? []).map((i) => ({ ...i, url: `/api/v1/chat-images/${i.id}` }));
  if (!list.length) return null;
  return (
    <div className={cn("mb-1 grid max-w-[75%] gap-1", list.length > 1 && "grid-cols-2")}>
      {list.map((p, i) => (
        <a key={p.url.slice(-40) + i} href={m.previews ? undefined : p.url} target="_blank" rel="noopener noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={p.url}
            alt={tr("Picture you sent")}
            width={p.width}
            height={p.height}
            className={cn("rounded-[20px] object-cover", list.length > 1 ? "size-36" : "h-auto max-h-80 w-auto max-w-full")}
          />
        </a>
      ))}
    </div>
  );
}

function ReactButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={tr("React")}
      className={cn("size-8 place-items-center rounded-full text-[19px] text-ink-soft transition-[opacity,background-color] hover:bg-ink/[0.06] hover:text-ink", className)}
    >
      <Smiley />
    </button>
  );
}

function ToolChip({ tool, tile }: { tool: ChatMessage["tools"][number]; tile: string }) {
  const meta = TOOLS[tool.name];
  let label = tool.name.replaceAll("_", " ");
  try {
    if (meta) label = (meta.done ?? meta.label)(tool.args);
  } catch {
    // a label that can't read these args falls back to the tool's name
  }
  return (
    <li className="flex min-w-0 items-center gap-2 text-[13px] text-ink-soft">
      <span
        aria-hidden
        className={cn("grid size-[22px] shrink-0 place-items-center rounded-full text-[12px]", tool.ok ? "text-[#1B1A17]" : "bg-coral/15 text-[#B0412C] dark:text-coral")}
        style={tool.ok ? { background: tile } : undefined}
      >
        {tool.ok ? toolGlyph(tool.name, { weight: "bold" }) : <WarningCircle weight="bold" />}
      </span>
      <span className="truncate">{tool.ok ? label : tr("Couldn't: {0}", label)}</span>
    </li>
  );
}

function Typing({ agent }: { agent: PersonalAgent }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={SPRING}
      className="mt-2 flex"
      aria-label={tr("{0} is typing", agent.name)}
    >
      <div className="flex gap-1 rounded-[22px] rounded-bl-md px-4 py-3.5" style={{ background: agent.face.tile }}>
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="size-2 rounded-full bg-[#161514]/45"
            animate={reduce ? undefined : { y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
          />
        ))}
      </div>
    </motion.div>
  );
}

/** Plain text with web links made clickable. */
function Linked({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>"')\]]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {p.replace(/^https?:\/\//, "").replace(/\/$/, "")}
          </a>
        ) : (
          p
        ),
      )}
    </>
  );
}
