"use client";

import { AgentAvatar, type AvatarState } from "@/components/agent/agent-avatar";
import type { Agent } from "@/components/landing/agents";
import type { CallStatus, LevelSource } from "@/lib/call/types";

/**
 * The agent on the call screen: rings ripple while it connects, then the portrait listens, thinks, talks
 * (rings swell with its voice) and smiles when it finishes something. See AgentAvatar.
 */
export function AgentOrb({
  agent,
  levels,
  status,
  state,
  className,
}: {
  agent: Agent;
  levels: LevelSource;
  status: CallStatus;
  /** From useCallAvatarState(snap); without it the rings just follow the agent's voice. */
  state?: AvatarState;
  className?: string;
}) {
  const fallback: AvatarState = status === "connecting" ? "ringing" : status === "live" ? "talking" : "idle";
  return (
    <AgentAvatar
      agent={agent}
      state={state ?? fallback}
      levels={levels}
      className={className}
      faceClassName="shadow-[0_20px_60px_-20px_rgb(0_0_0/0.6)] ring-4 ring-white/15"
    />
  );
}
