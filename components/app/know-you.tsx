"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Cake, ChatCircle, Check, CheckCircle, Flame, Heart, PencilSimple, Phone, Plus, Trash, Trophy, X } from "@phosphor-icons/react";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import { Spinner } from "@/components/brand/logo-loader";
import type { PersonalAgent } from "@/lib/agents/personalize";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AgentCharacter, Memory } from "@/lib/types";
import { btn, inputClass } from "./ui";
import { dateLocale, tr } from "@/lib/i18n";

type Entry =
  | { kind: "fact"; at: string; memory: Memory }
  | { kind: "moment"; at: string; key: string; title: string };

const SOURCE: Record<Memory["source"], { label: string; dot: string }> = {
  call: { get label() { return tr("From our talks"); }, dot: "bg-teal" },
  manual: { get label() { return tr("You told me"); }, dot: "bg-amber" },
  import: { get label() { return tr("Imported"); }, dot: "bg-peri" },
};
const CANDY = ["bg-coral/20", "bg-amber/25", "bg-teal/20", "bg-peri/20"];
const EASE = [0.2, 0.8, 0.2, 1] as const;

/** "What I know about you": every memory an agent holds about them, and your moments together, on one timeline. */
export function KnowYou({
  agent,
  memories: initial,
  character,
  timezone,
  locale,
}: {
  agent: PersonalAgent;
  memories: Memory[];
  character: AgentCharacter | null;
  timezone: string;
  locale: string;
}) {
  const reduced = useReducedMotion();
  const [memories, setMemories] = useState(initial);
  const [jokes, setJokes] = useState(character?.jokes ?? []);
  const [text, setText] = useState("");
  const [onlyThem, setOnlyThem] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [happy, setHappy] = useState(false);

  const cheer = () => {
    setHappy(true);
    setTimeout(() => setHappy(false), 1600);
  };

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      const m = await api<Memory>("/memory", {
        method: "POST",
        body: { text: text.trim(), agent_id: onlyThem ? agent.id : null },
      });
      setMemories((all) => [m, ...all]);
      setText("");
      cheer();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't save that."));
    } finally {
      setBusy(false);
    }
  };
  const save = async (id: string, next: string) => {
    const m = await api<Memory>(`/memory/${id}`, { method: "PATCH", body: { text: next } });
    setMemories((all) => all.map((x) => (x.id === id ? m : x)));
    cheer();
  };
  const remove = async (id: string) => {
    setMemories((all) => all.filter((m) => m.id !== id));
    await api(`/memory/${id}`, { method: "DELETE" }).catch(() => undefined);
  };
  const dropJoke = async (id: string) => {
    setJokes((all) => all.filter((j) => j.id !== id));
    await api(`/agents/${agent.id}/character/jokes/${id}`, { method: "DELETE" }).catch(() => undefined);
  };

  const groups = useMemo(() => {
    const entries: Entry[] = [
      ...memories.map((m) => ({ kind: "fact" as const, at: m.created_at, memory: m })),
      ...(character?.milestones ?? []).map((m) => ({ kind: "moment" as const, at: m.at, key: m.key, title: m.title })),
    ].sort((a, b) => b.at.localeCompare(a.at));
    const out: { label: string; entries: Entry[] }[] = [];
    for (const e of entries) {
      const label = bucket(e.at, timezone, locale);
      const last = out[out.length - 1];
      if (last?.label === label) last.entries.push(e);
      else out.push({ label, entries: [e] });
    }
    return out;
  }, [memories, character, timezone, locale]);

  const life = character?.inner_life;

  return (
    <div className="pb-16">
      <Link
        href={`/app/agents/${agent.id}`}
        className="inline-flex h-10 items-center gap-2 rounded-full pr-3 text-[15px] text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft /> {agent.name}
      </Link>

      {/* header */}
      <header className="relative mt-3 overflow-hidden rounded-[32px] calm-card p-6 sm:p-8">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <span className="absolute -right-16 -top-20 size-64 rounded-full opacity-40 blur-[70px]" style={{ background: agent.face.skin }} />
          <span className="absolute -bottom-24 left-1/3 size-56 rounded-full opacity-30 blur-[70px]" style={{ background: agent.face.tile }} />
        </div>
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
          <AgentAvatar
            agent={agent}
            state={happy ? "happy" : "idle"}
            className="size-24 shrink-0 sm:size-28"
            faceClassName="shadow-[0_18px_40px_-22px_rgb(0_0_0/0.55)] ring-4 ring-plate"
          />
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(2rem,6vw,2.9rem)] leading-[1.02] font-medium tracking-[-0.04em]">{tr("What {0} knows about you", agent.name)}</h1>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink-soft">{tr("Everything {0} remembers about you, and the moments you've shared. Fix anything that's wrong, delete what you'd rather it forgot, or tell it something new.", agent.name)}</p>
          </div>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {/* add a fact */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) void add();
            }}
            className="rounded-[24px] calm-card p-4 sm:p-5"
          >
            <label htmlFor="tell" className="text-[15px] font-semibold">{tr("Tell {0} something", agent.name)}</label>
            <div className="mt-3 flex gap-2">
              <input
                id="tell"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={500}
                placeholder={tr("My sister Ada lives in Lagos")}
                className={inputClass}
              />
              <button type="submit" disabled={!text.trim() || busy} aria-label={tr("Add")} className={cn(btn.primary, "w-12 shrink-0 px-0")}>
                {busy ? <Spinner /> : <Plus weight="bold" />}
              </button>
            </div>
            <div role="radiogroup" aria-label={tr("Who knows it")} className="mt-3 flex flex-wrap gap-2 text-[13px]">
              {[
                { value: true, label: tr("Only {0}", agent.name) },
                { value: false, label: tr("All my agents") },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  role="radio"
                  aria-checked={onlyThem === o.value}
                  onClick={() => setOnlyThem(o.value)}
                  className={cn(
                    "h-8 rounded-full px-3 font-semibold transition-colors",
                    onlyThem === o.value ? "bg-ink text-page" : "bg-ink/[0.06] text-ink-soft hover:bg-ink/10",
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
            {error && <p className="mt-2 text-[14px] text-[#B0412C] dark:text-coral">{error}</p>}
          </form>

          {/* timeline */}
          {groups.length === 0 ? (
            <p className="mt-8 rounded-[24px] calm-card p-6 text-[15px] text-ink-soft">{tr("Nothing yet. {0} saves things as you talk, and you can add anything above.", agent.name)}</p>
          ) : (
            <div className="mt-8 space-y-9">
              {groups.map((g) => (
                <section key={g.label}>
                  <h2 className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">{g.label}</h2>
                  <ol className="relative mt-3 space-y-2 before:absolute before:bottom-3 before:left-[15px] before:top-3 before:w-px before:bg-line">
                    <AnimatePresence initial={false}>
                      {g.entries.map((e) => (
                        <motion.li
                          key={e.kind === "fact" ? e.memory.id : e.key}
                          layout={!reduced}
                          initial={reduced ? false : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduced ? { opacity: 0 } : { opacity: 0, x: -12, transition: { duration: 0.18 } }}
                          transition={{ duration: 0.32, ease: EASE }}
                          className="relative pl-10"
                        >
                          {e.kind === "moment" ? (
                            <Moment momentKey={e.key} title={e.title} at={e.at} timezone={timezone} locale={locale} />
                          ) : (
                            <Fact
                              memory={e.memory}
                              agentName={agent.name}
                              onlyThem={e.memory.agent_id === agent.id}
                              onSave={save}
                              onRemove={remove}
                            />
                          )}
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ol>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* the agent's side */}
        <aside className="space-y-6">
          {life && (
            <section className="rounded-[24px] calm-card p-5">
              <p className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">{tr("And a little about me")}</p>
              {life.lately && <p className="mt-3 text-[16px] leading-snug">{tr("“{0}”", life.lately)}</p>}
              {life.interests.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2">
                  {life.interests.map((t, i) => (
                    <li key={t} className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink", CANDY[i % CANDY.length])}>
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
          {jokes.length > 0 && (
            <section className="rounded-[24px] calm-card p-5">
              <p className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">{tr("Our running jokes")}</p>
              <ul className="mt-3 space-y-1">
                {jokes.map((j) => (
                  <li key={j.id} className="group flex items-start gap-2">
                    <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-coral" />
                    <p className="flex-1 py-0.5 text-[15px] leading-snug">{j.text}</p>
                    <button
                      type="button"
                      onClick={() => void dropJoke(j.id)}
                      aria-label={tr("Forget the joke: {0}", j.text)}
                      className="grid size-8 shrink-0 place-items-center rounded-full text-ink-soft transition-colors hover:bg-coral/15 hover:text-[#B0412C] sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                    >
                      <Trash />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

/** One icon per kind of moment (milestone keys from the backend's character.py). */
function momentGlyph(key: string) {
  if (key === "first_call") return <Phone weight="fill" />;
  if (key === "first_chat") return <ChatCircle weight="fill" />;
  if (key === "first_task") return <CheckCircle weight="fill" />;
  if (key === "streak_7") return <Flame weight="fill" />;
  if (key.startsWith("call_")) return <Trophy weight="fill" />;
  if (key.startsWith("year_")) return <Cake weight="fill" />;
  return <Heart weight="fill" />;
}

function Moment({ momentKey, title, at, timezone, locale }: { momentKey: string; title: string; at: string; timezone: string; locale: string }) {
  return (
    <div className="flex min-h-12 items-center gap-3 rounded-[20px] bg-gradient-to-r from-coral/15 via-amber/15 to-transparent px-4 py-3">
      <span aria-hidden className="absolute left-[4px] top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full bg-coral text-[13px] text-white shadow-[0_6px_14px_-6px_#F17660]">
        {momentGlyph(momentKey)}
      </span>
      <p className="flex-1 text-[15px] font-semibold leading-snug">{title}</p>
      <time dateTime={at} className="shrink-0 font-mono text-[12px] text-ink-soft">
        {new Intl.DateTimeFormat(dateLocale(locale), { day: "numeric", month: "short", year: "numeric", timeZone: timezone }).format(new Date(at))}
      </time>
    </div>
  );
}

function Fact({
  memory,
  agentName,
  onlyThem,
  onSave,
  onRemove,
}: {
  memory: Memory;
  agentName: string;
  onlyThem: boolean;
  onSave: (id: string, text: string) => Promise<void>;
  onRemove: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(memory.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const source = SOURCE[memory.source] ?? SOURCE.manual;

  const commit = async () => {
    const next = draft.trim();
    if (!next || next === memory.text) return setEditing(false);
    setBusy(true);
    setError(null);
    try {
      await onSave(memory.id, next);
      setEditing(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't save that."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="group rounded-[20px] calm-card px-4 py-3">
      <span aria-hidden className={cn("absolute left-[11px] top-5 size-[9px] rounded-full ring-4 ring-page", source.dot)} />
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void commit();
          }}
          className="flex gap-2"
        >
          <input
            autoFocus
            aria-label={tr("Edit memory")}
            value={draft}
            maxLength={500}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setDraft(memory.text);
                setEditing(false);
              }
            }}
            className={cn(inputClass, "h-10")}
          />
          <button type="submit" disabled={busy || !draft.trim()} aria-label={tr("Save")} className={cn(btn.primary, "h-10 w-10 shrink-0 px-0")}>
            {busy ? <Spinner /> : <Check weight="bold" />}
          </button>
          <button
            type="button"
            aria-label={tr("Cancel")}
            onClick={() => {
              setDraft(memory.text);
              setEditing(false);
            }}
            className={cn(btn.soft, "h-10 w-10 shrink-0 px-0")}
          >
            <X weight="bold" />
          </button>
        </form>
      ) : (
        <div className="flex items-start gap-2">
          <p className="flex-1 py-1 text-[15px] leading-snug">{memory.text}</p>
          <div className="flex shrink-0 gap-0.5 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label={tr("Edit: {0}", memory.text)}
              className="grid size-8 place-items-center rounded-full text-ink-soft transition-colors hover:bg-ink/[0.06] hover:text-ink"
            >
              <PencilSimple />
            </button>
            <button
              type="button"
              onClick={() => onRemove(memory.id)}
              aria-label={tr("Forget: {0}", memory.text)}
              className="grid size-8 place-items-center rounded-full text-ink-soft transition-colors hover:bg-coral/15 hover:text-[#B0412C]"
            >
              <Trash />
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-1 text-[13px] text-[#B0412C] dark:text-coral">{error}</p>}
      <p className="mt-1 text-[12px] text-ink-soft">
        {source.label} · {onlyThem ? tr("Only {0}", agentName) : tr("All your agents")}
      </p>
    </div>
  );
}

/** "This week", "This month", then "October 2026", in their timezone. */
function bucket(iso: string, timezone: string, locale: string, now = new Date()) {
  const age = now.getTime() - new Date(iso).getTime();
  if (age < 7 * 86_400_000) return tr("This week");
  const month = (d: Date) => new Intl.DateTimeFormat(dateLocale(locale), { month: "long", year: "numeric", timeZone: timezone }).format(d);
  const label = month(new Date(iso));
  return label === month(now) ? tr("Earlier this month") : label;
}
