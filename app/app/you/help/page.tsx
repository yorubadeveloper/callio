import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/app/ui";
import { HUB_ROW } from "@/components/app/calm-tokens";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Help"); } };

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle title={tr("Help")} back={{ href: "/app/you", label: tr("You") }} />
      <div className="calm-card overflow-hidden rounded-[24px]">
        <Link href="/app?tour=1" className={HUB_ROW}>{tr("Take the tour again")}</Link>
        <a href="mailto:hello@callio.site" className={HUB_ROW}>{tr("Email us")}<span className="ml-auto text-[14.5px] text-ink-soft">hello@callio.site</span>
        </a>
        <Link href="/contact" className={HUB_ROW}>{tr("Contact and support")}</Link>
      </div>
    </div>
  );
}
