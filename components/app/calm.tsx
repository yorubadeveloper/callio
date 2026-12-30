"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import { api, ApiError } from "@/lib/api";
import type { PersonalAgent } from "@/lib/agents/personalize";
import type { Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LinkPending } from "./link-pending";
import { BOLD, MESSAGE_PATH, PHONE_PATH, TINT, tintFor, toneOf } from "./calm-tokens";
import { Sheet } from "./ui";
import { tr } from "@/lib/i18n";

export { MESSAGE_PATH, PHONE_PATH, tintFor };

// v2 "Calm" building blocks: one big Call button, round side actions, the agent card with its switcher, the More
// sheet, and the Needs you card. Teal is only ever for calling.

export function Icon({ d, size = 22, width = 1.9, className }: { d: string; size?: number; width?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d={d} />
    </svg>
  );
}

/** The big teal Call button with its slow liquid halo. */
export function CallButton({ agent, size = 88, label, ink = false }: { agent: Pick<PersonalAgent, "id" | "name">; size?: number; label?: string; /** Black, for an agent's full colour, where teal would sink in. */ ink?: boolean }) {
  return (
    <Link
      href={`/call/${agent.id}`}
      className="group flex flex-col items-center gap-3.5 text-[15px] font-bold text-ink"
    >
      <span className="relative grid place-items-center" style={{ width: size, height: size }}>
        <span aria-hidden className={cn("calm-halo absolute -inset-3 rounded-full", ink ? "bg-white/30" : "bg-teal/35 dark:bg-teal/25")} />
        <span aria-hidden className={cn("calm-halo-2 absolute -inset-[5px] rounded-full", ink ? "bg-white/45" : "bg-teal/45 dark:bg-teal/35")} />
        <span
          className={cn("relative grid place-items-center rounded-full transition-transform duration-200 group-hover:scale-[1.03] group-active:scale-95", ink ? "bg-[#121212] text-white" : "bg-teal text-[#0E0E10]")}
          style={{ width: size, height: size }}
        >
          <Icon d={PHONE_PATH} size={Math.round(size * 0.39)} width={2} />
          <LinkPending veil={false} className={cn("rounded-full", ink ? "bg-[#121212]" : "bg-teal")} />
        </span>
      </span>
      <span className="max-w-[10rem] truncate">{label ?? tr("Call {0}", agent.name.split(" ")[0])}</span>
    </Link>
  );
}

