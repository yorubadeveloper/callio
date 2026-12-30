"use client";

import { useState, useSyncExternalStore } from "react";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";

import { HUB_ROW } from "./calm-tokens";
import { activeCall } from "@/lib/call/active";
import { APP_LANGUAGES, languageChoice, setLanguage, tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Sheet } from "./ui";

const ORDER = ["system", "light", "dark"] as const;
const LABEL = { get system() { return tr("Automatic"); }, get light() { return tr("Light"); }, get dark() { return tr("Dark"); } } as const;
const mounted = { subscribe: () => () => {}, get: () => true, server: () => false };

/** Appearance: Automatic (follows the device), Light or Dark; a tap moves to the next. */
export function AppearanceRow() {
  const { theme, setTheme } = useTheme();
  const ready = useSyncExternalStore(mounted.subscribe, mounted.get, mounted.server);
  const current = (ready && ORDER.includes(theme as (typeof ORDER)[number]) ? theme : "system") as (typeof ORDER)[number];
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  return (
    <button type="button" onClick={() => setTheme(next)} className={HUB_ROW} aria-label={tr("Appearance: {0}. Switch to {1}", LABEL[current], LABEL[next])}>{tr("Appearance")}<span className="ml-auto text-[14.5px] text-ink-soft">{LABEL[current]}</span>
    </button>
  );
}

/** What the site is written in: the browser's language, or one they pick. */
export function LanguageRow() {
  const [open, setOpen] = useState(false);
  const [onCall, setOnCall] = useState(false);
  const ready = useSyncExternalStore(mounted.subscribe, mounted.get, mounted.server);
  const choice = ready ? languageChoice() : "system";
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={HUB_ROW}>
        {tr("Language")}
        <span className="ml-auto text-[14.5px] text-ink-soft">
          {APP_LANGUAGES.find((l) => l.code === choice)?.label ?? tr("Automatic")}
        </span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={tr("Language")}>
        <p className="text-[14.5px] text-ink-soft">
          {tr("Changes the app's own words. Your agents still speak whichever language you speak to them.")}
        </p>
        <div role="radiogroup" aria-label={tr("Language")} className="mt-4 grid grid-cols-2 gap-2">
          {[{ code: "system" as const, label: tr("Automatic, same as your browser") }, ...APP_LANGUAGES].map((l) => (
            <button
              key={l.code}
              type="button"
              role="radio"
              aria-checked={choice === l.code}
              lang={l.code === "system" ? undefined : l.code}
              onClick={() => {
                // The page loads again, which would drop a call.
                if (activeCall.get()) return setOnCall(true);
                setOpen(false);
                setLanguage(l.code);
              }}
              className={cn(
                "min-h-[46px] rounded-2xl px-4 text-[15.5px] font-semibold transition-colors",
                l.code === "system" && "col-span-2",
                choice === l.code ? "bg-ink text-page" : "bg-ink/[0.05] hover:bg-ink/[0.09]",
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
        {onCall && <p role="alert" className="mt-3 text-[14px] text-coral">{tr("Hang up first, then change the language.")}</p>}
      </Sheet>
    </>
  );
}

export function SignOutRow() {
  return (
    <button type="button" onClick={() => signOut({ redirectTo: "/" })} className={`${HUB_ROW} text-ink-soft`}>{tr("Sign out")}</button>
  );
}
