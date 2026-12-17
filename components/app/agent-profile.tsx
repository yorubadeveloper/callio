"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChatCircleDots, LockSimple, Phone, Plus, Trash } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import { AgentLately } from "@/components/agent/agent-lately";
import { agentProfile } from "@/lib/agents/catalog";
import { personalize, PERSONALITIES } from "@/lib/agents/personalize";
import { planAllows, SKILLS, type Skill } from "@/lib/agents/skills";
import { api, ApiError } from "@/lib/api";
import { when } from "@/lib/format";
import { plan as planById, type PlanId } from "@/lib/pricing";
import type { Memory, Schedule, UserAgent } from "@/lib/types";
import { AgentEditor, type AgentDraft } from "./agent-editor";
import { btn, inputClass, Sheet } from "./ui";
import { HearVoice } from "./voice-preview";
import { UpgradeSheet } from "./upgrade";
import { Spinner } from "@/components/brand/logo-loader";

const ROW =
  "flex min-h-[52px] w-full items-center gap-3 border-b border-line px-4 text-left text-[16px] transition-colors last:border-b-0 hover:bg-ink/[0.03]";

/** One agent: Call and Message up top, then what's coming up, its settings as rows, what it knows and can do. */
export function AgentProfileView({
  agent: initial,
  memories: initialMemories,
  schedules,
  plan,
  timezone,
  locale,
  tint = "bg-tint-teal",
}: {
  agent: UserAgent;
  memories: Memory[];
  schedules: Schedule[];
  plan: PlanId;
  timezone: string;
  locale: string;
  /** The agent's card colour, the same as on Home and Agents. */
  tint?: string;
}) {
  const router = useRouter();
  const [agent, setAgent] = useState(initial);
  const [memories, setMemories] = useState(initialMemories);
  const [sheet, setSheet] = useState<"edit" | "memory" | "skills" | "delete" | null>(null);
  const a = personalize(agent);
  const base = agentProfile(agent.template)!;
  const personality = agent.personality ? PERSONALITIES[agent.personality].label : "As made";
  const skills = SKILLS.filter((s) => s.status !== "soon").length;
  const close = () => setSheet(null);

  return (
    <div className="mx-auto max-w-[640px]">
      <Link
        href="/app/agents"
        aria-label="Back to Agents"
        className="grid size-12 place-items-center rounded-full bg-plate shadow-[0_2px_10px_rgb(18_18_18/0.06)]"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m15 5-7 7 7 7" />
        </svg>
      </Link>

      <section className={cn("mt-3 flex flex-col items-center gap-2 rounded-[30px] px-4 pb-[18px] pt-[22px] text-center", tint)}>
        <span className="size-24 overflow-hidden rounded-full">
          <AgentAvatar agent={a} halo={false} className="size-full" />
        </span>
        <h1 className="mt-1.5 font-display text-[32px] leading-tight font-medium tracking-[-0.035em]">{a.name}</h1>
        <p className="text-[15px] text-ink-mid">
          {a.role} · {personality.toLowerCase()} · {a.persona.voice} voice
        </p>
        {agent.name !== base.name && <p className="text-[13px] text-ink-mid">Started as {base.name}</p>}
        <div className="mt-1.5 flex flex-wrap justify-center gap-2">
          <Link
            href={`/call/${agent.id}`}
            className="flex h-11 items-center gap-2 rounded-full bg-teal px-5 text-[15px] font-bold text-[#0E0E10]"
          >
            <Phone weight="fill" /> Call
          </Link>
          <Link href={`/chat/${agent.id}`} className="flex h-11 items-center gap-2 rounded-full bg-plate/80 px-[18px] text-[15px] font-semibold">
            <ChatCircleDots weight="fill" /> Message
          </Link>
          <HearVoice voice={a.persona.voice} name={a.name} label="Voice" className="h-11 bg-plate/80 px-4 text-[15px]" />
        </div>
      </section>

      {schedules.length > 0 && (
        <section className="mt-3 flex flex-col gap-2 rounded-[24px] bg-tint-amber px-5 py-4">
          <span className="calm-label text-on-amber">Coming up</span>
          {schedules.slice(0, 3).map((s) => (
            <div key={s.id} className="flex justify-between gap-4 text-[15px]">
              <b className="min-w-0 truncate font-semibold">{s.briefing ? "Morning call" : s.text}</b>
              <span className="shrink-0">{when(s.when, timezone, locale)}</span>
            </div>
          ))}
        </section>
      )}

      <div className="calm-card mt-3 overflow-hidden rounded-[24px]">
        {[
          ["Name", a.name],
          ["Personality", personality],
          ["Voice", a.persona.voice],
          ["Look", "Change"],
          ["Instructions", agent.instructions || "None"],
        ].map(([label, value]) => (
          <button key={label} type="button" onClick={() => setSheet("edit")} className={ROW}>
            {label}
            <span className="ml-auto max-w-[55%] truncate text-[14.5px] text-ink-soft">{value}</span>
          </button>
        ))}
      </div>

      <div className="calm-card mt-3 overflow-hidden rounded-[24px]">
        <button type="button" onClick={() => setSheet("memory")} className={ROW}>
          What {a.name} knows
          <span className="ml-auto text-[14.5px] text-ink-soft">
            {memories.length} {memories.length === 1 ? "thing" : "things"}
          </span>
        </button>
        <button type="button" onClick={() => setSheet("skills")} className={ROW}>
          What you can ask
          <span className="ml-auto text-[14.5px] text-ink-soft">{skills} things</span>
        </button>
      </div>

      <div className="mt-4 flex justify-center">
        <button
          type="button"
          onClick={() => setSheet("delete")}
          className="h-11 px-4 text-[15px] font-semibold text-[#B0412C] dark:text-coral"
        >
          Delete {a.name}
        </button>
      </div>

      <Sheet open={sheet === "edit"} onClose={close} title={`Change ${a.name}`} wide>
        <Customize
          agent={agent}
          onSaved={(next) => {
            setAgent(next);
            close();
            router.refresh();
          }}
        />
      </Sheet>
      <Sheet open={sheet === "memory"} onClose={close} title={`What ${a.name} knows`} wide>
        <div className="mb-6">
          <AgentLately agentId={agent.id} name={a.name} />
        </div>
        <AgentMemory agentId={agent.id} agentName={a.name} memories={memories} onChange={setMemories} />
      </Sheet>
      <Sheet open={sheet === "skills"} onClose={close} title="What you can ask" wide>
        <Skills plan={plan} focus={a.persona.focus} />
      </Sheet>
      <Sheet open={sheet === "delete"} onClose={close} title={`Delete ${a.name}?`}>
        <DeleteAgent agent={agent} name={a.name} onCancel={close} />
      </Sheet>
    </div>
  );
}

