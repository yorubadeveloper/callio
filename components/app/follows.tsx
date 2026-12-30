"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CaretRight, MagnifyingGlass, Minus, MoonStars, Plus, SoccerBall, Trash } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import {
  DEFAULT_MOMENTS,
  matchLine,
  momentsFor,
  type Follow,
  type FollowList,
  type FollowMoment,
  type NotificationSettings,
  type TeamResult,
} from "@/lib/follows";
import { btn, Chip, inputClass, Sheet } from "./ui";
import { Spinner } from "@/components/brand/logo-loader";
import { tr } from "@/lib/i18n";

/** How many notifications a day (agents' notes + match updates together) and when to keep quiet. */
export function NotificationLimits() {
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [error, setError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api<NotificationSettings>("/me/notifications")
      .then(setSettings)
      .catch(() => setError(true));
  }, []);

  const save = (patch: Partial<NotificationSettings>, wait = 0) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    setError(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      api<NotificationSettings>("/me/notifications", { method: "PATCH", body: patch })
        .then(setSettings)
        .catch(() => setError(true));
    }, wait);
  };

  if (!settings)
    return (
      <div className="rounded-[24px] calm-card p-5">
        <p className="text-[15px] font-semibold">{tr("Notifications a day")}</p>
        <p className="mt-1 text-[13px] text-ink-soft">{error ? tr("Couldn't load this. Refresh to try again.") : tr("Loading…")}</p>
      </div>
    );

  const { daily_limit: limit, max_daily_limit: max } = settings;
  const step = (by: number) => save({ daily_limit: Math.min(max, Math.max(0, limit + by)) }, 500);

  return (
    <div className="rounded-[24px] calm-card p-5">
      <p className="text-[15px] font-semibold">{tr("Notifications a day")}</p>
      <p className="mt-1 text-[13px] text-ink-soft">{tr("Your agents' notes and match updates together. Teams you follow come first. Calls and anything you booked always come through.")}</p>
      <div className="mt-4 flex items-center gap-4">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={limit <= 0}
          aria-label={tr("Fewer")}
          className={cn(btn.icon, "bg-ink/[0.06] disabled:opacity-40")}
        >
          <Minus weight="bold" />
        </button>
        <div className="min-w-0 flex-1 text-center" aria-live="polite">
          <span className="font-display text-[44px] leading-none font-medium tracking-[-0.04em] tabular-nums">
            {limit}
          </span>
          <span className="mt-1 block text-[13px] text-ink-soft">
            {limit === 0 ? tr("None, only calls") : tr("{0} sent today", settings.sent_today)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => step(1)}
          disabled={limit >= max}
          aria-label={tr("More")}
          className={cn(btn.icon, "bg-ink/[0.06] disabled:opacity-40")}
        >
          <Plus weight="bold" />
        </button>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        value={limit}
        onChange={(e) => save({ daily_limit: Number(e.target.value) }, 500)}
        aria-label={tr("Notifications a day")}
        className="mt-4 w-full accent-[#F17660]"
      />
      {max < 20 && (
        <p className="mt-1 text-[13px] text-ink-soft">{tr("Up to {0} a day on the free plan.", max)}{" "}<Link href="/app/billing" className="font-medium text-ink underline underline-offset-4">{tr("Upgrade for more")}</Link>
        </p>
      )}

      <div className="mt-5 flex items-center gap-3 rounded-2xl bg-peri/20 p-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-peri/40 text-[20px]">
          <MoonStars weight="fill" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold">{tr("Quiet hours")}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px]">
            <input
              type="time"
              aria-label={tr("Quiet from")}
              value={settings.quiet_start}
              onChange={(e) => e.target.value && save({ quiet_start: e.target.value }, 600)}
              className="rounded-xl bg-page px-2.5 py-1.5 font-mono text-[14px] ring-1 ring-line outline-none focus:ring-2 focus:ring-ink"
            />
            <span className="text-ink-soft">{tr("to")}</span>
            <input
              type="time"
              aria-label={tr("Quiet until")}
              value={settings.quiet_end}
              onChange={(e) => e.target.value && save({ quiet_end: e.target.value }, 600)}
              className="rounded-xl bg-page px-2.5 py-1.5 font-mono text-[14px] ring-1 ring-line outline-none focus:ring-2 focus:ring-ink"
            />
          </div>
        </div>
      </div>
      {error && <p className="mt-2 text-[13px] text-coral">{tr("Couldn't save that. Try again.")}</p>}
    </div>
  );
}