/** A round white side action (Message, More) with its label under it. */
export function RoundAction({
  label,
  d,
  href,
  onClick,
  strokeWidth,
}: {
  label: string;
  d: string;
  href?: string;
  onClick?: () => void;
  strokeWidth?: number;
}) {
  const inner = (
    <>
      <span className="relative grid size-[58px] place-items-center rounded-full bg-plate text-ink shadow-[0_4px_14px_rgb(18_18_18/0.08)] transition-transform duration-200 group-hover:-translate-y-0.5 dark:shadow-none dark:ring-1 dark:ring-line">
        <Icon d={d} size={23} width={strokeWidth} />
        {href && <LinkPending veil={false} className="rounded-full bg-plate" />}
      </span>
      {label}
    </>
  );
  const cls = "group mt-[15px] flex flex-col items-center gap-2 text-[14.5px] font-semibold text-ink";
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

/** "Ask Laura to…": the less common things, one tap from Home. */
export function MoreSheet({ agent, open, onClose, onPicture }: { agent: PersonalAgent; open: boolean; onClose: () => void; onPicture?: () => void }) {
  const say = (text: string) => `/chat/${agent.id}?t=new&say=${encodeURIComponent(text)}`;
  const options = [
    { label: tr("Call me later"), href: say(tr("Call me later today at ")), d: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 1 0 0-17M12 7.5V12l3 2" },
    { label: tr("Phone someone for me"), href: "/app/contacts", d: PHONE_PATH },
    { label: tr("Do something on the web"), href: `/app/tasks?agent=${agent.id}`, d: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 1 0 0-17M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5" },
    { label: tr("Remember something"), href: say(tr("Remember that ")), d: "M12 20s-7-4.3-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.7-7 10-7 10z" },
  ];
  return (
    <Sheet open={open} onClose={onClose} title={tr("Ask {0} to…", agent.name)}>
      <ul className="flex flex-col gap-1">
        {onPicture && (
          <li>
            <button
              type="button"
              onClick={() => {
                onClose();
                onPicture();
              }}
              className="flex min-h-14 w-full items-center gap-3.5 rounded-[20px] px-2 py-2 text-left text-[16.5px] font-semibold transition-colors hover:bg-ink/[0.04]"
            >
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-full text-ink", TINT[toneOf(agent)])}>
                <Icon d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 5 5zM4 16.5l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9h.01" size={20} width={2} />
              </span>{tr("Look at a picture")}</button>
          </li>
        )}
        {options.map((o) => (
          <li key={o.label}>
            <Link
              href={o.href}
              onClick={onClose}
              className="flex min-h-14 items-center gap-3.5 rounded-[20px] px-2 py-2 text-[16.5px] font-semibold transition-colors hover:bg-ink/[0.04]"
            >
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-full text-ink", TINT[toneOf(agent)])}>
                <Icon d={o.d} size={20} width={2} />
              </span>
              {o.label}
            </Link>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

const PICK_KEY = "callio-home-agent";
/** The agent picked last on Home, remembered per browser. */
const picked = {
  subscribe(cb: () => void) {
    window.addEventListener(PICK_KEY, cb);
    window.addEventListener("storage", cb);
    return () => {
      window.removeEventListener(PICK_KEY, cb);
      window.removeEventListener("storage", cb);
    };
  },
  get(): string | null {
    try {
      return localStorage.getItem(PICK_KEY);
    } catch {
      return null;
    }
  },
  set(id: string) {
    try {
      localStorage.setItem(PICK_KEY, id);
    } catch {}
    window.dispatchEvent(new Event(PICK_KEY));
  },
};

/**
 * Home's agent card: switcher chips, the agent's face, a greeting, and Call with Message and More beside it.
 * The agent picked last is remembered on this browser.
 */
export function AgentStage({
  agents,
  greeting,
  lines,
  canAdd,
}: {
  agents: PersonalAgent[];
  greeting: string;
  /** Per agent id: what they're up to ("Morning call · next tomorrow 7:30"). */
  lines: Record<string, string>;
  canAdd: boolean;
}) {
  const saved = useSyncExternalStore(picked.subscribe, picked.get, () => null);
  const id = saved && agents.some((a) => a.id === saved) ? saved : agents[0]?.id;
  const [more, setMore] = useState(false);
  const pick = (next: string) => picked.set(next);
  const i = Math.max(0, agents.findIndex((a) => a.id === id));
  const agent = agents[i];

  if (!agent)
    return (
      <section className="on-bold flex flex-col items-center gap-4 rounded-[36px] fill-teal px-6 py-14 text-center">
        <h1 className="font-display text-[clamp(2rem,5vw,2.75rem)] leading-tight font-medium tracking-[-0.035em]">
          {greeting}
        </h1>
        <p className="text-[16px] text-ink-mid">{tr("Make an agent to call, message and plan with.")}</p>
        <Link href="/app/agents/new" className="mt-2 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-semibold text-page">{tr("New agent")}</Link>
      </section>
    );

  return (
    <>
    <section
      aria-label={agent.name}
      className={cn(
        "on-bold fill-glow flex min-w-0 flex-col items-center gap-2.5 rounded-[36px] px-5 pb-9 pt-5 sm:px-6",
        BOLD[toneOf(agent, i)],
      )}
    >
      {(agents.length > 1 || canAdd) && (
        <div className="-mx-1 flex max-w-full gap-2 self-stretch overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {agents.map((a, n) => (
            <button
              key={a.id}
              type="button"
              onClick={() => pick(a.id)}
              aria-pressed={n === i}
              className={cn(
                "flex h-11 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-[14.5px] transition-colors",
                n === i ? "bg-plate font-bold" : "bg-plate/45 font-semibold hover:bg-plate/70",
              )}
            >
              <span className="size-8 overflow-hidden rounded-full">
                <AgentAvatar agent={a} halo={false} className="size-full" />
              </span>
              {a.name}
            </button>
          ))}
          {canAdd && (
            <Link
              href="/app/agents/new"
              className="flex h-11 shrink-0 items-center rounded-full border-[1.5px] border-dashed border-ink/25 px-3.5 text-[14.5px] font-semibold"
            >{tr("+ New agent")}</Link>
          )}
        </div>
      )}

      <Link href={`/app/agents/${agent.id}`} aria-label={tr("About {0}", agent.name)} className="mt-4 size-[128px] lg:mt-5 lg:size-[140px]">
        <AgentAvatar key={agent.id} agent={agent} className="size-full" />
      </Link>
      <h1 className="mt-2 text-center font-display text-[34px] leading-tight font-medium tracking-[-0.035em] lg:text-[44px]">
        <span className="lg:hidden">{agent.name}</span>
        <span className="hidden lg:inline">{greeting}</span>
      </h1>
      <p className="text-center text-[15px] text-ink-mid lg:text-[16.5px]">
        <span className="hidden lg:inline">{agent.name} · </span>
        {lines[agent.id] ?? tr(agent.role)}
      </p>

      <div className="mt-6 flex items-start gap-[30px] lg:gap-9">
        <RoundAction label={tr("Message")} d={MESSAGE_PATH} href={`/chat/${agent.id}`} />
        <CallButton agent={agent} ink />
        <RoundAction label={tr("More")} d="M12 5v14M5 12h14" strokeWidth={2} onClick={() => setMore(true)} />
      </div>
    </section>
    <MoreSheet agent={agent} open={more} onClose={() => setMore(false)} />
    </>
  );
}

/** A task waiting on them: answer a yes/no right here; questions open the task. */
export function NeedsYou({ task, agent }: { task: Task; agent?: PersonalAgent }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const yesNo = task.confirmation?.kind !== "question";
  const answer = async (approve: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await api<Task>(`/tasks/${task.id}/confirm`, { method: "POST", body: { approve } });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't send that. Try again."));
      setBusy(false);
    }
  };
  return (
    <section className="on-bold flex flex-col gap-3 rounded-[28px] bg-bold-coral px-5 py-[18px]">
      <span className="calm-label text-on-coral">{tr("Needs you")}</span>
      <div className="flex items-center gap-3">
        {agent && (
          <span className="size-11 shrink-0 overflow-hidden rounded-full">
            <AgentAvatar agent={agent} halo={false} className="size-full" />
          </span>
        )}
        <p className="min-w-0 flex-1 text-[16px] leading-snug">
          {agent && <b>{agent.name}: </b>}
          {task.confirmation?.question ?? task.goal}
        </p>
      </div>
      <div className="flex gap-2">
        {yesNo ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void answer(true)}
              className="h-11 rounded-full bg-ink px-[18px] text-[14.5px] font-bold text-page disabled:opacity-50"
            >{tr("Yes, go ahead")}</button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void answer(false)}
              className="h-11 rounded-full bg-plate/70 px-[18px] text-[14.5px] font-semibold disabled:opacity-50"
            >{tr("Not now")}</button>
          </>
        ) : (
          <Link
            href={`/app/tasks/${task.id}`}
            className="inline-flex h-11 items-center rounded-full bg-ink px-[18px] text-[14.5px] font-bold text-page"
          >{tr("Answer")}</Link>
        )}
      </div>
      {error && <p className="text-[13.5px] text-on-coral">{error}</p>}
    </section>
  );
}
