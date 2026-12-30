"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { plan as planById, PLANS, type PlanId } from "@/lib/pricing";
import { btn } from "./ui";
import { UpgradeSheet } from "./upgrade";
import { tr, trn } from "@/lib/i18n";

/** "New agent", or an upgrade prompt once the plan's agent limit is reached. */
export function NewAgentButton({
  count,
  plan,
  variant = "button",
}: {
  count: number;
  plan: PlanId;
  /** "row": the dashed card at the end of the Agents list. */
  variant?: "button" | "row";
}) {
  const [open, setOpen] = useState(false);
  const limit = planById(plan).agents;
  const atLimit = limit !== "unlimited" && count >= limit;
  const next = PLANS.find((p) => p.agents === "unlimited" || p.agents > count)!;

  const row = (
    <>
      <span className="grid size-[52px] shrink-0 place-items-center rounded-full bg-ink/[0.05] text-[22px]">
        <Plus weight="bold" />
      </span>
      <span className="flex min-w-0 flex-col text-left">
        <span className="text-[17px] font-semibold">{tr("New agent")}</span>
        <span className="text-[14px] text-ink-soft">{tr("Family, meetings, a language…")}</span>
      </span>
    </>
  );
  const rowClass =
    "flex w-full items-center gap-3.5 rounded-[28px] border-[1.5px] border-dashed border-ink/20 p-[18px] transition-colors hover:border-ink/35";

  if (!atLimit) {
    return variant === "row" ? (
      <Link href="/app/agents/new" className={rowClass}>
        {row}
      </Link>
    ) : (
      <Link href="/app/agents/new" className={cn(btn.primary, "h-11 px-5")}>
        <Plus weight="bold" />{" "}{tr("New agent")}</Link>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={variant === "row" ? rowClass : cn(btn.primary, "h-11 px-5")}
      >
        {variant === "row" ? (
          row
        ) : (
          <>
            <Plus weight="bold" />{" "}{tr("New agent")}</>
        )}
      </button>
      <UpgradeSheet
        open={open}
        onClose={() => setOpen(false)}
        plan={next.id}
        title={tr("Room for more agents")}
        reason={`${trn(Number(limit), "Your {1} plan includes {0} agent.", "Your {1} plan includes {0} agents.", planById(plan).name)} ${
          next.agents === "unlimited"
            ? tr("{0} gives you as many as you like, plus {1} credits a month.", next.name, next.credits)
            : tr("{0} gives you {1}, plus {2} credits a month.", next.name, next.agents, next.credits)
        }`}
      />
    </>
  );
}
