"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CaretRight, Eye, Globe, Pause, Play, Plus, Trash } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import type { Watch, WatchList, WatchOffer } from "@/lib/types";
import { btn, Chip, Field, inputClass, Segmented, Sheet } from "./ui";
import { rich } from "@/lib/rich";
import { dateLocale, tr, trn } from "@/lib/i18n";

// Watches: an agent keeps an eye on a price, a page, a search or whether a site is up, and says when it happens.
// Agents set them up on calls and in chats; the Connections page lists them and adds one. Mirrors the backend's "Watches" contract and the app's
// watches screen (mobile/src/app/watches.tsx).

const STATUS: Record<Watch["status"], { label: string; tone: string }> = {
  active: { get label() { return tr("Watching"); }, tone: "bg-teal/25" },
  paused: { get label() { return tr("Paused"); }, tone: "bg-ink/[0.06]" },
  done: { get label() { return tr("Finished"); }, tone: "bg-ink/[0.06]" },
  error: { get label() { return tr("Stopped"); }, tone: "bg-coral/20" },
};
const statusOf = (w: Watch) => {
  if (w.method === "site" && w.status === "active") return w.met ? { label: tr("Down"), tone: "bg-coral/30" } : { label: tr("Up"), tone: "bg-teal/25" };
  return w.met && w.status !== "error" ? { label: tr("It happened"), tone: "bg-amber/30" } : STATUS[w.status];
};

const SITE_EVERY = [
  { minutes: 1, label: "1 min" },
  { minutes: 2, label: "2 min" },
  { minutes: 5, label: "5 min" },
  { minutes: 15, label: "15 min" },
  { minutes: 30, label: "30 min" },
];

const EVERY = [
  { minutes: 30, label: "30 min" },
  { minutes: 60, get label() { return tr("Hourly"); } },
  { minutes: 360, get label() { return tr("{0} hours", 6); } },
  { minutes: 1440, get label() { return tr("Daily"); } },
  { minutes: 10080, get label() { return tr("Weekly"); } },
];

