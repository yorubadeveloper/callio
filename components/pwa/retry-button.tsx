"use client";

import { btn } from "@/components/app/ui";
import { tr } from "@/lib/i18n";

export function RetryButton() {
  return (
    <button type="button" onClick={() => window.location.reload()} className={`${btn.primary} mt-8`}>{tr("Try again")}</button>
  );
}
