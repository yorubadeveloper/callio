import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/shell";
import { StoresProvider } from "@/components/stores/store-badges";
import { currentUser, userBackend } from "@/lib/server/backend";
import { storeAvailability } from "@/lib/server/stores";
import { APPLE_APP_ID } from "@/lib/stores";
import type { Task } from "@/lib/types";

// Private: keep the signed-in app out of search results. Safari on iPhone offers the App Store app in a banner.
export const metadata: Metadata = { robots: { index: false, follow: false }, itunes: { appId: APPLE_APP_ID } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/signin?next=/app");
  if (!user.onboarded) redirect("/welcome");
  // A dot on Recents while a task waits on them.
  const tasks = await (await userBackend())<Task[]>("/v1/tasks?limit=20").catch(() => [] as Task[]);
  const needsYou = tasks.filter((t) => t.status === "needs_confirmation").length;
  return (
    <StoresProvider value={await storeAvailability()}>
      <AppShell user={user} needsYou={needsYou}>{children}</AppShell>
    </StoresProvider>
  );
}
