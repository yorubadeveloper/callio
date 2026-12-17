"use client";

import { useSyncExternalStore } from "react";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";

import { HUB_ROW } from "./calm-tokens";

const ORDER = ["system", "light", "dark"] as const;
const LABEL = { system: "Automatic", light: "Light", dark: "Dark" } as const;
const mounted = { subscribe: () => () => {}, get: () => true, server: () => false };

/** Appearance: Automatic (follows the device), Light or Dark; a tap moves to the next. */
export function AppearanceRow() {
  const { theme, setTheme } = useTheme();
  const ready = useSyncExternalStore(mounted.subscribe, mounted.get, mounted.server);
  const current = (ready && ORDER.includes(theme as (typeof ORDER)[number]) ? theme : "system") as (typeof ORDER)[number];
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  return (
    <button type="button" onClick={() => setTheme(next)} className={HUB_ROW} aria-label={`Appearance: ${LABEL[current]}. Switch to ${LABEL[next]}`}>
      Appearance
      <span className="ml-auto text-[14.5px] text-ink-soft">{LABEL[current]}</span>
    </button>
  );
}

export function SignOutRow() {
  return (
    <button type="button" onClick={() => signOut({ redirectTo: "/" })} className={`${HUB_ROW} text-ink-soft`}>
      Sign out
    </button>
  );
}
