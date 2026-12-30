"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AndroidLogo,
  AppleLogo,
  BellRinging,
  CheckCircle,
  DesktopTower,
  Export,
  Phone,
  PlusSquare,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import { detectPlatform, installPromptStore, promptInstall, type Platform } from "@/lib/install";
import { disablePush, enablePush, pushEnabled, pushSupported } from "@/lib/push";
import { btn, Segmented, Sheet } from "./ui";
import { Spinner } from "@/components/brand/logo-loader";
import { StoreBadge, useStores } from "@/components/stores/store-badges";
import { STORE_URLS } from "@/lib/stores";
import { rich } from "@/lib/rich";
import { tr, trn } from "@/lib/i18n";

type PushState = "checking" | "on" | "off" | "denied" | "install" | "unsupported";

const noop = () => () => {};

function useEnvironment() {
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const canPrompt = useSyncExternalStore(installPromptStore.subscribe, installPromptStore.available, () => false);
  const env = mounted ? detectPlatform() : null;
  return { mounted, env, canPrompt };
}

/**
 * Everything needed for agents to ring you: install (where the phone requires it), turn notifications on,
 * and send yourself a test. Used on Upcoming and You.
 */
export function NotificationSetup({ compact = false }: { compact?: boolean }) {
  const { mounted, env } = useEnvironment();
  const [state, setState] = useState<PushState>("checking");
  const [busy, setBusy] = useState<"toggle" | "test" | "call" | null>(null);
  const [result, setResult] = useState<{ tone: "good" | "bad"; text: string; ringing?: boolean } | null>(null);
  const [guide, setGuide] = useState(false);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    const check = async (): Promise<PushState> => {
      const { platform, standalone } = detectPlatform();
      // iPhone and iPad only allow web notifications for apps on the Home Screen.
      if (platform === "ios" && !standalone) return "install";
      if (!pushSupported()) return "unsupported";
      if (Notification.permission === "denied") return "denied";
      return (await pushEnabled()) ? "on" : "off";
    };
    void check().then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, [mounted]);

  const turnOn = async () => {
    setBusy("toggle");
    setResult(null);
    const outcome = await enablePush().catch(() => "unsupported" as const);
    setState(outcome === "granted" ? "on" : outcome === "denied" ? "denied" : "unsupported");
    if (outcome === "granted") setResult({ tone: "good", text: tr("Done. Send yourself a test to hear how it sounds.") });
    setBusy(null);
  };

  const turnOff = async () => {
    setBusy("toggle");
    await disablePush().catch(() => undefined);
    setState("off");
    setResult(null);
    setBusy(null);
  };

  const test = async (kind: "notification" | "call") => {
    setBusy(kind === "call" ? "call" : "test");
    setResult(null);
    try {
      const r = await api<{ devices: number; sent: number }>("/push/test", { method: "POST", body: { kind } });
      setResult(
        r.sent > 0
          ? {
              tone: "good",
              ringing: kind === "call",
              text:
                kind === "call"
                  ? trn(r.sent, "Ringing this device. Lock your phone to see it like a real call.", "Ringing {0} devices. Lock your phone to see it like a real call.")
                  : trn(r.sent, "Sent to this device. It should pop up in a few seconds.", "Sent to {0} devices. It should pop up in a few seconds."),
            }
          : {
              tone: "bad",
              text: tr("This device isn't registered for notifications any more. Turn them off and on again."),
            },
      );
    } catch (err) {
      setResult({
        tone: "bad",
        text:
          err instanceof ApiError && err.status === 503
            ? tr("Notifications aren't switched on on our side yet. We're on it.")
            : err instanceof ApiError
              ? err.message
              : tr("Couldn't send a test. Check your connection."),
      });
    } finally {
      setBusy(null);
    }
  };

  // Compact (on Upcoming): only a nudge when they can't be rung yet; the full controls live on the You page.
  if (compact && (!mounted || state === "checking" || state === "on")) return null;
  if (!mounted || state === "checking") {
    return <div className="h-32 animate-pulse rounded-[28px] bg-ink/[0.05] motion-reduce:animate-none" />;
  }

  const on = state === "on";
  const platform = env?.platform ?? "desktop";

  return (
    <div
      className={cn(
        compact ? "rounded-[24px] p-4" : "rounded-[28px] p-5",
        on ? "calm-card" : "bg-amber/25",
      )}
    >
      <div className={cn("flex items-start", compact ? "gap-3" : "gap-4")}>
        <span
          className={cn(
            "grid shrink-0 place-items-center rounded-2xl",
            compact ? "size-10 text-[20px]" : "size-12 text-[24px]",
            on ? "bg-teal/25" : "bg-amber text-[#0E0E10]",
          )}
        >
          {on ? <CheckCircle weight="fill" /> : <BellRinging weight="fill" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-semibold">{on ? tr("Your agents can ring you") : tr("Let your agents ring you")}</p>
          <p className="mt-0.5 text-[14px] text-ink-soft">
            {state === "on"
              ? tr("Scheduled calls ring this device and reminders pop up, even when Callio is closed.")
              : state === "install"
                ? tr("On iPhone, get the Callio app from the App Store so calls ring like a real phone call. Or add Callio to your Home Screen.")
                : state === "denied"
                  ? platform === "ios"
                    ? tr("Notifications are off for Callio. Turn them on in Settings, Notifications, Callio.")
                    : platform === "android"
                      ? tr("Notifications are blocked. Tap the icon left of the address (or Settings, Apps, Callio), allow notifications, then come back.")
                      : tr("Notifications are blocked for this site. Click the icon left of the address, allow notifications, then reload.")
                  : state === "unsupported"
                    ? tr("This browser can't show call notifications. Try Chrome, Edge or Safari, or install Callio as an app.")
                    : tr("Turn on notifications so scheduled calls ring and reminders pop up, even when Callio is closed.")}
          </p>
        </div>
      </div>

      <div className={cn("flex flex-wrap gap-2", compact ? "mt-3 pl-[52px]" : "mt-4")}>
        {state === "off" && (
          <button type="button" onClick={turnOn} disabled={busy !== null} className={cn(btn.primary, "h-11")}>
            {busy === "toggle" && <Spinner />}{" "}{tr("Turn on notifications")}</button>
        )}
        {on && (
          <>
            <button
              type="button"
              onClick={() => test("notification")}
              disabled={busy !== null}
              className={cn(btn.primary, "h-11")}
            >
              {busy === "test" && <Spinner />}{" "}{tr("Send a test")}</button>
            <button
              type="button"
              onClick={() => test("call")}
              disabled={busy !== null}
              className={cn(btn.soft, "h-11")}
            >
              {busy === "call" ? <Spinner /> : <Phone weight="fill" />}{" "}{tr("Test a call")}</button>
          </>
        )}
        {(!env?.standalone || state === "install") && (
          <button
            type="button"
            onClick={() => setGuide(true)}
            className={cn(
              state === "install" ? btn.primary : btn.soft,
              "h-11",
              !on && state !== "install" && "bg-plate",
            )}
          >
            {state === "install" ? tr("Show me how") : tr("Install the app")}
          </button>
        )}
        {on && !compact && (
          <button
            type="button"
            onClick={turnOff}
            disabled={busy !== null}
            className="h-11 px-3 text-[14px] font-semibold text-ink-soft underline-offset-4 hover:text-ink hover:underline"
          >{tr("Turn off")}</button>
        )}
      </div>

      <AnimatePresence>
        {result && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={cn(
              "mt-3 rounded-2xl px-4 py-3 text-[14px]",
              result.tone === "good" ? "bg-teal/15" : "bg-coral/15",
            )}
          >
            {result.text}
            {result.tone === "good" && busy === null && result.ringing && (
              <span className="mt-1 block text-[12px] text-ink-soft">{tr("Answering starts a real call, 1 credit a minute.")}</span>
            )}
          </motion.p>
        )}
      </AnimatePresence>

      <Sheet open={guide} onClose={() => setGuide(false)} title={tr("Install Callio")}>
        <InstallGuide detected={platform} />
      </Sheet>
    </div>
  );
}

