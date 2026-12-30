import type { Metadata } from "next";
import Link from "next/link";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import { Icon } from "@/components/app/calm";
import { BOLD, MESSAGE_PATH, PHONE_PATH, toneOf } from "@/components/app/calm-tokens";
import { NewAgentButton } from "@/components/app/new-agent-button";
import { personalize } from "@/lib/agents/personalize";
import { soon } from "@/lib/format";
import { plan } from "@/lib/pricing";
import { currentUser, userBackend } from "@/lib/server/backend";
import type { Schedule, UserAgent } from "@/lib/types";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Agents"); } };

/** Every agent as a card in its colour, with Message and Call. Tap the top to see and change one. */
export default async function AgentsPage() {
  const user = (await currentUser())!;
  const call = await userBackend();
  const [agents, schedules] = await Promise.all([call<UserAgent[]>("/v1/agents"), call<Schedule[]>("/v1/schedules")]);
  const people = agents.map(personalize);
  const limit = plan(user.plan).agents;
  const line = (id: string, role: string) => {
    const next = schedules
      .filter((s) => s.status === "pending" && s.agent_id === id)
      .sort((x, y) => x.when.localeCompare(y.when))[0];
    return next
      ? tr("{0} · next {1}", next.briefing ? tr("Morning call") : next.type === "call" ? tr("Calls you") : tr("Reminder"), soon(next.when, user.timezone, user.locale))
      : role;
  };

  return (
    <div className="mx-auto max-w-[920px]">
      <div className="flex items-end justify-between gap-4">
        <h1 className="font-display text-[clamp(2rem,6vw,2.6rem)] leading-[1.02] font-medium tracking-[-0.035em]">{tr("Agents")}</h1>
        {limit !== "unlimited" && (
          <span className="pb-1.5 text-[14px] text-ink-soft">{tr("{0} of {1} on {2}", people.length, limit, plan(user.plan).name)}</span>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
        {people.map((a, i) => (
          <section key={a.id} className={"calm-card flex flex-col gap-3.5 rounded-[28px] p-[18px]"}>
            <Link href={`/app/agents/${a.id}`} className="group flex items-center gap-3.5">
              <span className="size-16 shrink-0 overflow-hidden rounded-full">
                <AgentAvatar agent={a} halo={false} className="size-full" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-display text-[24px] font-medium tracking-[-0.02em]">{a.name}</span>
                <span className="truncate text-[14px] text-ink-mid">{line(a.id, tr(a.role))}</span>
              </span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="shrink-0 text-ink-mid transition-transform group-hover:translate-x-0.5">
                <path d="m9 5 7 7-7 7" />
              </svg>
            </Link>
            <div className="flex gap-2">
              <Link
                href={`/chat/${a.id}`}
                className="flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-ink/[0.06] text-[15px] font-bold"
              >
                <Icon d={MESSAGE_PATH} size={17} width={2} />{" "}{tr("Message")}</Link>
              <Link
                href={`/call/${a.id}`}
                className={`flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-bold text-[#121212] ${BOLD[toneOf(a, i)]}`}
              >
                <Icon d={PHONE_PATH} size={17} width={2.2} />{" "}{tr("Call")}</Link>
            </div>
          </section>
        ))}
        <NewAgentButton count={people.length} plan={user.plan} variant="row" />
      </div>
    </div>
  );
}
