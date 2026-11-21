"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Alarm,
  ArrowLeft,
  ArrowUp,
  Brain,
  Browser,
  CalendarCheck,
  ChatsCircle,
  DotsThree,
  MagnifyingGlass,
  NotePencil,
  Phone,
  Sparkle,
  Trash,
  WarningCircle,
  X,
  type Icon,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import { btn } from "@/components/app/btn";
import { Markdown } from "@/components/app/markdown";
import type { PersonalAgent } from "@/lib/agents/personalize";
import { TOOLS } from "@/lib/agents/tools";
import { api, ApiError } from "@/lib/api";
import { clockTime, dayLabel } from "@/lib/format";
import { CREDIT_COSTS } from "@/lib/pricing";
import type { CallAction } from "@/lib/call/types";
import type { ChatMessage, ChatThread } from "@/lib/types";
import { ChatList, UNTITLED } from "./chat-list";

const KIND_ICON: Record<CallAction["kind"], Icon> = {
  memory: Brain,
  calendar: CalendarCheck,
  schedule: Alarm,
  search: MagnifyingGlass,
  task: Browser,
  recap: NotePencil,
  other: Sparkle,
};

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

type Pending = ChatMessage & { pending?: true };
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
}: {
  agent: PersonalAgent;
  threads: ChatThread[];
  threadId: string | null;
  initial: ChatMessage[];
  hasMore: boolean;
  credits: number;
  timezone: string;
  locale: string;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [messages, setMessages] = useState<Pending[]>(initial);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; status: number; retry?: string } | null>(null);
  const [menu, setMenu] = useState<"closed" | "open" | "confirm">("closed");
  const [threads, setThreads] = useState<ChatThread[]>(initialThreads);
  const [threadId, setThreadId] = useState<string | null>(initialThreadId);
  const [switching, setSwitching] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  // The chat on screen, for replies and pages that come back after they switched away.
  const shown = useRef(initialThreadId);
  const titleTimers = useRef<number[]>([]);
  const empty = messages.length === 0;
  const thread = threads.find((t) => t.id === threadId) ?? null;

  useEffect(() => () => titleTimers.current.forEach((t) => window.clearTimeout(t)), []);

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
        setError({ text: err instanceof Error ? err.message : "Couldn't open that chat.", status: 0 });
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
      setError({ text: err instanceof Error ? err.message : "Couldn't delete that chat.", status: 0 });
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

  async function send(text = draft) {
    text = text.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    setDraft("");
    stick.current = true;
    const temp: Pending = {
      id: `pending-${Date.now()}`,
      who: "you",
      text,
      tools: [],
      created_at: new Date().toISOString(),
      pending: true,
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
        { method: "POST", body: { text } },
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
      setError({ text: err instanceof Error ? err.message : "Something went wrong. Try again.", status, retry: text });
      setDraft((d) => d || text);
    } finally {
      setBusy(false);
      input.current?.focus();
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
    <div className="flex h-dvh bg-page font-body text-ink">
      {/* this agent's chats: a sidebar on wide screens */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-line pt-[env(safe-area-inset-top)] lg:flex xl:w-80">
        <div className="flex h-16 shrink-0 items-center gap-2 px-3">
          <Link href={`/app/agents/${agent.id}`} aria-label="Back" className={btn.icon}>
            <ArrowLeft />
          </Link>
          <span className="font-display text-[19px] font-medium tracking-[-0.03em]">Chats</span>
        </div>
        {list}
      </aside>

      {/* …and a sheet behind a button on narrow ones */}
      <AnimatePresence>
        {listOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.button
              type="button"
              aria-label="Close chats"
              onClick={() => setListOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-black/40"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`Chats with ${agent.name}`}
              initial={reduce ? { opacity: 0 } : { x: "-100%" }}
              animate={reduce ? { opacity: 1 } : { x: 0 }}
              exit={reduce ? { opacity: 0 } : { x: "-100%" }}
              transition={reduce ? { duration: 0.15 } : { type: "spring", stiffness: 420, damping: 40 }}
              onKeyDown={(e) => e.key === "Escape" && setListOpen(false)}
              className="absolute inset-y-0 left-0 flex w-[min(20rem,86vw)] flex-col bg-page pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-[24px_0_60px_-24px_rgb(0_0_0/0.45)]"
            >
              <div className="flex h-16 shrink-0 items-center justify-between pl-5 pr-2">
                <span className="font-display text-[21px] font-medium tracking-[-0.03em]">Chats with {agent.name}</span>
                <button type="button" aria-label="Close" autoFocus onClick={() => setListOpen(false)} className={btn.icon}>
                  <X />
                </button>
              </div>
              {list}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* header */}
        <header className="relative z-10 border-b border-line bg-page/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-2xl items-center gap-2 px-2 sm:px-4">
            <Link href={`/app/agents/${agent.id}`} aria-label="Back" className={cn(btn.icon, "lg:hidden")}>
              <ArrowLeft />
            </Link>
            <Link href={`/app/agents/${agent.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-full py-1">
              <span className="size-10 shrink-0 overflow-hidden rounded-full ring-2 ring-page">
                <AgentAvatar agent={agent} halo={false} state={busy ? "thinking" : "idle"} className="size-full" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-display text-[19px] leading-tight font-medium tracking-[-0.03em]">
                  {agent.name}
                </span>
                <span className="block truncate text-[13px] text-ink-soft">
                  {busy ? <span className="text-teal">typing…</span> : thread ? (thread.title ?? UNTITLED) : agent.role}
                </span>
              </span>
            </Link>
            <button
              type="button"
              aria-label="Chats"
              aria-expanded={listOpen}
              onClick={() => setListOpen(true)}
              className={cn(btn.icon, "lg:hidden")}
            >
              <ChatsCircle />
            </button>
            <div className="relative">
              <button
                type="button"
                aria-label="More"
                aria-expanded={menu !== "closed"}
                onClick={() => setMenu((m) => (m === "closed" ? "open" : "closed"))}
                className={btn.icon}
              >
                <DotsThree weight="bold" />
              </button>
              <AnimatePresence>
                {menu !== "closed" && (
                  <motion.div
                    initial={reduce ? false : { opacity: 0, scale: 0.96, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 top-12 w-56 origin-top-right rounded-2xl bg-plate p-1.5 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.45)] ring-1 ring-line"
                  >
                    <button
                      type="button"
                      onClick={() => void pick(null)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium text-ink transition-colors hover:bg-ink/[0.06]"
                    >
                      <NotePencil />
                      New chat
                    </button>
                    <button
                      type="button"
                      disabled={!threadId}
                      onClick={() => {
                      if (menu !== "confirm") setMenu("confirm");
                      else if (threadId) void remove(threadId);
                    }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium text-[#B0412C] transition-colors hover:bg-coral/10 disabled:opacity-40 dark:text-coral"
                    >
                      <Trash />
                      {menu === "confirm" ? "Tap again to delete" : "Delete this chat"}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <Link href={`/call/${agent.id}`} className={cn(btn.call, "h-10 px-4 text-[14px] sm:px-5")}>
              <Phone weight="fill" />
              <span>
                Call<span className="hidden sm:inline"> {agent.name}</span>
              </span>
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
          <div className="mx-auto flex min-h-full max-w-2xl flex-col px-4 pb-4 pt-6 sm:px-6">
            {switching ? (
              <div className="m-auto flex gap-1.5" aria-label="Loading chat">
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
                  >
                    Show earlier
                  </button>
                )}
                <div className="mt-auto flex flex-col gap-1.5">
                  {messages.map((m, i) => {
                    const prev = messages[i - 1];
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
                        <Bubble agent={agent} message={m} grouped={grouped} timezone={timezone} locale={locale} />
                      </Fragment>
                    );
                  })}
                  <AnimatePresence>{busy && <Typing agent={agent} />}</AnimatePresence>
                </div>
              </>
            )}
          </div>
        </div>

        {/* composer */}
        <div className="border-t border-line bg-page/90 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 backdrop-blur-xl">
          <div className="mx-auto max-w-2xl px-3 sm:px-6">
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
                    <Link href="/app/billing" className="shrink-0 font-semibold underline underline-offset-4">
                      Top up
                    </Link>
                  ) : (
                    error.retry && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraft("");
                          void send(error.retry);
                        }}
                        className="shrink-0 font-semibold underline underline-offset-4"
                      >
                        Try again
                      </button>
                    )
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="flex items-end gap-2 rounded-[26px] bg-plate p-1.5 pl-4 ring-1 ring-line transition-shadow focus-within:ring-ink/30"
            >
              <label htmlFor="chat-input" className="sr-only">
                Message {agent.name}
              </label>
              <textarea
                id="chat-input"
                ref={input}
                rows={1}
                value={draft}
                maxLength={4000}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover: hover)").matches) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder={`Message ${agent.name}`}
                className="max-h-40 min-h-9 flex-1 resize-none bg-transparent py-2 text-[16px] leading-snug text-ink outline-none placeholder:text-ink-soft/70"
              />
              <button
                type="submit"
                aria-label="Send"
                disabled={busy || switching || !draft.trim()}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-[19px] text-page transition-[transform,opacity] duration-200 hover:scale-105 active:scale-95 disabled:pointer-events-none disabled:opacity-25"
              >
                <ArrowUp weight="bold" />
              </button>
            </form>
            <p className="mt-2 text-center text-[12px] text-ink-soft/80">
              {CREDIT_COSTS.chatRepliesPerCredit} replies per credit · {credits} credits left
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Welcome({ agent, onPick }: { agent: PersonalAgent; onPick: (text: string) => void }) {
  const ideas = ["What's on my calendar today?", "Remind me to call Mum at 6pm", "Remember that I'm vegetarian"];
  return (
    <div className="m-auto flex max-w-sm flex-col items-center py-10 text-center">
      <span className="relative">
        <span aria-hidden className="absolute -inset-6 rounded-full opacity-50 blur-2xl" style={{ background: agent.face.skin }} />
        <span className="relative block size-24 overflow-hidden rounded-full shadow-[0_18px_40px_-20px_rgb(0_0_0/0.6)] ring-4 ring-page">
          <AgentAvatar agent={agent} halo={false} className="size-full" />
        </span>
      </span>
      <h1 className="mt-6 font-display text-[30px] leading-tight font-medium tracking-[-0.04em]">Message {agent.name}</h1>
      <p className="mt-2 text-[15px] text-ink-soft">
        Same {agent.name}, same memory, in writing. For anything you&apos;d rather talk through, call instead.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {ideas.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onPick(t)}
            className="rounded-full bg-plate px-3.5 py-2 text-[14px] text-ink ring-1 ring-line transition-transform duration-200 hover:-translate-y-0.5"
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
  grouped,
  timezone,
  locale,
}: {
  agent: PersonalAgent;
  message: Pending;
  grouped: boolean;
  timezone: string;
  locale: string;
}) {
  const reduce = useReducedMotion();
  const mine = m.who === "you";
  return (
    <motion.div
      layout={reduce ? false : "position"}
      initial={reduce ? false : { opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: m.pending ? 0.7 : 1, y: 0, scale: 1 }}
      transition={SPRING}
      className={cn("group flex flex-col", mine ? "items-end" : "items-start", !grouped && "mt-2")}
    >
      <div
        title={clockTime(m.created_at, timezone, locale)}
        className={cn(
          "max-w-[85%] break-words px-4 py-2.5 text-[16px] leading-[1.45] sm:max-w-[75%]",
          mine
            ? "whitespace-pre-wrap rounded-[22px] rounded-br-md bg-ink text-page"
            : "min-w-0 rounded-[22px] rounded-bl-md text-[#161514]",
        )}
        style={mine ? undefined : { background: agent.face.tile }}
      >
        {mine ? <Linked text={m.text} /> : <Markdown text={m.text} />}
      </div>
      {m.tools.length > 0 && (
        <ul className="mt-1.5 flex max-w-[85%] flex-wrap gap-1.5">
          {m.tools.map((t, i) => (
            <ToolChip key={i} tool={t} />
          ))}
        </ul>
      )}
    </motion.div>
  );
}

function ToolChip({ tool }: { tool: ChatMessage["tools"][number] }) {
  const meta = TOOLS[tool.name];
  const Glyph = tool.ok ? KIND_ICON[meta?.kind ?? "other"] : WarningCircle;
  let label = tool.name.replaceAll("_", " ");
  try {
    if (meta) label = (meta.done ?? meta.label)(tool.args);
  } catch {
    // a label that can't read these args falls back to the tool's name
  }
  return (
    <li
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-medium",
        tool.ok ? "bg-ink/[0.05] text-ink-soft" : "bg-coral/10 text-[#B0412C] dark:text-coral",
      )}
    >
      <Glyph weight="fill" className={cn("shrink-0", tool.ok && "text-teal")} />
      <span className="truncate">{tool.ok ? label : `Couldn't: ${label}`}</span>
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
      aria-label={`${agent.name} is typing`}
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