// ---------- install guide ----------

const PLATFORMS: { value: Platform; label: string }[] = [
  { value: "ios", label: "iPhone" },
  { value: "android", label: "Android" },
  { value: "desktop", get label() { return tr("Computer"); } },
];

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-[13px] font-semibold text-page">
        {n}
      </span>
      <div className="pt-0.5 text-[15px] leading-relaxed">{children}</div>
    </li>
  );
}

const Key = ({ children }: { children: React.ReactNode }) => (
  <span className="mx-0.5 inline-flex translate-y-[3px] items-center gap-1 rounded-lg bg-ink/[0.07] px-1.5 py-0.5 text-[13px] font-semibold">
    {children}
  </span>
);

/** An install step: <b> is bold, <k> is a button to tap, with its icon. */
const say = (text: string, icon?: React.ReactNode) =>
  rich(text, { b: (t) => <b>{t}</b>, k: (t) => <Key>{icon} {t}</Key> });

/** Step-by-step install for the detected phone (switchable), with the browser's own install button when it has one. */
export function InstallGuide({ detected }: { detected: Platform }) {
  const [platform, setPlatform] = useState<Platform>(detected);
  const { env, canPrompt } = useEnvironment();
  const [installing, setInstalling] = useState(false);
  const stores = useStores();
  const here = env?.platform === platform;
  // The native app is the better install wherever its store listing is live; the browser steps stay as a fallback.
  const inStore = platform === "android" ? stores.android : platform === "ios" ? stores.ios : false;

  const install = async () => {
    setInstalling(true);
    await promptInstall();
    setInstalling(false);
  };

  if (env?.standalone) {
    return (
      <p className="flex items-center gap-2 rounded-2xl bg-teal/15 px-4 py-3 text-[15px]">
        <CheckCircle weight="fill" className="text-teal" />{" "}{tr("Callio is installed. You're using the app right now.")}</p>
    );
  }

  return (
    <div>
      <Segmented<Platform> label={tr("Device")} value={platform} onChange={setPlatform} options={PLATFORMS} />
      <div className="mt-5 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wider text-ink-soft">
        {platform === "ios" ? (
          <AppleLogo weight="fill" />
        ) : platform === "android" ? (
          <AndroidLogo weight="fill" />
        ) : (
          <DesktopTower weight="fill" />
        )}
        {here ? tr("Your device") : tr("Steps")}
      </div>

      {inStore && (platform === "android" || platform === "ios") && (
        <div className="mt-3 rounded-2xl bg-ink/[0.04] p-4">
          <p className="text-[15px] font-semibold">{tr("Get the Callio app")}</p>
          <p className="mt-0.5 text-[14px] text-ink-soft">{tr("The easiest way: calls ring like a real phone call, even when your phone is locked.")}</p>
          <StoreBadge store={platform} live className="mt-3" />
        </div>
      )}
      {inStore && (platform === "android" || platform === "ios") && (
        <p className="mt-5 text-[13px] font-semibold uppercase tracking-wider text-ink-soft">{tr("Or add it from your browser")}</p>
      )}
      {platform === "ios" && !stores.ios && (
        <p className="mt-3 rounded-2xl bg-ink/[0.04] px-4 py-3 text-[14px] text-ink-soft">{tr("The iPhone app is coming soon to the App Store. Until then, add Callio to your Home Screen.")}</p>
      )}

      {here && canPrompt && platform !== "ios" && (
        <button type="button" onClick={install} disabled={installing} className={cn(btn.primary, "mt-3 w-full")}>
          {installing && <Spinner />}{" "}{tr("Install Callio")}</button>
      )}

      <ol className="mt-4 space-y-4">
        {platform === "ios" && (
          <>
            {here && env && !env.safari && (
              <Step n={0}>
                {say(tr("Open <b>callio.site</b> in <b>Safari</b>. Other browsers on iPhone can't add apps that ring you."))}
              </Step>
            )}
            <Step n={1}>
              {say(tr("Tap <k>Share</k> at the bottom of Safari (at the top on iPad)."), <Export weight="bold" />)}
            </Step>
            <Step n={2}>
              {say(tr("Scroll down and tap <k>Add to Home Screen</k>, then <b>Add</b>."), <PlusSquare weight="bold" />)}
            </Step>
            <Step n={3}>{tr("Open Callio from your Home Screen and sign in.")}</Step>
            <Step n={4}>
              {say(tr("Go to <b>Upcoming</b>, tap <b>Turn on notifications</b>, then <b>Allow</b>. Send yourself a test."))}
            </Step>
          </>
        )}
        {platform === "android" && (
          <>
            {!(here && canPrompt) && (
              <>
                <Step n={1}>
                  {say(tr("In Chrome, tap <k>⋮</k> at the top right."))}
                </Step>
                <Step n={2}>
                  {say(tr("Tap <b>Install app</b> (or <b>Add to Home screen</b>), then <b>Install</b>."))}
                </Step>
              </>
            )}
            <Step n={here && canPrompt ? 1 : 3}>{tr("Open Callio from your Home screen.")}</Step>
            <Step n={here && canPrompt ? 2 : 4}>
              {say(tr("Go to <b>Upcoming</b>, tap <b>Turn on notifications</b>, then <b>Allow</b>. Send yourself a test."))}
            </Step>
          </>
        )}
        {platform === "desktop" && (
          <>
            {!(here && canPrompt) && (
              <Step n={1}>
                {say(tr("In Chrome or Edge, click the install icon at the right end of the address bar, then <b>Install</b>. Safari on Mac: File, then <b>Add to Dock</b>."))}
              </Step>
            )}
            <Step n={here && canPrompt ? 1 : 2}>{tr("Installing is optional on a computer: you can also turn on notifications right here in the browser.")}</Step>
            <Step n={here && canPrompt ? 2 : 3}>
              {say(tr("Go to <b>Upcoming</b>, click <b>Turn on notifications</b>, then <b>Allow</b>. Send yourself a test."))}
            </Step>
          </>
        )}
      </ol>
      <p className="mt-5 text-[13px] text-ink-soft">{tr("You only do this once. Updates arrive by themselves, so you never need to reinstall.")}</p>
    </div>
  );
}

