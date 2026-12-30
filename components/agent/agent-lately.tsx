"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpenText } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import type { AgentCharacter } from "@/lib/types";
import { tr } from "@/lib/i18n";

/** On an agent's profile: what it's been thinking about lately, and the way into "What I know about you". */
export function AgentLately({ agentId, name }: { agentId: string; name: string }) {
  const [character, setCharacter] = useState<AgentCharacter | null>(null);

  useEffect(() => {
    let live = true;
    api<AgentCharacter>(`/agents/${agentId}/character`)
      .then((c) => live && setCharacter(c))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [agentId]);

  const lately = character?.inner_life?.lately;
  const moments = character?.milestones.length ?? 0;

  return (
    <div className="mt-4 flex flex-col gap-2.5 sm:items-start">
      {lately && (
        <p className="flex max-w-xl items-start gap-2 rounded-[18px] bg-amber/20 px-3.5 py-2.5 text-left text-[14px] leading-snug text-ink">
          <BookOpenText weight="fill" className="mt-0.5 shrink-0 text-coral" aria-hidden />
          <span>
            <span className="font-semibold">{tr("Lately:")}{" "}</span>
            {lately}
          </span>
        </p>
      )}
      <Link
        href={`/app/agents/${agentId}/memories`}
        className="inline-flex h-9 items-center gap-1.5 self-center rounded-full bg-ink/[0.06] px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-ink/10 sm:self-start"
      >{tr("What {0} knows about you", name)}{moments > 0 && (
          <span className="rounded-full bg-coral px-1.5 text-[11px] leading-[18px] text-white tabular-nums">{moments}</span>
        )}
        <ArrowRight weight="bold" aria-hidden />
      </Link>
    </div>
  );
}