export function everyLabel(minutes: number): string {
  if (minutes % 10080 === 0) return minutes === 10080 ? tr("every week") : tr("every {0} weeks", minutes / 10080);
  if (minutes % 1440 === 0) return minutes === 1440 ? tr("every day") : tr("every {0} days", minutes / 1440);
  if (minutes % 60 === 0) return minutes === 60 ? tr("every hour") : tr("every {0} hours", minutes / 60);
  return tr("every {0} min", minutes);
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

const ago = (iso: string) =>
  new Date(iso).toLocaleString(dateLocale(navigator.language), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** What their agents are watching, on the Connections page. */
export function Watches() {
  const [data, setData] = useState<WatchList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Watch | null>(null);

  const load = () =>
    api<WatchList>("/watches")
      .then(setData)
      .catch(() => setError(tr("Couldn't load what you're watching.")));
  useEffect(() => {
    void load();
  }, []);

  const live = data?.items.filter((w) => w.status === "active" || w.status === "paused") ?? [];
  const shown = data?.items.slice(0, 12) ?? [];
  const full = data ? live.length >= data.max : false;

  return (
    <div id="watching" className="rounded-[24px] calm-card p-5">
      <p className="text-[15px] font-semibold">{tr("Watching{0}", data ? tr(" · {0} of {1}", live.length, data.max) : "")}</p>
      <p className="mt-1 text-[13px] text-ink-soft">{tr("Prices, restocks, free slots, news, your website. Your agent tells you when it happens. You can also just ask on a call: “Tell me when these trainers drop under €80.”")}</p>
      {shown.length > 0 && (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl bg-page ring-1 ring-line">
          {shown.map((w) => {
            const s = statusOf(w);
            return (
              <li key={w.id}>
                <button
                  type="button"
                  onClick={() => setOpen(w)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-ink/[0.03]"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-peri/30">
                    {w.method === "site" ? <Globe weight="fill" /> : <Eye weight="fill" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{w.what}</span>
                    <span className="block truncate text-[13px] text-ink-soft">
                      {(w.status === "error" ? w.last_error : w.current) ?? everyLabel(w.every_minutes)}
                    </span>
                  </span>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold", s.tone)}>{s.label}</span>
                  <CaretRight className="shrink-0 text-ink-soft" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="mt-2 text-[13px] text-coral">{error}</p>}
      {data &&
        (full ? (
          <p className="mt-4 text-[13px] text-ink-soft">
            {rich(tr("All your watches are in use. Stop one, or <a>upgrade for more</a>."), {
              a: (t) => <Link href="/app/billing" className="font-medium text-ink underline underline-offset-4">{t}</Link>,
            })}
          </p>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className={cn(btn.soft, "mt-4 w-full")}>
            <Plus weight="bold" />{" "}{tr("Watch something")}</button>
        ))}

      <AddWatch
        open={adding}
        onClose={() => setAdding(false)}
        onAdded={() => {
          setAdding(false);
          void load();
        }}
      />
      <EditWatch
        watch={open}
        onClose={() => setOpen(null)}
        onChanged={(next) => {
          if (next) setOpen(next);
          void load();
        }}
      />
    </div>
  );
}

type Kind = "price" | "page" | "search" | "site";
const KIND: Record<Kind, { label: string; placeholder: string; hint: string; when: string }> = {
  site: { get label() { return tr("Your website"); }, placeholder: "https://yourshop.com", get hint() { return tr("Checked every few minutes. Your agent tells you the moment it goes down."); }, when: "" },
  price: { get label() { return tr("Product"); }, get placeholder() { return tr("Nike Pegasus 41 men's, size 44"); }, get hint() { return tr("Checked across shops once a day."); }, get when() { return tr("it's under €80"); } },
  page: { get label() { return tr("Web address"); }, placeholder: "https://…", get hint() { return tr("A page that shows it without logging in."); }, get when() { return tr("there's a free slot before 20 December"); } },
  search: { get label() { return tr("What to look out for"); }, get placeholder() { return tr("Tram strike in Berlin"); }, get hint() { return tr("Searched once a day: news, announcements, listings."); }, get when() { return tr("a strike is announced"); } },
};

function AddWatch({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }) {
  const [kind, setKind] = useState<Kind>("price");
  const [target, setTarget] = useState("");
  const [condition, setCondition] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const value = target.trim();
  const isUrl = kind === "page" || kind === "site";
  const url = isUrl ? (/^https?:\/\//i.test(value) ? value : `https://${value}`) : "";
  const ready = value.length >= 2 && (!isUrl || hostOf(url) !== null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api<Watch>("/watches", {
        method: "POST",
        body: {
          what: (isUrl ? hostOf(url) ?? value : value).slice(0, 200),
          condition: kind === "site" ? "" : condition.trim(),
          ...(kind === "site"
            ? { site: url, alert: "call", every_minutes: 1 }
            : kind === "page"
              ? { url }
              : kind === "price"
                ? { product: value }
                : { query: value }),
        },
      });
      setTarget("");
      setCondition("");
      onAdded();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't set that up. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={tr("Watch something")}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !busy) void submit();
        }}
      >
        <Segmented<Kind>
          label={tr("What kind")}
          value={kind}
          onChange={setKind}
          options={[
            { value: "price", label: tr("A price") },
            { value: "page", label: tr("A page") },
            { value: "search", label: tr("News") },
            { value: "site", label: tr("A website") },
          ]}
        />
        <Field label={KIND[kind].label} hint={KIND[kind].hint}>
          {(id) => (
          <input
            id={id}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={KIND[kind].placeholder}
            maxLength={isUrl ? 2000 : 200}
            inputMode={isUrl ? "url" : "text"}
            className={inputClass}
          />
          )}
        </Field>
        {kind !== "site" && (
          <Field label={tr("Tell me when")} hint={tr("In your own words. Leave it empty for any real change.")}>
            {(id) => (
              <input id={id} value={condition} onChange={(e) => setCondition(e.target.value)} placeholder={KIND[kind].when} maxLength={300} className={inputClass} />
            )}
          </Field>
        )}
        {error && <p className="text-[13px] text-coral">{error}</p>}
        <button type="submit" disabled={!ready || busy} className={cn(btn.primary, "w-full")}>
          {busy ? tr("Checking it now…") : tr("Start watching")}
        </button>
      </form>
    </Sheet>
  );
}

function EditWatch({ watch, onClose, onChanged }: { watch: Watch | null; onClose: () => void; onChanged: (w: Watch | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const w = watch;
  const live = w ? w.status === "active" || w.status === "paused" : false;

  const patch = async (body: Partial<Watch>) => {
    if (!w) return;
    setBusy(true);
    setError(null);
    try {
      onChanged(await api<Watch>(`/watches/${w.id}`, { method: "PATCH", body }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't save that."));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!w) return;
    setBusy(true);
    try {
      await api<void>(`/watches/${w.id}`, { method: "DELETE" });
      onClose();
      onChanged(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't delete that."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={w !== null} onClose={onClose} title={w?.what ?? ""}>
      {w && (
        <div className="space-y-5">
          <div className="space-y-1.5 text-[15px]">
            <p>
              <span className={cn("mr-2 rounded-full px-2.5 py-1 text-[12px] font-semibold", statusOf(w).tone)}>{statusOf(w).label}</span>
              <span className="text-[13px] text-ink-soft">{everyLabel(w.every_minutes)}</span>
            </p>
            {w.method !== "site" && (
              <p>{tr("Tell me when:")}{" "}<span className="font-semibold">{w.condition}</span>
              </p>
            )}
            {(w.status === "error" ? w.last_error : w.current) && (
              <p className="text-ink-soft">{w.status === "error" ? w.last_error : tr("Now: {0}", w.current)}</p>
            )}
            {w.method === "page" || w.method === "site" ? (
              <a href={w.target} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-[13px] font-semibold underline-offset-4 hover:underline">
                {hostOf(w.target) ?? w.target} <ArrowUpRight />
              </a>
            ) : (
              <p className="text-[13px] text-ink-soft">
                {w.method === "price" ? tr("Product") : tr("Search")}: {w.target}
              </p>
            )}
            <p className="text-[12.5px] text-ink-soft">
              {trn(w.checks, "{0} check", "{0} checks")}
              {w.last_checked_at ? tr(" · last {0}", ago(w.last_checked_at)) : ""}
            </p>
          </div>

          {live && (
            <>
              <div>
                <p className="text-[14px] font-semibold">{tr("How often")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(w.method === "site" ? SITE_EVERY : EVERY.filter((e) => w.method === "page" || e.minutes >= 1440)).map((e) => (
                    <Chip key={e.minutes} selected={w.every_minutes === e.minutes} onClick={() => void patch({ every_minutes: e.minutes })}>
                      {e.label}
                    </Chip>
                  ))}
                </div>
                {(w.method === "price" || w.method === "search") && (
                  <p className="mt-2 text-[12.5px] text-ink-soft">{tr("Prices and searches are checked once a day at most.")}</p>
                )}
                {w.method === "site" && <p className="mt-2 text-[12.5px] text-ink-soft">{tr("Your plan sets the fastest check.")}</p>}
              </div>
              {w.method === "site" && <RestartLink watch={w} onSaved={onChanged} />}
              <Toggle label={tr("Call me")} hint={tr("Your agent rings you instead of sending a note.")} on={w.alert === "call"} onChange={(v) => void patch({ alert: v ? "call" : "notify" })} />
              {w.method !== "site" && (
                <Toggle label={tr("Keep watching after it happens")} hint={tr("Tells you again each time it changes.")} on={!w.once} onChange={(v) => void patch({ once: !v })} />
              )}
              <Toggle label={tr("Even in quiet hours")} hint={tr("For things that can't wait until morning.")} on={w.urgent} onChange={(v) => void patch({ urgent: v })} />
            </>
          )}

          {error && <p className="text-[13px] text-coral">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={() => void remove()} className={btn.danger}>
              <Trash />{" "}{tr("Delete")}</button>
            <button type="button" disabled={busy} onClick={() => void patch({ status: w.status === "active" ? "paused" : "active" })} className={btn.primary}>
              {w.status === "active" ? <Pause weight="fill" /> : <Play weight="fill" />}
              {w.status === "active" ? tr("Pause") : live ? tr("Resume") : tr("Watch again")}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** A site watch's restart link: their host's restart or redeploy URL, used once when the site goes down. */
function RestartLink({ watch, onSaved }: { watch: Watch; onSaved: (w: Watch | null) => void }) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (value: string) => {
    setBusy(true);
    setError(null);
    try {
      onSaved(await api<Watch>(`/watches/${watch.id}`, { method: "PATCH", body: { restart_hook: value } }));
      setLink("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't save that."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-2xl bg-page p-4 ring-1 ring-line">
      <p className="text-[15px] font-semibold">{tr("Restart it for me")}</p>
      {watch.restart_hook_host ? (
        <>
          <p className="mt-1 text-[13px] text-ink-soft">
            {rich(tr("If it goes down, your agent calls your restart link on <b>{0}</b> once, checks it's back, then tells you.", watch.restart_hook_host), {
              b: (t) => <span className="font-semibold">{t}</span>,
            })}
          </p>
          <button type="button" disabled={busy} onClick={() => void save("")} className={cn(btn.soft, "mt-3 h-9 px-4 text-[13px]")}>{tr("Remove restart link")}</button>
        </>
      ) : (
        <>
          <p className="mt-1 text-[13px] text-ink-soft">{tr("Paste the restart or deploy link from your host (a “deploy hook”). It's stored encrypted and only ever called when the site is down, at most 3 times a day.")}</p>
          <div className="mt-3 flex gap-2">
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://api.yourhost.com/deploy/…"
              inputMode="url"
              autoComplete="off"
              maxLength={2000}
              className={cn(inputClass, "min-w-0 flex-1")}
            />
            <button type="button" disabled={busy || !link.trim()} onClick={() => void save(link.trim())} className={cn(btn.primary, "h-11 shrink-0 px-4")}>{tr("Save")}</button>
          </div>
        </>
      )}
      {error && <p className="mt-2 text-[13px] text-coral">{error}</p>}
    </div>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <span className="flex-1">
        <span className="block text-[15px] font-semibold">{label}</span>
        <span className="block text-[13px] text-ink-soft">{hint}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", on ? "bg-teal" : "bg-ink/15")}
      >
        <span className={cn("absolute left-0 top-0.5 size-6 rounded-full bg-white shadow transition-transform", on ? "translate-x-[22px]" : "translate-x-0.5")} />
      </button>
    </label>
  );
}

/** A line ending in exactly one full stop. */
const sentence = (text: string) => `${text.trim().replace(/[.!\s]+$/, "")}.`;

const plainCondition = (condition: string) => condition.replace(/^(it'?s|it is)\s+/i, "");

/** On a finished task: the agent's suggestion to keep watching what it found, one click to start. */
export function WatchOfferCard({ offer, agentId }: { offer: WatchOffer; agentId: string }) {
  const [started, setStarted] = useState<Watch | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<WatchList>("/watches")
      .then((list) => setStarted(list.items.find((w) => w.what === offer.what && (w.status === "active" || w.status === "paused")) ?? null))
      .catch(() => undefined);
  }, [offer.what]);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      setStarted(await api<Watch>("/watches", { method: "POST", body: { ...offer, agent_id: agentId } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Couldn't set that up. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const when = offer.condition ? tr("when it's {0}", plainCondition(offer.condition)) : tr("when it changes");
  return (
    <div className="mt-6 rounded-[20px] bg-peri/20 p-4 sm:p-5">
      <p className="flex items-center gap-2 text-[15px] font-semibold">
        <Eye weight="fill" /> {!started ? tr("Keep an eye on this?") : started.met ? tr("It's already there") : tr("Watching it for you")}
      </p>
      <p className="mt-1.5 text-[14.5px] leading-relaxed">
        {!started
          ? tr("{0}: I'll tell you {1}.", offer.what, when)
          : started.met
            ? `${sentence(started.current ?? offer.what)} ${started.status === "done" ? tr("Have a look now.") : tr("I'll tell you again when it changes.")}`
            : started.current
              ? tr("Now: {0} I'll tell you {1}.", sentence(started.current), when)
              : tr("I'll tell you when it happens.")}
      </p>
      {error && <p className="mt-2 text-[13px] text-coral">{error}</p>}
      {started ? (
        <Link href="/app/routines" className="mt-2 inline-block text-[13.5px] font-semibold underline underline-offset-4">{tr("See what you're watching")}</Link>
      ) : (
        <button type="button" disabled={busy} onClick={() => void start()} className={cn(btn.primary, "mt-3 h-10 px-5 text-[14px]")}>
          {busy ? tr("Checking it now…") : tr("Watch it")}
        </button>
      )}
    </div>
  );
}
