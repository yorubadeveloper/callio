import type { Metadata } from "next";
import Link from "next/link";
import { ComingUpCard, RecentRows } from "@/components/app/recent-list";
import { SKILLS, planAllows } from "@/lib/agents/skills";
import { currentUser } from "@/lib/server/backend";
import { byDay, loadRecents } from "@/lib/server/recents";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Recents"); } };

/** Recents: what's booked and what's waiting on top, then everything that happened, by day. */
export default async function RecentsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const user = (await currentUser())!;
  // The last week first; "Show older" adds a month at a time.
  const days = Math.min(365, Math.max(7, Number((await searchParams).days) || 7));
  const scale = Math.ceil(days / 7);
  const { byId, items, comingUp, needsYou, hasOlder } = await loadRecents(user, {
    calls: Math.min(100, 40 * scale),
    tasks: Math.min(100, 20 * scale),
    alerts: Math.min(100, 60 * scale),
    days,
  });
  const groups = byDay(items, user);
  const next = comingUp[0];
  const ideas = SKILLS.filter((s) => s.status === "live" && planAllows(user.plan, s.minPlan)).map((s) => tr(s.examples[0]));

  return (
    <div className="mx-auto max-w-[720px]">
      <h1 className="font-display text-[clamp(2rem,6vw,2.6rem)] leading-[1.02] font-medium tracking-[-0.035em]">{tr("Recents")}</h1>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <Link href="/app/upcoming" className="calm-card flex min-w-0 flex-col gap-1 rounded-[24px] p-4">
          <span className="calm-label text-ink-soft">{tr("Coming up · {0}", comingUp.length)}</span>
          <span className="truncate text-[16px] font-bold">{next ? next.label : tr("Nothing booked")}</span>
          <span className="truncate text-[14px] text-ink-mid">{next ? next.title : tr("Ask on a call")}</span>
        </Link>
        {needsYou.length ? (
          <Link href={`/app/tasks/${needsYou[0].id}`} className="on-bold flex min-w-0 flex-col gap-1 rounded-[24px] bg-bold-coral p-4">
            <span className="calm-label text-on-coral">{tr("Needs you · {0}", needsYou.length)}</span>
            <span className="truncate text-[16px] font-bold">{tr("{0}'s question", byId.get(needsYou[0].agent_id)?.name ?? tr("Your agent"))}</span>
            <span className="truncate text-[14px] text-ink-mid">{needsYou[0].confirmation?.question ?? needsYou[0].goal}</span>
          </Link>
        ) : (
          <Link href="/app/tasks" className="calm-card flex min-w-0 flex-col gap-1 rounded-[24px] p-4">
            <span className="calm-label text-ink-soft">{tr("Web tasks")}</span>
            <span className="truncate text-[16px] font-bold">{tr("Nothing waiting")}</span>
            <span className="truncate text-[14px] text-ink-mid">{tr("Start one")}</span>
          </Link>
        )}
      </div>

      {groups.length === 0 && !hasOlder ? (
        <div className="mt-8">
          <ComingUpCard items={[]} />
          <section className="calm-card mt-4 rounded-[28px] px-5 py-[18px]">
            <span className="calm-label text-ink-soft">{tr("Try saying")}</span>
            <ul className="mt-3 flex flex-col gap-2 text-[15px]">
              {ideas.slice(0, 4).map((s) => (
                <li key={s}>“{s}”</li>
              ))}
            </ul>
          </section>
        </div>
      ) : (
        groups.map(([label, rows]) => (
          <section key={label}>
            <h2 className="mx-1 mb-2 mt-6 text-[13.5px] font-semibold text-ink-soft">{label}</h2>
            <RecentRows items={rows} byId={byId} />
          </section>
        ))
      )}
      {hasOlder && (
        <div className="mt-6 flex justify-center">
          <Link
            href={`/app/recents?days=${days < 30 ? 30 : days + 30}`}
            scroll={false}
            className="inline-flex h-11 items-center rounded-full bg-plate px-5 text-[15px] font-semibold shadow-[0_2px_10px_rgb(18_18_18/0.06)]"
          >{tr("Show older")}</Link>
        </div>
      )}
      {groups.length > 0 && (
        <p className="mt-6 flex justify-center gap-5 text-[14px] font-semibold text-ink-soft">
          <Link href="/app/calls" className="inline-flex min-h-11 items-center hover:text-ink">{tr("All calls")}</Link>
          <Link href="/app/tasks" className="inline-flex min-h-11 items-center hover:text-ink">{tr("Web tasks")}</Link>
          <Link href="/app/upcoming#recent" className="inline-flex min-h-11 items-center hover:text-ink">{tr("All alerts")}</Link>
        </p>
      )}
    </div>
  );
}
