import type { Metadata } from "next";
import { ConnectionsView } from "@/components/app/connections";
import { currentUser, userBackend } from "@/lib/server/backend";
import type { Connector } from "@/lib/types";

export const metadata: Metadata = { title: "Connected apps" };

export default async function ConnectionsPage({ searchParams }: { searchParams: Promise<{ calendar?: string }> }) {
  const user = (await currentUser())!;
  const call = await userBackend();
  const [connectors, { calendar }] = await Promise.all([call<Connector[]>("/v1/connectors"), searchParams]);
  return <ConnectionsView user={user} result={calendar} connectors={connectors} />;
}
