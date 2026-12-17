import type { Metadata } from "next";
import Link from "next/link";
import { ComingUpCard, RecentRows } from "@/components/app/recent-list";
import { SKILLS, planAllows } from "@/lib/agents/skills";
import { currentUser } from "@/lib/server/backend";
import { byDay, loadRecents } from "@/lib/server/recents";

export const metadata: Metadata = { title: "Recents" };

/** Recents: what's booked and what's waiting on top, then everything that happened, by day. */
export default async function RecentsPage() {
  const user = (await currentUser())!;
  const { byId, items, comingUp, needsYou } = await loadRecents(user, { calls: 60, tasks: 30, alerts: 40 });
  const days = byDay(items, user);
  const next = comingUp[0];
  const ideas = SKILLS.filter((s) => s.status === "live" && planAllows(user.plan, s.minPlan)).map((s) => s.examples[0]);

  return (
    <div className="mx-auto max-w-[720px]">
      <h1 className="font-display text-[clamp(2rem,6vw,2.6rem)] leading-[1.02] font-medium tracking-[-0.035em]">
        Recents
      </h1>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <Link href="/app/upcoming" className="flex min-w-0 flex-col gap-1 rounded-[24px] bg-tint-amber p-4">
          <span className="calm-label text-on-amber">Coming up · {comingUp.length}</span>
          <span className="truncate text-[16px] font-bold">{next ? next.label : "Nothing booked"}</span>
          <span className="truncate text-[14px] text-ink-mid">{next ? next.title : "Ask on a call"}</span>
        </Link>
        {needsYou.length ? (
          <Link href={`/app/tasks/${needsYou[0].id}`} className="flex min-w-0 flex-col gap-1 rounded-[24px] bg-tint-coral p-4">
            <span className="calm-label text-on-coral">Needs you · {needsYou.length}</span>
            <span className="truncate text-[16px] font-bold">{byId.get(needsYou[0].agent_id)?.name ?? "Your agent"}&apos;s question</span>
            <span className="truncate text-[14px] text-ink-mid">{needsYou[0].confirmation?.question ?? needsYou[0].goal}</span>
          </Link>
        ) : (
          <Link href="/app/tasks" className="flex min-w-0 flex-col gap-1 rounded-[24px] bg-tint-peri p-4">
            <span className="calm-label text-on-peri">Web tasks</span>
            <span className="truncate text-[16px] font-bold">Nothing waiting</span>
            <span className="truncate text-[14px] text-ink-mid">Start one</span>
          </Link>
        )}
      </div>

      {days.length === 0 ? (
        <div className="mt-8">
          <ComingUpCard items={[]} />
          <section className="calm-card mt-4 rounded-[28px] px-5 py-[18px]">
            <span className="calm-label text-ink-soft">Try saying</span>
            <ul className="mt-3 flex flex-col gap-2 text-[15px]">
              {ideas.slice(0, 4).map((s) => (
                <li key={s}>“{s}”</li>
              ))}
            </ul>
          </section>
        </div>
      ) : (
        days.map(([label, rows]) => (
          <section key={label}>
            <h2 className="mx-1 mb-2 mt-6 text-[13.5px] font-semibold text-ink-soft">{label}</h2>
            <RecentRows items={rows} byId={byId} />
          </section>
        ))
      )}
      {days.length > 0 && (
        <p className="mt-6 flex justify-center gap-5 text-[14px] font-semibold text-ink-soft">
          <Link href="/app/calls" className="hover:text-ink">All calls</Link>
          <Link href="/app/tasks" className="hover:text-ink">Web tasks</Link>
          <Link href="/app/upcoming#recent" className="hover:text-ink">All alerts</Link>
        </p>
      )}
    </div>
  );
}
