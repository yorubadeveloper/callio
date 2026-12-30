"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/brand/logo";
import { greeting } from "@/lib/format";
import type { User } from "@/lib/types";
import { CallBar } from "./call-bar";
import { Tour } from "./tour";
import { tr } from "@/lib/i18n";

/** The four places, the same as the phone app: Home, Recents, Agents, You. Everything else sits one level down. */
const TABS = [
  {
    key: "home",
    href: "/app",
    get label() { return tr("Home"); },
    d: "M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z",
    match: (p: string) => p === "/app",
  },
  {
    key: "recents",
    href: "/app/recents",
    get label() { return tr("Recents"); },
    d: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 1 0 0-17M12 7.5V12l3 2",
    match: (p: string) => ["/app/recents", "/app/calls", "/app/tasks", "/app/upcoming", "/app/notifications"].some((x) => p.startsWith(x)),
  },
  {
    key: "agents",
    href: "/app/agents",
    get label() { return tr("Agents"); },
    d: "M9 5.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7M2.5 19.5c.8-3.3 3.4-5 6.5-5s5.7 1.7 6.5 5M16 5.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.8 2.6 2.4 3 4.7",
    match: (p: string) => p.startsWith("/app/agents"),
  },
  {
    key: "you",
    href: "/app/you",
    get label() { return tr("You"); },
    d: "M12 4.7a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 1 0 0-7.6M4.5 20c1.2-3.8 4.2-5.5 7.5-5.5s6.3 1.7 7.5 5.5",
    match: (p: string) =>
      ["/app/you", "/app/memory", "/app/connections", "/app/contacts", "/app/billing", "/app/routines"].some((x) =>
        p.startsWith(x),
      ),
  },
];

/** Which tab the ink blob sits under, and a flip that restarts its stretch each time it moves. */
function useTab(pathname: string) {
  const i = Math.max(0, TABS.findIndex((t) => t.match(pathname)));
  const [shown, setShown] = useState(i);
  const [moving, setMoving] = useState<"a" | "b" | undefined>(undefined);
  if (shown !== i) {
    setShown(i);
    setMoving((m) => (m === "a" ? "b" : "a"));
  }
  return { i, moving };
}