function Skills({ plan, focus }: { plan: PlanId; focus: string[] }) {
  const [locked, setLocked] = useState<Skill | null>(null);
  const ordered = [...SKILLS].sort((x, y) => Number(focus.includes(y.id)) - Number(focus.includes(x.id)));
  const ready = ordered.filter((s) => s.status !== "soon");
  const soon = ordered.filter((s) => s.status === "soon");

  return (
    <div>
      <div>
        <ul className="divide-y divide-line overflow-hidden rounded-[24px] calm-card">
          {ready.map((s) => {
            const allowed = planAllows(plan, s.minPlan);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={allowed}
                  onClick={() => setLocked(s)}
                  className={cn(
                    "flex w-full flex-col gap-0.5 px-5 py-4 text-left",
                    !allowed && "transition-colors hover:bg-amber/10",
                    "disabled:cursor-default",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold">{s.title}</span>
                    {!allowed && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber/25 px-2 py-0.5 text-[11px] font-semibold">
                        <LockSimple weight="bold" /> {planById(s.minPlan).name}
                      </span>
                    )}
                  </span>
                  <span className="text-[14px] text-ink-soft">{s.summary}</span>
                  {s.examples[0] && (
                    <span className={cn("mt-1 text-[13px] italic", allowed ? "text-ink/70" : "text-ink-soft")}>
                      “{s.examples[0]}”
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {soon.length > 0 && (
          <p className="mt-3 px-1 text-[13px] text-ink-soft">
            Coming soon: {soon.map((s) => s.title.toLowerCase()).join(", ")}.
          </p>
        )}
      </div>
      {locked && (
        <UpgradeSheet
          open
          onClose={() => setLocked(null)}
          plan={locked.minPlan}
          title={locked.title}
          reason={`${locked.summary} It's included in ${planById(locked.minPlan).name}.`}
        />
      )}
    </div>
  );
}

function AgentMemory({
  agentId,
  agentName,
  memories,
  onChange,
}: {
  agentId: string;
  agentName: string;
  memories: Memory[];
  onChange: (m: Memory[]) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const own = memories.filter((m) => m.agent_id === agentId);
  const shared = memories.filter((m) => m.agent_id === null);

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      const m = await api<Memory>("/memory", { method: "POST", body: { text: text.trim(), agent_id: agentId } });
      onChange([m, ...memories]);
      setText("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save that.");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    onChange(memories.filter((m) => m.id !== id));
    await api(`/memory/${id}`, { method: "DELETE" }).catch(() => undefined);
  };

  return (
    <div className="space-y-6">
      <Link
        href={`/app/agents/${agentId}/memories`}
        className="flex items-center justify-between gap-3 rounded-[24px] bg-gradient-to-r from-coral/20 via-amber/20 to-teal/20 px-5 py-4 ring-1 ring-line transition-transform duration-200 hover:-translate-y-0.5"
      >
        <span>
          <span className="block text-[15px] font-semibold">What {agentName} knows about you</span>
          <span className="block text-[13px] text-ink-soft">Everything it remembers and your moments together, on one timeline.</span>
        </span>
        <span aria-hidden className="text-[20px]">→</span>
      </Link>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) void add();
        }}
        className="rounded-[24px] calm-card p-4 sm:p-5"
      >
        <label htmlFor="teach" className="text-[15px] font-semibold">
          Teach {agentName} something
        </label>
        <p className="mt-0.5 text-[13px] text-ink-soft">
          Only {agentName} will know it. They also save things as you talk.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            id="teach"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            placeholder="I take my coffee black"
            className={inputClass}
          />
          <button
            type="submit"
            disabled={!text.trim() || busy}
            aria-label="Add"
            className={cn(btn.primary, "w-12 shrink-0 px-0")}
          >
            {busy ? <Spinner /> : <Plus weight="bold" />}
          </button>
        </div>
        {error && <p className="mt-2 text-[14px] text-[#B0412C] dark:text-coral">{error}</p>}
      </form>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <MemoryList
          title={`Only ${agentName} knows`}
          items={own}
          onRemove={remove}
          empty={`${agentName} hasn't noted anything yet. It saves things as you talk.`}
        />
        <MemoryList
          title="Every agent knows"
          items={shared}
          onRemove={remove}
          empty="Things you share with all your agents show up here."
          footer={
            <Link
              href="/app/memory?import=1"
              className="mt-3 inline-block text-[14px] font-semibold underline-offset-4 hover:underline"
            >
              Import from ChatGPT, Claude or Gemini
            </Link>
          }
        />
      </div>
    </div>
  );
}

export function MemoryList({
  title,
  items,
  onRemove,
  empty,
  footer,
}: {
  title: string;
  items: Memory[];
  onRemove: (id: string) => void;
  empty: string;
  footer?: React.ReactNode;
}) {
  return (
    <section>
      <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wider text-ink-soft">
        {title}
        {items.length > 0 && (
          <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] tracking-normal tabular-nums">
            {items.length}
          </span>
        )}
      </p>
      {items.length ? (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[24px] calm-card">
          {items.map((m) => (
            <li key={m.id} className="group flex min-h-12 items-center gap-3 py-1.5 pl-4 pr-2">
              <p className="flex-1 py-1 text-[15px] leading-snug">{m.text}</p>
              <button
                type="button"
                onClick={() => onRemove(m.id)}
                aria-label={`Forget: ${m.text}`}
                className="grid size-9 shrink-0 place-items-center rounded-full text-ink-soft transition-colors hover:bg-coral/15 hover:text-[#B0412C] sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
              >
                <Trash />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-[24px] calm-card p-5 text-[14px] text-ink-soft">{empty}</p>
      )}
      {footer}
    </section>
  );
}

function Customize({ agent, onSaved }: { agent: UserAgent; onSaved: (a: UserAgent) => void }) {
  const base = agentProfile(agent.template)!;
  const [draft, setDraft] = useState<AgentDraft>({
    template: agent.template,
    name: agent.name,
    voice: agent.voice ?? base.persona.voice,
    look: agent.look ?? { ...base.face, glasses: Boolean(base.face.glasses) },
    personality: agent.personality,
    instructions: agent.instructions ?? "",
  });
  const [busy, setBusy] = useState<"save" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const save = async () => {
    setBusy("save");
    setMessage(null);
    try {
      const next = await api<UserAgent>(`/agents/${agent.id}`, {
        method: "PATCH",
        body: {
          name: draft.name.trim() || base.name,
          voice: draft.voice,
          look: draft.look,
          personality: draft.personality,
          instructions: draft.instructions.trim() || null,
        },
      });
      onSaved(next);
      setMessage("Saved. They'll be like this on your next call.");
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : "Couldn't save. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="max-w-2xl">
      <AgentEditor draft={draft} onChange={setDraft} />
      {message && (
        <p className="mt-6 text-[15px] text-ink-soft" role="status">
          {message}
        </p>
      )}
      <div className="sticky bottom-0 -mx-1 mt-8 bg-plate px-1 pb-1 pt-3">
        <button type="button" onClick={save} disabled={busy !== null} className={cn(btn.primary, "w-full")}>
          {busy === "save" && <Spinner />} Save
        </button>
      </div>
    </div>
  );
}

function DeleteAgent({ agent, name, onCancel }: { agent: UserAgent; name: string; onCancel: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    try {
      await api(`/agents/${agent.id}`, { method: "DELETE" });
      router.push("/app/agents");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't delete. Try again.");
      setBusy(false);
    }
  };
  return (
    <div>
      <p className="text-[15px] text-ink-soft">
        This deletes {name} and everything only they remember. Your call history stays.
      </p>
      {error && <p className="mt-3 text-[14px]">{error}</p>}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button type="button" onClick={onCancel} className={btn.soft}>
          Keep {name}
        </button>
        <button type="button" onClick={remove} disabled={busy} className={btn.danger}>
          {busy && <Spinner />} Delete
        </button>
      </div>
    </div>
  );
}
