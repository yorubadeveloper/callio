import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/shell";
import { StoresProvider } from "@/components/stores/store-badges";
import { currentUser } from "@/lib/server/backend";
import { storeAvailability } from "@/lib/server/stores";

// Private: keep the signed-in app out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/signin?next=/app");
  if (!user.onboarded) redirect("/welcome");
  return (
    <StoresProvider value={await storeAvailability()}>
      <AppShell user={user}>{children}</AppShell>
    </StoresProvider>
  );
}