export function AppShell({
  user,
  needsYou = 0,
  children,
}: {
  user: User;
  /** Things waiting on them (a task asking for an OK): a dot on Recents. */
  needsYou?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { i, moving } = useTab(pathname);
  // On phones only Home has a top bar (greeting and credits), as in the app; other pages start with their title.
  const home = pathname === "/app";
  const initial = (user.nickname || user.name || "?").trim()[0]?.toUpperCase() ?? "?";

  return (
    <div className="calm min-h-dvh bg-page font-body text-ink">
      <header className={cn("calm-topbar sticky top-0 z-30 bg-page/85 backdrop-blur-md", !home && "max-lg:hidden")}>
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-[clamp(16px,4vw,48px)] pb-3 pt-[calc(env(safe-area-inset-top)+20px)] lg:py-5">
          {/* phone Home: the greeting stands in for the logo, as in the app */}
          {home && (
            <p className="line-clamp-2 min-w-0 break-words font-display text-[24px] leading-tight font-medium tracking-[-0.03em] lg:hidden" suppressHydrationWarning>
              {greeting(user.timezone)}, {user.nickname || user.name.split(" ")[0]}
            </p>
          )}
          <Link
            href="/app"
            aria-label={tr("Callio home")}
            className={cn(
              "items-center gap-2 font-display text-[22px] font-semibold tracking-[-0.03em] lg:flex lg:text-[24px]",
              home ? "hidden" : "flex",
            )}
          >
            <LogoMark className="size-6" />
            callio
          </Link>

          {/* desktop: the four places in a pill, with the ink blob */}
          <nav
            aria-label={tr("Main")}
            className="relative hidden h-[52px] grid-cols-4 items-center rounded-[26px] bg-plate px-[5px] shadow-[0_6px_22px_rgb(18_18_18/0.08)] lg:grid"
            style={{ gridTemplateColumns: "repeat(4, 110px)" }}
          >
            <span
              aria-hidden
              data-moving={moving}
              className="calm-ind absolute top-[5px] h-[42px] w-[110px] rounded-[21px] bg-ink"
              style={{ left: 5 + i * 110 }}
            />
            {TABS.map((t, n) => (
              <Link
                key={t.key}
                href={t.href}
                data-tour={t.key}
                aria-current={n === i ? "page" : undefined}
                className={cn(
                  "relative z-[1] grid h-[42px] place-items-center text-[15px] transition-colors duration-300",
                  n === i ? "font-bold text-page" : "font-medium text-ink-soft hover:text-ink",
                )}
              >
                {t.label}
              </Link>
            ))}
            {needsYou > 0 && <NeedsDot className="left-[206px] top-3" ring={i === 1} />}
          </nav>

          <span className="flex items-center gap-2.5">
            <Link
              href="/app/billing"
              aria-label={tr("{0} credits. Plan and credits", user.credits.total)}
              className="flex h-[34px] items-center gap-1.5 rounded-full bg-plate px-3 text-[14px] font-semibold shadow-[0_2px_10px_rgb(18_18_18/0.06)] lg:h-10 lg:px-3.5 lg:text-[14.5px]"
            >
              <span aria-hidden className="size-2 rounded-full bg-amber" />
              {user.credits.total}
              <span className="hidden lg:inline">{tr("credits")}</span>
            </Link>
            <Link
              href="/app/you"
              aria-label={tr("You")}
              className="hidden size-10 place-items-center overflow-hidden rounded-full bg-peri font-display text-[18px] text-[#121212] lg:grid"
            >
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- Google profile photo, already sized
                <img src={user.image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                initial
              )}
            </Link>
          </span>
        </div>
      </header>

      <main
        className={cn(
          "mx-auto w-full max-w-[1180px] px-[clamp(16px,4vw,48px)] pb-[calc(env(safe-area-inset-bottom)+7.5rem)] pt-2 lg:pb-16 lg:pt-6",
          !home && "max-lg:pt-[calc(env(safe-area-inset-top)+24px)]",
        )}
      >
        {children}
      </main>

      <Tour user={user} />
      <CallBar />

      {/* phone: a floating bar with the same four places */}
      <nav
        aria-label={tr("Main")}
        className="fixed inset-x-4 bottom-[max(env(safe-area-inset-bottom),1rem)] z-40 mx-auto grid h-[66px] max-w-[420px] grid-cols-4 items-center rounded-[33px] border border-ink/[0.06] bg-plate px-1.5 shadow-[0_10px_30px_rgb(18_18_18/0.10)] lg:hidden"
      >
        <span
          aria-hidden
          data-moving={moving}
          className="calm-ind absolute top-1.5 h-[52px] rounded-[26px] bg-ink"
          style={{ left: `calc(6px + ${i} * (100% - 12px) / 4)`, width: "calc((100% - 12px) / 4)" }}
        />
        {TABS.map((t, n) => (
          <Link
            key={t.key}
            href={t.href}
            data-tour={t.key}
            aria-current={n === i ? "page" : undefined}
            className={cn(
              "relative z-[1] flex h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] transition-colors duration-300",
              n === i ? "font-bold text-page" : "font-medium text-ink-soft",
            )}
          >
            <svg
              width="23"
              height="23"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d={t.d} />
            </svg>
            {t.label}
          </Link>
        ))}
        {needsYou > 0 && (
          <NeedsDot className="top-[13px]" style={{ left: "calc(6px + (100% - 12px) / 4 + 50%/4 + 8px)" }} ring={i === 1} />
        )}
      </nav>
    </div>
  );
}

function NeedsDot({ className, style, ring }: { className?: string; style?: React.CSSProperties; ring: boolean }) {
  return (
    <span
      role="status"
      aria-label={tr("Something needs you")}
      style={style}
      className={cn(
        "absolute z-[2] size-2.5 rounded-full border-2 bg-coral",
        ring ? "border-ink" : "border-plate",
        className,
      )}
    />
  );
}
