import type { Metadata } from "next";
import { PageTitle } from "@/components/app/ui";
import { GetTheApp, NotificationsSettings } from "@/components/app/you";
import { currentUser } from "@/lib/server/backend";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsSettingsPage() {
  const user = (await currentUser())!;
  return (
    <div className="mx-auto max-w-[640px] space-y-8">
      <PageTitle title="Notifications" back={{ href: "/app/you", label: "You" }} />
      <NotificationsSettings user={user} />
      <GetTheApp />
    </div>
  );
}
