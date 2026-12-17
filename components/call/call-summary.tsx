"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Check, Phone, WarningCircle } from "@phosphor-icons/react";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import type { AgentProfile } from "@/lib/agents/catalog";
import { CREDIT_COSTS } from "@/lib/pricing";
import type { CallSnapshot } from "@/lib/call/types";

export function CallSummary({
  agent,
  snap,
  demo,
  onCallAgain,
}: {
  agent: AgentProfile;
  snap: CallSnapshot;
  demo: boolean;
  onCallAgain: () => void;
}) {
  const seconds = snap.startedAt && snap.endedAt ? Math.round((snap.endedAt - snap.startedAt) / 1000) : 0;
  // Billing rounds up to the started minute; a call that never connected is free.
  const credits = seconds > 0 ? Math.ceil(seconds / 60) * CREDIT_COSTS.onlineMinute : 0;
  const done = snap.actions.filter((a) => a.state !== "running");

  return (
    <motion.section
      role="dialog"
      aria-label="Call ended"
      className="absolute inset-0 z-30 flex flex-col overflow-y-auto bg-[#0E0E10] px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-[max(env(safe-area-inset-top),4rem)]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="size-24 overflow-hidden rounded-full">
            <AgentAvatar agent={agent} halo={false} className="size-full" />
          </span>
          <h1 className="mt-3 font-display text-[30px] font-medium tracking-[-0.03em]">Call ended</h1>
          <p className="text-[15.5px] text-white/65">
            {agent.name} · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} ·{" "}
            {demo ? "sample call, free" : `${credits} ${credits === 1 ? "credit" : "credits"}`}
          </p>
        </div>

        <div className="mt-8 flex flex-col">
          {done.length ? (
            done.map((a) => (
              <p key={a.id} className="flex items-start gap-3 border-t border-white/10 py-3.5 text-[15.5px]">
                {a.state === "done" ? (
                  <Check weight="bold" className="mt-1 shrink-0 text-teal" />
                ) : (
                  <WarningCircle weight="fill" className="mt-1 shrink-0 text-coral" />
                )}
                {a.label}
              </p>
            ))
          ) : (
            <p className="border-t border-white/10 py-3.5 text-[15.5px] text-white/70">Just a conversation this time.</p>
          )}
          {snap.captions.length > 0 && (
            <details className="group border-y border-white/10 py-3.5">
              <summary className="flex cursor-pointer list-none items-center text-[15.5px] marker:hidden">
                Transcript
                <span className="ml-auto text-[14.5px] font-semibold text-teal group-open:hidden">Read</span>
              </summary>
              <div className="mt-3 space-y-2.5 text-[14px] leading-snug">
                {snap.captions.map((c) => (
                  <p key={c.id} className={c.who === "agent" ? "text-white" : "text-white/55"}>
                    <span className="mr-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                      {c.who === "agent" ? agent.name : "You"}
                    </span>
                    {c.text}
                  </p>
                ))}
              </div>
            </details>
          )}
        </div>

        <div className="mt-auto pt-8">
          {demo ? (
            <>
              <p className="text-center font-display text-[22px] leading-tight font-medium tracking-[-0.03em]">
                Now make {agent.name} yours.
              </p>
              <p className="mt-2 text-center text-[14px] text-white/60">Free to start, no card needed.</p>
              <div className="mt-5 flex gap-2.5">
                <button type="button" onClick={onCallAgain} className="h-[54px] flex-1 rounded-full bg-white/12 text-[16px] font-semibold">
                  Replay
                </button>
                <Link href="/signin" className="grid h-[54px] flex-1 place-items-center rounded-full bg-[#F3F2EE] text-[16px] font-bold text-[#0E0E10]">
                  Start free
                </Link>
              </div>
            </>
          ) : (
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onCallAgain}
                className="flex h-[54px] flex-1 items-center justify-center gap-2 rounded-full bg-white/12 text-[16px] font-semibold"
              >
                <Phone weight="fill" /> Call again
              </button>
              <Link href="/app" className="grid h-[54px] flex-1 place-items-center rounded-full bg-[#F3F2EE] text-[16px] font-bold text-[#0E0E10]">
                Done
              </Link>
            </div>
          )}
        </div>
      </div>
    </motion.section>
  );
}
