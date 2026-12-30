import type { Metadata } from "next";
import { ConnectionsView } from "@/components/app/connections";
import { currentUser, userBackend } from "@/lib/server/backend";
import type { ConnectedApp, Connector } from "@/lib/types";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Connected apps"); } };

export default async function ConnectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ calendar?: string; app?: string; result?: string }>;
}) {
  const user = (await currentUser())!;
  const call = await userBackend();
  const [connectors, apps, { calendar, app, result }] = await Promise.all([
    call<Connector[]>("/v1/connectors"),
    // The page still works against a backend that doesn't have apps yet.
    call<ConnectedApp[]>("/v1/apps").catch(() => []),
    searchParams,
  ]);
  return (
    <ConnectionsView
      user={user}
      result={calendar}
      connectors={connectors}
      apps={apps}
      appResult={app && result ? { app, outcome: result } : undefined}
    />
  );
}
