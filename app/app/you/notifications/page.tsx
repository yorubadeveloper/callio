import type { Metadata } from "next";
import { PageTitle } from "@/components/app/ui";
import { GetTheApp, NotificationsSettings } from "@/components/app/you";
import { currentUser } from "@/lib/server/backend";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Notifications"); } };

export default async function NotificationsSettingsPage() {
  const user = (await currentUser())!;
  return (
    <div className="mx-auto max-w-[640px] space-y-8">
      <PageTitle title={tr("Notifications")} back={{ href: "/app/you", label: tr("You") }} />
      <NotificationsSettings user={user} />
      <GetTheApp />
    </div>
  );
}
