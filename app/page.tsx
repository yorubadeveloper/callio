import type { Metadata } from "next";
import { CallStage } from "@/components/landing/call-stage";
import { Closing } from "@/components/landing/closing";
import { DialHero } from "@/components/landing/dial-hero";
import { Manifesto } from "@/components/landing/manifesto";
import { Memory } from "@/components/landing/memory";
import { LandingShell } from "@/components/landing/motion";
import { LandingNav } from "@/components/landing/nav";
import { Faq } from "@/components/landing/faq";
import { Pricing } from "@/components/landing/pricing";
import { SiteFooter } from "@/components/landing/site-footer";
import { StructuredData } from "@/components/landing/structured-data";
import { Templates } from "@/components/landing/templates";
import { storeAvailability } from "@/lib/server/stores";
import { APPLE_APP_ID } from "@/lib/stores";

export async function generateMetadata(): Promise<Metadata> {
  const { ios } = await storeAvailability();
  // Safari on iPhone shows its "Open in the App Store" banner once the app is live there.
  return { alternates: { canonical: "/" }, ...(ios && { itunes: { appId: APPLE_APP_ID } }) };
}

export default async function Home() {
  const stores = await storeAvailability();
  return (
    <div className="min-h-screen overflow-x-clip bg-page font-body text-ink">
      <StructuredData />
      <LandingShell>
        <LandingNav />
        <main>
          <DialHero />
          <Manifesto />
          <CallStage />
          <Memory />
          <Templates />
          <Pricing />
          <Faq />
          <Closing stores={stores} />
        </main>
        <SiteFooter />
      </LandingShell>
    </div>
  );
}
