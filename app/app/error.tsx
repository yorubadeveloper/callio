"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportCrash } from "@/lib/crash";
import { tr } from "@/lib/i18n";

/** When the app can't load (the server is down, a request failed): say so plainly, with a way back. */
export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => reportCrash(error, true), [error]);
  return (
    <div className="mx-auto flex max-w-[440px] flex-col items-center gap-3 py-16 text-center">
      <span className="calm-label text-on-coral">{tr("Something went wrong")}</span>
      <h1 className="font-display text-[30px] leading-tight font-medium tracking-[-0.03em]">{tr("We couldn't load this right now")}</h1>
      <p className="text-[16px] text-ink-soft">{tr("Your agents and everything they know are safe. Try again in a moment.")}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-bold text-page"
        >{tr("Try again")}</button>
        <Link href="/app" className="inline-flex h-12 items-center rounded-full bg-plate px-6 text-[15px] font-semibold shadow-[0_2px_10px_rgb(18_18_18/0.06)]">
          Home
        </Link>
      </div>
    </div>
  );
}