function Crest({ follow }: { follow: { name: string; crest: string | null } }) {
  return follow.crest ? (
    // eslint-disable-next-line @next/next/no-img-element -- team crests from the sports data provider
    <img src={follow.crest} alt="" className="size-10 shrink-0 rounded-2xl bg-white object-contain p-1.5" />
  ) : (
    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-amber/40 text-[20px]">
      <SoccerBall weight="fill" />
    </span>
  );
}

function MomentChips({
  value,
  onChange,
  goals,
}: {
  value: FollowMoment[];
  onChange: (next: FollowMoment[]) => void;
  goals: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {momentsFor(goals).map((m) => (
        <Chip
          key={m.value}
          selected={value.includes(m.value)}
          onClick={() =>
            onChange(value.includes(m.value) ? value.filter((v) => v !== m.value) : [...value, m.value])
          }
        >
          {m.label}
        </Chip>
      ))}
    </div>
  );
}

/** Teams they get match updates for: search, pick the moments, remove. */
export function Follows() {
  const [data, setData] = useState<FollowList | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Follow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    api<FollowList>("/follows")
      .then(setData)
      .catch(() => setError(tr("Couldn't load the teams you follow.")));
  useEffect(() => {
    void load();
  }, []);

  const active = data?.items.filter((f) => f.active) ?? [];
  const full = data ? active.length >= data.max : false;

  return (
    <div className="rounded-[24px] calm-card p-5">
      <p className="text-[15px] font-semibold">{tr("Teams you follow")}</p>
      <p className="mt-1 text-[13px] text-ink-soft">
        {data?.goals_available
          ? tr("Your agent tells you before the match, at kick-off, at half-time and at full-time.")
          : tr("Your agent tells you before the match and at kick-off. We check the score at half-time and full-time.")}
      </p>
      {data && active.length > 0 && (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl bg-page ring-1 ring-line">
          {active.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => setEditing(f)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-ink/[0.03]"
              >
                <Crest follow={f} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{f.name}</span>
                  <span className="block truncate text-[13px] text-ink-soft">
                    {matchLine(f) ?? (f.live ? f.country ?? tr("No match coming up") : tr("Your agent keeps an eye on it"))}
                  </span>
                </span>
                <CaretRight className="text-ink-soft" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-2 text-[13px] text-coral">{error}</p>}
      {data &&
        (full ? (
          <p className="mt-4 text-[13px] text-ink-soft">
            {data.max === 1 ? tr("The free plan follows one team.") : tr("Your plan follows up to {0} teams.", data.max)}{" "}
            <Link href="/app/billing" className="font-medium text-ink underline underline-offset-4">{tr("Upgrade for more")}</Link>
          </p>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className={cn(btn.soft, "mt-4 w-full")}>
            <Plus weight="bold" />{" "}{tr("Follow a team")}</button>
        ))}

      <AddFollow
        open={adding}
        live={data?.live ?? false}
        goals={data?.goals_available ?? false}
        onClose={() => setAdding(false)}
        onAdded={() => {
          setAdding(false);
          void load();
        }}
      />
      <EditFollow follow={editing} onClose={() => setEditing(null)} onChanged={() => void load()} />
    </div>
  );
}

function AddFollow({
  open,
  live,
  goals,
  onClose,
  onAdded,
}: {
  open: boolean;
  live: boolean;
  goals: boolean;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TeamResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<TeamResult | { name: string } | null>(null);
  const [moments, setMoments] = useState<FollowMoment[]>(DEFAULT_MOMENTS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setPicked(null);
      setMoments(DEFAULT_MOMENTS);
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!live || q.length < 3) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      setSearching(true);
      api<{ live: boolean; items: TeamResult[] }>(`/follows/search?q=${encodeURIComponent(q)}`)
        .then((r) => {
          setResults(r.items);
          setError(null);
        })
        .catch((err) => setError(err instanceof ApiError ? err.message : tr("Search isn't answering. Try again.")))
        .finally(() => setSearching(false));
    }, 400);
    return () => clearTimeout(t);
  }, [query, live]);

  const follow = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      await api<Follow>("/follows", {
        method: "POST",
        body:
          "provider_ref" in picked
            ? {
                name: picked.name,
                provider: picked.provider,
                provider_ref: picked.provider_ref,
                country: picked.country,
                crest: picked.crest,
                moments,
              }
            : { name: picked.name, moments },
      });
      onAdded();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't follow that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const name = query.trim();
  return (
    <Sheet open={open} onClose={onClose} title={picked ? picked.name : tr("Follow a team")}>
      {!picked ? (
        <>
          <div className="relative">
            <MagnifyingGlass className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("Arsenal, Lakers, Super Eagles…")}
              maxLength={60}
              className={cn(inputClass, "pl-11")}
            />
          </div>
          {!live && (
            <p className="mt-3 text-[13px] text-ink-soft">{tr("Match updates aren't available right now. You can still follow a team, and your agent keeps an eye on it in its own notes.")}</p>
          )}
          <ul className="mt-3 space-y-1">
            {results.map((t) => (
              <li key={t.provider_ref}>
                <button
                  type="button"
                  onClick={() => setPicked(t)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-ink/[0.04]"
                >
                  <Crest follow={t} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{t.name}</span>
                    <span className="block truncate text-[13px] text-ink-soft">
                      {t.country}
                      {t.national ? tr(" · national team") : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {searching && (
            <p className="mt-2 flex items-center gap-2 text-[13px] text-ink-soft">
              <Spinner />{" "}{tr("Searching")}</p>
          )}
          {name.length >= 2 && !searching && (!live || (name.length >= 3 && results.length === 0)) && (
            <button type="button" onClick={() => setPicked({ name })} className={cn(btn.soft, "mt-3 w-full")}>{tr("Follow “{0}”", name)}</button>
          )}
        </>
      ) : (
        <>
          <p className="mb-3 text-[14px] text-ink-soft">{tr("What should your agent tell you about?")}</p>
          <MomentChips value={moments} onChange={setMoments} goals={goals} />
          {!goals && (
            <p className="mt-3 text-[13px] text-ink-soft">{tr("We check the score at half-time and full-time.")}</p>
          )}
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setPicked(null)} className={btn.soft}>{tr("Back")}</button>
            <button type="button" onClick={follow} disabled={busy || moments.length === 0} className={btn.primary}>
              {busy && <Spinner />}{" "}{tr("Follow")}</button>
          </div>
        </>
      )}
      {error && <p className="mt-3 text-[14px] text-[#B0412C] dark:text-coral">{error}</p>}
    </Sheet>
  );
}

function EditFollow({
  follow,
  onClose,
  onChanged,
}: {
  follow: Follow | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [moments, setMoments] = useState<FollowMoment[]>([]);
  const [ring, setRing] = useState(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (follow) {
      setMoments(follow.moments);
      setRing((follow.rings ?? []).length > 0);
      setError(null);
    }
  }, [follow]);
  // Goals ring when there are goal alerts; otherwise the full-time result does.
  const ringable: FollowMoment[] = follow?.goals_available ? ["goals", "fulltime"] : ["fulltime"];

  const run = async (kind: "save" | "remove") => {
    if (!follow) return;
    setBusy(kind);
    setError(null);
    try {
      if (kind === "save") {
        const rings = ring ? ringable.filter((m) => moments.includes(m)) : [];
        await api(`/follows/${follow.id}`, { method: "PATCH", body: { moments, rings } });
      }
      else await api(`/follows/${follow.id}`, { method: "DELETE" });
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't save that. Try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet open={follow !== null} onClose={onClose} title={follow?.name ?? ""}>
      {follow && (
        <>
          {matchLine(follow) && <p className="mb-4 font-mono text-[14px] text-ink-soft">{matchLine(follow)}</p>}
          <p className="mb-3 text-[14px] text-ink-soft">{tr("What should your agent tell you about?")}</p>
          <MomentChips value={moments} onChange={setMoments} goals={follow.goals_available ?? false} />
          {!follow.goals_available && (
            <p className="mt-3 text-[13px] text-ink-soft">{tr("We check the score at half-time and full-time.")}</p>
          )}
          <label className="mt-5 flex cursor-pointer items-center gap-3">
            <span className="flex-1">
              <span className="block text-[15px] font-semibold">
                {follow.goals_available ? tr("Ring me when they score") : tr("Ring me with the result")}
              </span>
              <span className="block text-[13px] text-ink-soft">{tr("Your agent calls you with the news instead of a note.")}</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={ring}
              aria-label={tr("Ring me")}
              onClick={() => setRing(!ring)}
              className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", ring ? "bg-teal" : "bg-ink/15")}
            >
              <span
                className={cn(
                  "absolute left-0 top-0.5 size-6 rounded-full bg-white shadow transition-transform",
                  ring ? "translate-x-[22px]" : "translate-x-0.5",
                )}
              />
            </button>
          </label>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => run("remove")} disabled={busy !== null} className={btn.danger}>
              {busy === "remove" ? <Spinner /> : <Trash />}{" "}{tr("Unfollow")}</button>
            <button
              type="button"
              onClick={() => run("save")}
              disabled={busy !== null || moments.length === 0}
              className={btn.primary}
            >
              {busy === "save" && <Spinner />}{" "}{tr("Save")}</button>
          </div>
          {error && <p className="mt-3 text-[14px] text-[#B0412C] dark:text-coral">{error}</p>}
        </>
      )}
    </Sheet>
  );
}
