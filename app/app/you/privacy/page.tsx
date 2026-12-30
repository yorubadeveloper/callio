import type { Metadata } from "next";
import { PageTitle } from "@/components/app/ui";
import { Account, Legal } from "@/components/app/you";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Privacy and data"); } };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-[640px] space-y-8">
      <PageTitle
        title={tr("Privacy and data")}
        subtitle={tr("Take a copy of everything, or delete it all.")}
        back={{ href: "/app/you", label: tr("You") }}
      />
      <Account />
      <Legal />
    </div>
  );
}
