"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { AgentFace } from "@/components/landing/agent-face";
import type { Agent } from "@/components/landing/agents";
import type { CallSnapshot, LevelSource } from "@/lib/call/types";

/**
 * What the agent is doing, shown on its face:
 * - idle: breathes and blinks
 * - listening: leans in, a ring follows your voice
 * - thinking: glances up, candy dots orbit
 * - talking: rings swell with its voice
 * - happy: smiles with closed eyes and hops (a task done, something saved)
 * - ringing: rings ripple out while a call connects
 */
export type AvatarState = "idle" | "listening" | "thinking" | "talking" | "happy" | "ringing";

const CANDY = ["#F17660", "#F4BA6A", "#64B2AF", "#8896E3"];
const RINGS = [1, 2, 3];
const BURST = Array.from({ length: 8 }, (_, i) => i);

/**
 * The agent's portrait, alive. One component for every screen: call, cards, profile, chat.
 * Motion is CSS (globals.css, `.agent-avatar`); audio levels are read every frame into a CSS
 * variable, so speech never re-renders React. Reduced motion keeps the moods, drops the movement.
 */
export function AgentAvatar({
  agent,
  state = "idle",
  levels,
  halo = true,
  className,
  faceClassName,
}: {
  agent: Pick<Agent, "name" | "face">;
  state?: AvatarState;
  /** Live levels, 0–1. Talking follows the agent's voice, listening follows theirs. */
  levels?: LevelSource;
  /** Rings, orbiting dots and the happy burst around the portrait. Off for small tiles that clip. */
  halo?: boolean;
  className?: string;
  /** Classes for the round portrait itself (shadow, ring). */
  faceClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const stateRef = useRef(state);
  stateRef.current = state;
  const reactive = !!levels && !reduced && (state === "talking" || state === "listening");

  // Each time it turns happy, a fresh burst.
  const [burst, setBurst] = useState(0);
  const wasHappy = useRef(false);
  useEffect(() => {
    if (state === "happy" && !wasHappy.current) setBurst((n) => n + 1);
    wasHappy.current = state === "happy";
  }, [state]);

  useEffect(() => {
    if (!reactive || !levels) {
      ref.current?.style.setProperty("--lvl", "0");
      return;
    }
    let smooth = 0;
    let frame = requestAnimationFrame(function tick() {
      const target = stateRef.current === "listening" ? levels.you() : levels.agent();
      // Fast attack, slow release, like a VU meter.
      smooth += (target - smooth) * (target > smooth ? 0.35 : 0.08);
      ref.current?.style.setProperty("--lvl", smooth.toFixed(3));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [reactive, levels]);

  const tint = agent.face.skin;

  return (
    <div
      ref={ref}
      data-state={state}
      className={cn("agent-avatar relative aspect-square", className)}
      style={{ "--lvl": 0, "--tint": tint } as React.CSSProperties}
    >
      {halo && state === "ringing" &&
        RINGS.map((r) => (
          <span
            key={r}
            aria-hidden
            className="avatar-ripple absolute inset-0 rounded-full border-2"
            style={{ borderColor: tint, animationDelay: `${r * 0.45}s` }}
          />
        ))}
      {halo && state === "talking" &&
        RINGS.map((r) => (
          <span
            key={r}
            aria-hidden
            className="absolute inset-0 rounded-full transition-opacity duration-500"
            style={{
              background: tint,
              opacity: `calc(0.07 + var(--lvl) * ${0.3 / r})`,
              transform: `scale(calc(1 + ${0.1 * r} + var(--lvl) * ${0.22 * r}))`,
            }}
          />
        ))}
      {halo && state === "listening" && (
        <span
          aria-hidden
          className="absolute inset-0 rounded-full border-[3px]"
          style={{
            borderColor: tint,
            opacity: "calc(0.3 + var(--lvl) * 0.6)",
            transform: "scale(calc(1.07 + var(--lvl) * 0.14))",
          }}
        />
      )}
      {halo && state === "thinking" && (
        <span aria-hidden className="avatar-orbit absolute -inset-[7%]">
          {[0, 1, 2].map((i) => (
            <span key={i} className="absolute inset-0" style={{ transform: `rotate(${i * 120}deg)` }}>
              <i
                className="avatar-orbit-dot absolute left-1/2 top-0 block aspect-square w-[8%] -translate-x-1/2 rounded-full"
                style={{ background: CANDY[i + 1], animationDelay: `${i * 0.2}s` }}
              />
            </span>
          ))}
        </span>
      )}
      {halo && burst > 0 && state === "happy" && (
        <span key={burst} aria-hidden className="pointer-events-none absolute inset-0">
          {BURST.map((i) => (
            <span
              key={i}
              className="avatar-burst absolute inset-0"
              style={{ "--a": `${i * 45 + 22}deg`, animationDelay: `${(i % 2) * 0.05}s` } as React.CSSProperties}
            >
              <i
                className="absolute left-1/2 top-1/2 block aspect-square w-[7%] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ background: CANDY[i % CANDY.length] }}
              />
            </span>
          ))}
        </span>
      )}
      <span className={cn("avatar-body relative block size-full overflow-hidden rounded-full", faceClassName)}>
        <span className="avatar-face block size-full">
          <AgentFace agent={agent as Agent} className="size-full" mood={state === "happy" ? "happy" : undefined} />
        </span>
      </span>
    </div>
  );
}

const HAPPY_MS = 1800;
const HAPPY_KINDS = new Set(["task", "memory", "schedule", "calendar"]);

/**
 * The avatar state for a call: ringing while it connects, then listening / thinking / talking from the
 * engine, and a short happy beat whenever the agent finishes something (a task, a saved memory, a reminder).
 */
export function useCallAvatarState(snap: CallSnapshot): AvatarState {
  const done = snap.actions.filter((a) => a.state === "done" && HAPPY_KINDS.has(a.kind)).length;
  const [seen, setSeen] = useState(done);
  const [cheer, setCheer] = useState(0);
  const [happy, setHappy] = useState(false);
  // Something new finished: turn happy now (adjusting state while rendering, not in an effect).
  if (done !== seen) {
    setSeen(done);
    if (done > seen) {
      setHappy(true);
      setCheer((n) => n + 1);
    }
  }
  useEffect(() => {
    if (!happy) return;
    const t = setTimeout(() => setHappy(false), HAPPY_MS);
    return () => clearTimeout(t);
  }, [happy, cheer]);

  if (snap.status === "connecting") return "ringing";
  if (snap.status !== "live") return "idle";
  if (happy) return "happy";
  return snap.activity === "speaking" ? "talking" : snap.activity === "thinking" ? "thinking" : "listening";
}
