import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/app/ui";
import { HUB_ROW } from "@/components/app/calm-tokens";

export const metadata: Metadata = { title: "Help" };

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle title="Help" back={{ href: "/app/you", label: "You" }} />
      <div className="calm-card overflow-hidden rounded-[24px]">
        <Link href="/app?tour=1" className={HUB_ROW}>
          Take the tour again
        </Link>
        <a href="mailto:hello@callio.site" className={HUB_ROW}>
          Email us
          <span className="ml-auto text-[14.5px] text-ink-soft">hello@callio.site</span>
        </a>
        <Link href="/contact" className={HUB_ROW}>
          Contact and support
        </Link>
      </div>
    </div>
  );
}
