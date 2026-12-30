import type { Metadata } from "next";
import { RoutinesView } from "@/components/app/connections";
import { personalize } from "@/lib/agents/personalize";
import { currentUser, userBackend } from "@/lib/server/backend";
import type { Connector, MorningCall, UserAgent } from "@/lib/types";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Routines"); } };

export default async function RoutinesPage() {
  const user = (await currentUser())!;
  const call = await userBackend();
  const [connectors, morning, agents] = await Promise.all([
    call<Connector[]>("/v1/connectors"),
    call<MorningCall>("/v1/briefing"),
    call<UserAgent[]>("/v1/agents"),
  ]);
  return <RoutinesView user={user} connectors={connectors} morning={morning} agents={agents.map(personalize)} />;
}
