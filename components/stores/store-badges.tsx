"use client";

import { createContext, useContext } from "react";
import { AppleLogo, GooglePlayLogo } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";
import { DEFAULT_AVAILABILITY, STORE_URLS, type StoreAvailability } from "@/lib/stores";
import { tr } from "@/lib/i18n";

// ---------- availability for client components (set once in the app layout) ----------

const StoresContext = createContext<StoreAvailability>(DEFAULT_AVAILABILITY);

export function StoresProvider({ value, children }: { value: StoreAvailability; children: React.ReactNode }) {
  return <StoresContext.Provider value={value}>{children}</StoresContext.Provider>;
}

export const useStores = () => useContext(StoresContext);

// ---------- badges ----------

const COPY = {
  android: { icon: GooglePlayLogo, get small() { return tr("Get it on"); }, big: "Google Play" },
  ios: { icon: AppleLogo, get small() { return tr("Download on the"); }, get big() { return tr("App Store"); } },
} as const;

/** An ink pill linking to a store listing. A store that isn't live yet shows as a quiet "Coming soon" pill. */
export function StoreBadge({
  store,
  live,
  size = "md",
  className,
}: {
  store: keyof typeof COPY;
  live: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const { icon: Icon, small, big } = COPY[store];
  const body = (
    <>
      <Icon weight="fill" className={size === "sm" ? "text-[20px]" : "text-[24px]"} aria-hidden />
      <span className="flex flex-col text-left leading-none">
        <span className={cn("font-medium opacity-80", size === "sm" ? "text-[10px]" : "text-[11px]")}>
          {live ? small : tr("Coming soon to the")}
        </span>
        <span className={cn("mt-0.5 font-semibold tracking-[-0.01em]", size === "sm" ? "text-[15px]" : "text-[17px]")}>
          {big}
        </span>
      </span>
    </>
  );
  const shape = cn(
    "inline-flex items-center gap-2.5 rounded-full",
    size === "sm" ? "h-11 pl-3.5 pr-4" : "h-[52px] pl-4 pr-5",
    className,
  );

  if (!live) {
    return <span className={cn(shape, "bg-ink/[0.07] text-ink-soft")}>{body}</span>;
  }
  return (
    <a
      href={STORE_URLS[store]}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${small} ${big}`}
      className={cn(shape, "bg-ink text-page transition-transform duration-300 hover:-translate-y-0.5")}
    >
      {body}
    </a>
  );
}

/** Both store badges, side by side (wrapping on narrow screens). */
export function StoreBadges({
  stores,
  size,
  className,
}: {
  stores: StoreAvailability;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-2.5", className)}>
      <StoreBadge store="android" live={stores.android} size={size} />
      <StoreBadge store="ios" live={stores.ios} size={size} />
    </div>
  );
}
