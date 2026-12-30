import type { Metadata } from "next";
import Link from "next/link";
import { AgentStage, NeedsYou } from "@/components/app/calm";
import { GetSetUp, type GuideStep } from "@/components/app/guide";
import { InstallNudge } from "@/components/app/notification-setup";
import { ComingUpCard, RecentRows } from "@/components/app/recent-list";
import { SKILLS, planAllows } from "@/lib/agents/skills";
import { greeting, soon } from "@/lib/format";
import { plan } from "@/lib/pricing";
import { currentUser, userBackend } from "@/lib/server/backend";
import { byDay, loadRecents } from "@/lib/server/recents";
import type { Contact, MorningCall, PhoneSettings } from "@/lib/types";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Home"); } };

/** Home: one agent and one big Call button. Beside it only what needs them, what's coming up, and the latest. */
export default async function HomePage() {
  const user = (await currentUser())!;
  const call = await userBackend();
  const [{ people, byId, items, comingUp, needsYou, calls, schedules }, morning, phone, contacts] = await Promise.all([
    loadRecents(user, { calls: 10, tasks: 10, alerts: 10 }),
    call<MorningCall>("/v1/briefing"),
    call<PhoneSettings>("/v1/phone"),
    call<Contact[]>("/v1/contacts"),
  ]);
  const name = user.nickname || user.name.split(" ")[0];
  const limit = plan(user.plan).agents;
  const canAdd = limit === "unlimited" || people.length < limit;

  // What each agent is up to: its next booked call, else what it's for.
  const lines = Object.fromEntries(
    people.map((a) => {
      const next = schedules
        .filter((s) => s.status === "pending" && s.agent_id === a.id)
        .sort((x, y) => x.when.localeCompare(y.when))[0];
      const label = next
        ? tr("{0} · next {1}", next.briefing ? tr("Morning call") : next.type === "call" ? tr("Calls you") : tr("Reminder"), soon(next.when, user.timezone, user.locale))
        : tr(a.role);
      return [a.id, label];
    }),
  );

  const phoneReady = phone.available && phone.plan_allows;
  const steps: GuideStep[] = [
    {
      id: "call",
      label: tr("Have your first call"),
      hint: tr("Say hi to {0}. It takes a minute.", people[0]?.name ?? tr("your agent")),
      href: people[0] ? `/call/${people[0].id}` : "/app/agents/new",
      done: calls.length > 0,
    },
    {
      id: "morning",
      label: tr("Set up your morning call"),
      hint: tr("Your day, the news and the weather, every morning."),
      href: "/app/routines",
      done: morning.enabled,
    },
    {
      id: "calendar",
      label: tr("Connect your calendar"),
      hint: tr("So your agents know your day and can move things."),
      href: "/app/connections",
      done: Boolean(user.integrations?.google_calendar?.connected),
    },
    ...(phoneReady
      ? [
          {
            id: "phone",
            label: tr("Add your phone"),
            hint: tr("A missed app call rings your real phone."),
            href: "/app/contacts",
            done: Boolean(phone.number),
          },
          {
            id: "contacts",
            label: tr("Add someone to call"),
            hint: tr("Your agent can call them with a message from you."),
            href: "/app/contacts",
            done: contacts.length > 0,
          },
        ]
      : []),
  ];
  const guide = !(user.seen ?? []).includes("guide") && steps.some((s) => !s.done);
  const recent = byDay(items, user).flatMap(([, rows]) => rows).slice(0, 3);
  const ideas = SKILLS.filter((s) => s.status === "live" && planAllows(user.plan, s.minPlan)).map((s) => tr(s.examples[0]));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-stretch gap-5">
        <div className="min-w-0 flex-[1.3_1_520px] max-sm:basis-full">
          <AgentStage agents={people} greeting={`${greeting(user.timezone)}, ${name}`} lines={lines} canAdd={canAdd} />
        </div>

        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-4">
          {/* Phones show one card under the agent: what needs them, else the next setup step, else the app. */}
          {needsYou.map((t, i) => (
            <div key={t.id} className={i > 0 ? "max-md:hidden" : undefined}>
              <NeedsYou task={t} agent={byId.get(t.agent_id)} />
            </div>
          ))}
          {guide && (
            <div className={needsYou.length ? "max-md:hidden" : undefined}>
              <GetSetUp steps={steps} seen={user.seen ?? []} />
            </div>
          )}
          {!needsYou.length && !guide && (
            <div className="md:hidden">
              <InstallNudge />
            </div>
          )}
          <div className="max-md:hidden">
            <ComingUpCard items={comingUp.slice(0, 3)} more={comingUp.length > 3 ? comingUp.length : undefined} />
          </div>
          {recent.length ? (
            <div className="flex flex-1 flex-col max-md:hidden">
              <RecentRows items={recent} byId={byId} size={38} className="flex-1" />
              <Link href="/app/recents" className="mt-2 self-end px-2 text-[14px] font-semibold text-ink-soft hover:text-ink">{tr("All recents")}</Link>
            </div>
          ) : (
            <section className="calm-card flex-1 rounded-[28px] px-5 py-[18px] max-md:hidden">
              <span className="calm-label text-ink-soft">{tr("Try saying")}</span>
              <ul className="mt-3 flex flex-col gap-2 text-[15px]">
                {ideas.slice(0, 3).map((s) => (
                  <li key={s}>“{s}”</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