// ---------- home nudge ----------

const NUDGE_KEY = "callio-install-nudge-dismissed";

/** On phones in the browser (not installed yet): a small, dismissible "get the app" card. */
export function InstallNudge() {
  const { env } = useEnvironment();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(NUDGE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [open, setOpen] = useState(false);
  const stores = useStores();
  if (!env || env.standalone || env.platform === "desktop" || dismissed) return null;
  const storeUrl = stores[env.platform] ? STORE_URLS[env.platform] : null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(NUDGE_KEY, "1");
    } catch {}
  };

  return (
    <div className="flex items-center gap-3 rounded-[24px] bg-tint-peri p-4 lg:hidden">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-plate text-[22px]">
        {env.platform === "ios" ? <AppleLogo weight="fill" /> : <AndroidLogo weight="fill" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">{tr("Get the Callio app")}</p>
        <p className="text-[13px] text-ink-soft">{tr("So your agents can ring you. Takes 20 seconds.")}</p>
      </div>
      {storeUrl ? (
        <a
          href={storeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(btn.primary, "h-10 px-4 text-[14px]")}
        >{tr("Get it")}</a>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={cn(btn.primary, "h-10 px-4 text-[14px]")}>{tr("Install")}</button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label={tr("Not now")}
        className="-mr-1 text-[13px] font-semibold text-ink-soft"
      >{tr("Later")}</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={tr("Install Callio")}>
        <InstallGuide detected={env.platform} />
      </Sheet>
    </div>
  );
}
