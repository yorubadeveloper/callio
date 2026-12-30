import Link from "next/link";
import { ChatCircleDots, Phone } from "@phosphor-icons/react/dist/ssr";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import type { PersonalAgent } from "@/lib/agents/personalize";
import { LinkPending } from "./link-pending";
import { HearVoice } from "./voice-preview";
import { tr } from "@/lib/i18n";

/** An agent in their own colours, with a voice sample, messages and a one-tap call. The card opens their profile. */
export function AgentCard({ agent, lastTalked }: { agent: PersonalAgent; lastTalked?: string | null }) {
  return (
    <div className="group @container relative flex flex-col overflow-hidden rounded-[30px] calm-card transition-[box-shadow,transform] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-0.5 hover:shadow-[0_24px_60px_-30px_rgb(0_0_0/0.45)]">
      <Link
        href={`/app/agents/${agent.id}`}
        className="absolute inset-0 z-[1] rounded-[30px]"
        aria-label={tr("{0}'s profile", agent.name)}
      >
        <LinkPending />
      </Link>
      <div aria-hidden className="relative h-24 overflow-hidden" style={{ background: agent.face.tile }}>
        <span
          className="absolute -right-6 -top-10 size-36 rounded-full opacity-60 blur-2xl"
          style={{ background: agent.face.skin }}
        />
        <span className="absolute right-5 top-4 rounded-full bg-white/70 px-2.5 py-1 text-[12px] font-semibold text-[#161514] backdrop-blur">{tr("{0} voice", agent.persona.voice)}</span>
      </div>
      <span className="relative -mt-12 ml-5 size-24 overflow-hidden rounded-full shadow-[0_14px_30px_-18px_rgb(0_0_0/0.6)] ring-4 ring-plate transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:-rotate-3 group-hover:scale-105">
        <AgentAvatar agent={agent} halo={false} className="size-full" />
      </span>
      <div className="px-5 pt-3">
        <p className="font-display text-[26px] leading-none font-medium tracking-[-0.035em]">{agent.name}</p>
        <p className="mt-1.5 text-[14px] text-ink-soft">{tr(agent.role)}</p>
        <p className="mt-1 text-[13px] text-ink-soft/80">
          {lastTalked ? tr("Last talked {0}", lastTalked) : tr("Haven't talked yet")}
        </p>
      </div>
      <div className="relative z-[2] mt-auto flex gap-2 p-5 pt-4">
        <HearVoice
          voice={agent.persona.voice}
          name={agent.name}
          className="@max-[19rem]:w-11 @max-[19rem]:px-0"
          labelClassName="@max-[19rem]:sr-only"
        />
        <Link
          href={`/chat/${agent.id}`}
          aria-label={tr("Message {0}", agent.name)}
          title={tr("Message {0}", agent.name)}
          className="relative grid size-11 shrink-0 place-items-center rounded-full bg-ink/[0.06] text-[19px] text-ink transition-colors hover:bg-ink/10"
        >
          <ChatCircleDots weight="fill" />
          <LinkPending veil={false} className="bg-ink/10" />
        </Link>
        <Link
          href={`/call/${agent.id}`}
          className="relative inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-teal text-[15px] font-semibold text-[#0E0E10] transition-transform duration-200 hover:-translate-y-0.5"
        >
          <Phone weight="fill" />{" "}{tr("Call")}<LinkPending veil={false} className="bg-teal" />
        </Link>
      </div>
    </div>
  );
}
