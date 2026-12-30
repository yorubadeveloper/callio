import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HUB_ROW } from "@/components/app/calm-tokens";
import { AppearanceRow, LanguageRow, SignOutRow } from "@/components/app/you-hub";
import { plan } from "@/lib/pricing";
import { currentUser, userBackend } from "@/lib/server/backend";
import type { Contact, Memory, MorningCall } from "@/lib/types";
import { tr, trn } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("You"); } };

const NUDGES = { get off() { return tr("Quiet"); }, get normal() { return tr("Sometimes"); }, get more() { return tr("Often"); } } as const;

/** You: who you are and your plan, then Memory and Routines, then settings as short rows. */
export default async function YouPage({ searchParams }: { searchParams: Promise<{ calendar?: string }> }) {
  // Google Calendar used to live here; its OAuth return may still land on this page.
  const { calendar } = await searchParams;
  if (calendar) redirect(`/app/connections?calendar=${encodeURIComponent(calendar)}`);
  const user = (await currentUser())!;
  const call = await userBackend();
  const [memories, morning, contacts, watches, follows] = await Promise.all([
    call<Memory[]>("/v1/memory"),
    call<MorningCall>("/v1/briefing"),
    call<Contact[]>("/v1/contacts"),
    call<{ items: unknown[] }>("/v1/watches").catch(() => ({ items: [] })),
    call<{ items: unknown[] }>("/v1/follows").catch(() => ({ items: [] })),
  ]);
  const name = user.nickname || user.name.split(" ")[0];
  const initial = name.trim()[0]?.toUpperCase() ?? "?";
  const routines = (morning.enabled ? 1 : 0) + (watches.items?.length ?? 0) + (follows.items?.length ?? 0);
  const p = plan(user.plan);

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-3">
      <section className="calm-card flex flex-col gap-4 rounded-[30px] p-[18px]">
        <Link href="/app/you/profile" className="flex items-center gap-3.5">
          <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-peri font-display text-[24px] text-[#121212]">
            {user.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- Google profile photo, already sized
              <img src={user.image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              initial
            )}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="font-display text-[26px] leading-tight font-medium tracking-[-0.03em]">{name}</span>
            <span className="truncate text-[14px] text-ink-mid">
              {[user.city, tr("edit profile")].filter(Boolean).join(" · ")}
            </span>
          </span>
        </Link>
        <div className="flex items-center justify-between gap-3 rounded-[22px] bg-ink/[0.04] py-3 pl-4 pr-3">
          <span className="flex flex-col">
            <span className="calm-label text-ink-soft">{tr("{0} plan", p.name)}</span>
            <span className="text-[17px] font-bold">{tr("{0} credits", user.credits.total)}{" "}<span className="text-[14px] font-medium text-ink-soft">{tr("≈ {0} min", user.credits.total)}</span>
            </span>
          </span>
          <Link
            href="/app/billing"
            className="inline-flex h-11 items-center rounded-full bg-ink px-4 text-[14.5px] font-bold text-page"
          >
            {user.plan === "free" ? tr("Upgrade") : tr("Top up")}
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Tile href="/app/memory" title={tr("Memory")} sub={trn(memories.length, "{0} thing", "{0} things")} d="M12 20s-7-4.3-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.7-7 10-7 10z" />
        <Tile href="/app/routines" title={tr("Routines")} sub={routines ? tr("{0} running", routines) : tr("Morning call, watching")} d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4" />
      </div>

      <div className="calm-card overflow-hidden rounded-[24px]">
        <Row href="/app/you/notifications" label={tr("Notifications")} value={NUDGES[user.nudges ?? "normal"]} />
        <Row
          href="/app/connections"
          label={tr("Connected apps")}
          value={user.integrations?.google_calendar?.connected ? tr("Calendar") : tr("None yet")}
        />
        <Row href="/app/contacts" label={tr("Your phone and contacts")} value={contacts.length ? String(contacts.length) : ""} />
        <AppearanceRow />
        <LanguageRow />
      </div>

      <div className="calm-card overflow-hidden rounded-[24px]">
        <Row href="/app/you/privacy" label={tr("Privacy and data")} />
        <Row href="/app/you/help" label={tr("Help")} />
        <SignOutRow />
      </div>
    </div>
  );
}

function Row({ href, label, value }: { href: string; label: string; value?: string }) {
  return (
    <Link href={href} className={HUB_ROW}>
      {label}
      {value && <span className="ml-auto text-[14.5px] text-ink-soft">{value}</span>}
    </Link>
  );
}

function Tile({ href, title, sub, d }: { href: string; title: string; sub: string; d: string }) {
  return (
    <Link href={href} className="calm-card flex flex-col gap-2.5 rounded-[24px] p-3.5 transition-transform hover:-translate-y-0.5">
      <span className="grid size-10 place-items-center rounded-full bg-ink/[0.06] text-ink">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={d} />
        </svg>
      </span>
      <span className="flex flex-col">
        <span className="text-[16px] font-bold">{title}</span>
        <span className="text-[14px] text-ink-soft">{sub}</span>
      </span>
    </Link>
  );
}
