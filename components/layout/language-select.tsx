"use client";

import { Globe } from "@phosphor-icons/react";
import { APP_LANGUAGES, setLanguage, tr, type AppLanguage } from "@/lib/i18n";

/** The footer's language list. Picking one keeps it for next time. */
export function LanguageSelect({ language, className }: { language: AppLanguage; className?: string }) {
  return (
    <label className={className}>
      <span className="sr-only">{tr("Language")}</span>
      <span className="relative inline-flex items-center gap-1.5 text-ink-soft transition-colors hover:text-ink">
        <Globe aria-hidden className="text-[16px]" />
        <select
          defaultValue={language}
          onChange={(e) => setLanguage(e.target.value as AppLanguage)}
          className="cursor-pointer appearance-none bg-transparent py-1 pr-1 outline-none focus-visible:underline"
        >
          {APP_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code} lang={l.code} className="text-black">
              {l.label}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
