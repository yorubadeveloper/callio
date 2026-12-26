import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  buildContactInstructions,
  buildErrandInstructions,
  buildInstructions,
  contactLanguages,
  timeLine,
} from "@/lib/agents/instructions";
import { personalize } from "@/lib/agents/personalize";
import {
  chatTools,
  CONTACT_CALL_TOOLS,
  ERRAND_CALL_TOOLS,
  SPOKEN_MESSAGE_CONTACT_TOOLS,
  TOOL_SCHEDULING,
  toolsForPlan,
} from "@/lib/agents/tools";
import { VOICES } from "@/lib/agents/voices";
import { liveConfig } from "@/lib/server/live";
import { LIVE_MODEL } from "@/lib/server/models";
import type { PhoneCallSetup } from "@/lib/types";

// Server-to-server: the backend bridges phone calls itself (Twilio ⇄ Gemini Live) and asks here for the
// agent's instructions and tools, so a phone call sounds like the same agent as an app call. Authenticated
// with the shared backend key; it reads nothing and stores nothing. A text chat asks here too, for the same agent
// written for text.
export async function POST(req: Request) {
  const expected = Buffer.from(process.env.API_KEY ?? "");
  const given = Buffer.from(req.headers.get("x-api-key") ?? "");
  if (!expected.length || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ detail: "Not allowed." }, { status: 401 });
  }
  const setup = (await req.json().catch(() => null)) as PhoneCallSetup | null;
  if (!setup || !["user", "contact", "chat", "errand"].includes(setup.kind)) {
    return NextResponse.json({ detail: "Unknown call." }, { status: 400 });
  }

  const now = new Date();
  if (setup.kind === "chat") {
    const { start } = setup;
    return NextResponse.json({
      system_instruction: buildInstructions({
        agent: personalize(start.agent),
        user: start.user,
        // recent_chat here holds their *other* chats with this agent (the backend leaves this one out).
        memory: { facts: start.memory.facts, recentCalls: start.memory.recent_calls, recentChat: start.memory.recent_chat },
        sources: start.sources,
        apps: start.apps,
        contacts: start.contacts,
        character: start.character,
        channel: "chat",
        now,
      }),
      tools: chatTools(start.user.plan),
      now: timeLine({ user: start.user, now }),
    });
  }
  if (setup.kind === "errand") {
    const agent = personalize(setup.agent);
    return NextResponse.json({
      model: LIVE_MODEL,
      config: liveConfig({
        systemInstruction: buildErrandInstructions({
          agent,
          user: setup.user,
          errand: setup.errand,
          maxSeconds: setup.max_seconds,
          now,
        }),
        voice: agent.persona.voice,
        tools: ERRAND_CALL_TOOLS,
        languages: setup.user.languages?.length ? setup.user.languages : ["en"],
      }),
      scheduling: TOOL_SCHEDULING,
    });
  }
  if (setup.kind === "contact") {
    const agent = personalize(setup.agent);
    const systemInstruction = buildContactInstructions({
      agent,
      user: setup.user,
      contact: setup.contact,
      message: setup.message,
      maxSeconds: setup.max_seconds,
      now,
      textToSpeech: setup.route === "spitch",
    });
    return NextResponse.json({
      model: LIVE_MODEL,
      config: liveConfig({
        systemInstruction,
        voice: agent.persona.voice,
        tools: setup.route === "spitch" ? SPOKEN_MESSAGE_CONTACT_TOOLS : CONTACT_CALL_TOOLS,
        languages: contactLanguages(setup.contact, setup.user),
      }),
      scheduling: TOOL_SCHEDULING,
      // Spitch calls pick a Spitch voice of the same pitch.
      voice_pitch: VOICES.find((v) => v.id === agent.persona.voice)?.pitch ?? "higher",
    });
  }

  const { start } = setup;
  const agent = personalize(start.agent);
  const systemInstruction = buildInstructions({
    agent,
    user: start.user,
    memory: {
      facts: start.memory.facts,
      recentCalls: start.memory.recent_calls,
      recentChat: start.memory.recent_chat ?? [],
    },
    purpose: setup.purpose?.slice(0, 200) || undefined,
    briefing: start.briefing,
    sources: start.sources,
    apps: start.apps,
    contacts: start.contacts,
    character: start.character,
    channel: "phone",
    inbound: setup.inbound,
    maxSeconds: start.max_seconds,
    now,
  });
  return NextResponse.json({
    model: LIVE_MODEL,
    config: liveConfig({
      systemInstruction,
      voice: agent.persona.voice,
      tools: toolsForPlan(start.user.plan),
      languages: start.user.languages,
    }),
    scheduling: TOOL_SCHEDULING,
  });
}
