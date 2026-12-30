import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { CookieSettingsButton } from "@/components/analytics/analytics";
import { StoreBadges } from "@/components/stores/store-badges";
import { LanguageSelect } from "@/components/layout/language-select";
import { LEGAL } from "@/lib/legal";
import { storeAvailability } from "@/lib/server/stores";
import { appLanguage, tr } from "@/lib/i18n";

const COLUMNS = [
  {
    get title() { return tr("Product"); },
    links: [
      { href: "/#how", get label() { return tr("How it works"); } },
      { href: "/#agents", get label() { return tr("Agents"); } },
      { href: "/#pricing", get label() { return tr("Pricing"); } },
      { href: "/#faq", label: "FAQ" },
    ],
  },
  {
    get title() { return tr("Company"); },
    links: [
      { href: "/contact", get label() { return tr("Contact"); } },
      { href: `mailto:${LEGAL.operator.email}`, label: LEGAL.operator.email },
    ],
  },
  {
    get title() { return tr("Legal"); },
    links: [
      { href: "/terms", get label() { return tr("Terms"); } },
      { href: "/privacy", get label() { return tr("Privacy"); } },
      { href: "/refunds", get label() { return tr("Refunds"); } },
      { href: "/acceptable-use", get label() { return tr("Acceptable use"); } },
    ],
  },
];

export async function SiteFooter() {
  const stores = await storeAvailability();
  return (
    <footer className="relative overflow-hidden border-t border-line">
      <div className="mx-auto grid grid-cols-1 max-w-6xl gap-12 px-5 pb-10 pt-16 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr_1fr] md:pt-20">
        <div className="max-w-xs">
          <Link href="/" aria-label={tr("Callio home")} className="text-[22px] text-ink">
            <Wordmark />
          </Link>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">{tr("Personal AI agents with names, voices and memory. They call when it matters and pick up when you ring.")}</p>
          <Link
            href="/demo/laura"
            className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-plate px-4 py-2.5 text-[14px] font-semibold text-ink ring-1 ring-line transition-colors hover:ring-ink/30"
          >{tr("Try a sample call")}{" "}<ArrowUpRight weight="bold" />
          </Link>
          <StoreBadges stores={stores} size="sm" className="mt-6" />
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:contents">
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">{col.title}</p>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a href={l.href} className="text-[15px] text-ink transition-opacity hover:opacity-60">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="mx-auto flex max-w-6xl flex-col gap-3 border-t border-line px-5 py-6 text-[13px] text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p>{tr("© {0} Callio. All agents are AI, and they'll always tell you so.", new Date().getFullYear())}</p>
        <LanguageSelect language={appLanguage()} />
        <CookieSettingsButton className="self-start text-left transition-colors hover:text-ink sm:self-auto" />
        <p className="flex items-center gap-1.5">
          <LogoMark className="size-3.5" /> callio.site
        </p>
      </div>

      {/* oversized wordmark, cropped by the page edge */}
      <p
        aria-hidden
        className="pointer-events-none -mb-[0.22em] select-none text-center font-display text-[27vw] leading-[0.85] font-medium tracking-[-0.07em] text-ink/[0.07] md:text-[22vw]"
      >
        callio
      </p>
    </footer>
  );
}
