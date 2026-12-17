import type { Metadata } from "next";
import { PageTitle } from "@/components/app/ui";
import { Account, Legal } from "@/components/app/you";

export const metadata: Metadata = { title: "Privacy and data" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-[640px] space-y-8">
      <PageTitle
        title="Privacy and data"
        subtitle="Take a copy of everything, or delete it all."
        back={{ href: "/app/you", label: "You" }}
      />
      <Account />
      <Legal />
    </div>
  );
}
