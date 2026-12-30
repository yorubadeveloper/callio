import { LogoLoader } from "@/components/brand/logo-loader";
import { tr } from "@/lib/i18n";

export default function CallLoading() {
  return <LogoLoader label={tr("Getting your agent")} tone="dark" className="min-h-dvh bg-[#0E0E10]" />;
}
