"use client";

import { useState } from "react";
import { canRate, NoteRating } from "@/components/app/note-rating";
import { CallScreen } from "@/components/call/call-screen";
import type { PersonalAgent } from "@/lib/agents/personalize";
import { engineFor, startCall } from "@/lib/call/active";
import { createDemoEngine } from "@/lib/call/demo-engine";
import { createGeminiEngine } from "@/lib/call/gemini-engine";
import type { Nudge } from "@/lib/types";

export function CallRoom({
  agent,
  credits,
  purpose,
  briefingId,
  nudge,
  demo = false,
}: {
  agent: PersonalAgent;
  credits: number;
  purpose?: string;
  briefingId?: string;
  nudge?: Nudge | null;
  demo?: boolean;
}) {
  // The demo plays a scripted call with no microphone or network. A real call picks up the one already going on with
  // this agent (back from elsewhere in the app), or gets a fresh engine.
  const [engine] = useState(() =>
    demo
      ? createDemoEngine(agent.template)
      : engineFor(agent.id, () =>
          createGeminiEngine({ agentId: agent.id, purpose, briefingId, nudgeId: nudge?.id }),
        ),
  );
  return (
    <CallScreen
      agent={agent}
      engine={engine}
      credits={credits}
      demo={demo}
      incoming={Boolean(purpose)}
      note={nudge?.text}
      noteRating={nudge && canRate(nudge.created_at) ? <NoteRating id={nudge.id} useful={nudge.useful ?? null} dark className="w-full" /> : undefined}
      replyHref={nudge ? `/chat/${agent.id}?t=new` : undefined}
      onStart={demo ? undefined : () => startCall({ agentId: agent.id, name: agent.name, engine })}
    />
  );
}
