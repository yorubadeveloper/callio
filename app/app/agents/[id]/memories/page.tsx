import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KnowYou } from "@/components/app/know-you";
import { personalize } from "@/lib/agents/personalize";
import { currentUser, userBackend } from "@/lib/server/backend";
import type { AgentCharacter, Memory, UserAgent } from "@/lib/types";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("What I know about you"); } };

export default async function AgentMemoriesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = (await currentUser())!;
  const call = await userBackend();
  const [agents, memories, character] = await Promise.all([
    call<UserAgent[]>("/v1/agents"),
    call<Memory[]>(`/v1/memory?agent_id=${encodeURIComponent(id)}`),
    // The moments and inner life are a bonus: the page still works without them.
    call<AgentCharacter>(`/v1/agents/${encodeURIComponent(id)}/character`).catch(() => null),
  ]);
  const agent = agents.find((a) => a.id === id);
  if (!agent) notFound();
  return (
    <KnowYou
      agent={personalize(agent)}
      memories={memories}
      character={character}
      timezone={user.timezone}
      locale={user.locale}
    />
  );
}
