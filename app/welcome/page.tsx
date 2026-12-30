import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { currentUser } from "@/lib/server/backend";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Welcome"); }, robots: { index: false, follow: false } };

export default async function WelcomePage() {
  const user = await currentUser();
  if (!user) redirect("/signin?next=/welcome");
  if (user.onboarded) redirect("/app");
  return <OnboardingFlow user={user} />;
}
