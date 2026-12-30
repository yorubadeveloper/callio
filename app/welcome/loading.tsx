import { LogoLoader } from "@/components/brand/logo-loader";
import { tr } from "@/lib/i18n";

export default function WelcomeLoading() {
  return <LogoLoader label={tr("Getting things ready")} className="min-h-dvh bg-page" />;
}
