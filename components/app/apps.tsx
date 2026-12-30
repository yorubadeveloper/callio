"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle,
  CheckSquare,
  EnvelopeSimple,
  MicrosoftOutlookLogo,
  NotionLogo,
  type Icon,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { api, ApiError } from "@/lib/api";
import type { AppSlug, ConnectedApp } from "@/lib/types";
import { Spinner } from "@/components/brand/logo-loader";
import { btn, Switch } from "./ui";
import { tr } from "@/lib/i18n";

// Gmail, Outlook, Notion and Todoist, connected through Composio. Reading works once connected; changes wait for the
// switch, and mail and invitations also for a yes each time.

export const APP_LOOK: Record<AppSlug, { icon: Icon; tint: string; what: string; write: string; hint: string }> = {
  gmail: {
    icon: EnvelopeSimple,
    tint: "bg-coral/25",
    get what() { return tr("Hear what's important in your inbox, and reply by voice."); },
    get write() { return tr("Let agents send mail"); },
    get hint() { return tr("They read it back to you and wait for your yes, every time."); },
  },
  outlook: {
    icon: MicrosoftOutlookLogo,
    tint: "bg-peri/30",
    get what() { return tr("Your Outlook mail and calendar."); },
    get write() { return tr("Let agents send mail and add events"); },
    get hint() { return tr("They read it back to you and wait for your yes, every time."); },
  },
  notion: {
    icon: NotionLogo,
    tint: "bg-ink/[0.08]",
    get what() { return tr("Find and read your pages, and add to them."); },
    get write() { return tr("Let agents add pages and notes"); },
    get hint() { return tr("When you ask them to."); },
  },
  todoist: {
    icon: CheckSquare,
    tint: "bg-coral/20",
    get what() { return tr("Hear what's due, and add tasks by voice."); },
    get write() { return tr("Let agents add tasks and tick them off"); },
    get hint() { return tr("When you ask them to."); },
  },
};

export function Apps({ apps: initial, result }: { apps: ConnectedApp[]; result?: { app: string; outcome: string } }) {
  const router = useRouter();
  const [apps, setApps] = useState(initial);
  const [busy, setBusy] = useState<AppSlug | null>(null);
  const [error, setError] = useState<{ app: AppSlug; text: string } | null>(null);
  const put = (next: ConnectedApp) => setApps((list) => list.map((a) => (a.app === next.app ? next : a)));

  const run = async (app: ConnectedApp, fallback: string, work: () => Promise<void>) => {
    setBusy(app.app);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError({ app: app.app, text: err instanceof ApiError ? err.message : fallback });
    } finally {
      setBusy(null);
    }
  };

  const connect = (app: ConnectedApp) =>
    run(app, tr("Couldn't start connecting. Try again."), async () => {
      const { url } = await api<{ url: string }>(`/apps/${app.app}/start`, {
        method: "POST",
        body: { return_to: "/app/connections" },
      });
      window.location.assign(url);
    });

  const disconnect = (app: ConnectedApp) =>
    run(app, tr("Couldn't disconnect. Try again."), async () => {
      await api(`/apps/${app.app}`, { method: "DELETE" });
      // The others may open up again: Free covers one app.
      setApps(await api<ConnectedApp[]>("/apps"));
      router.replace("/app/connections", { scroll: false });
    });

  const save = (app: ConnectedApp, patch: { can_write?: boolean; watching?: boolean }) => {
    put({ ...app, ...patch });
    void api<ConnectedApp>(`/apps/${app.app}`, { method: "PATCH", body: patch }).then(put, () => {
      put(app);
      setError({ app: app.app, text: tr("Couldn't save that. Try again.") });
    });
  };

  return (
    <div className="grid gap-3">
      {apps
        .filter((a) => a.available || a.connected)
        .map((app) => {
          const look = APP_LOOK[app.app];
          if (!look) return null;
          const outcome = result?.app === app.app ? result.outcome : undefined;
          return (
            <div key={app.app} id={app.app} className="rounded-[24px] calm-card p-4">
              {outcome && (outcome !== "connected" || app.connected) && (
                <p
                  role="status"
                  className={cn(
                    "mb-3 rounded-2xl px-4 py-3 text-[14px]",
                    outcome === "connected" ? "bg-teal/15" : "bg-coral/15",
                  )}
                >
                  {outcome === "connected"
                    ? tr("{0} connected. Ask any of your agents about it.", app.name)
                    : outcome === "cancelled"
                      ? tr("No problem. You can connect {0} whenever you like.", app.name)
                      : tr("Couldn't connect {0}. Try again in a moment.", app.name)}
                </p>
              )}
              <div className="flex items-center gap-3">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-[20px]", look.tint)}>
                  <look.icon weight="fill" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold">{app.name}</p>
                  {app.connected ? (
                    <p className="flex items-center gap-1.5 text-[13px] text-ink-soft">
                      <CheckCircle weight="fill" className="shrink-0 text-teal" />
                      <span className="truncate">{app.account ?? tr("Connected")}</span>
                    </p>
                  ) : (
                    <p className="text-[13px] text-ink-soft">
                      {app.needs_reconnect ? tr("{0} stopped our access. Connect again.", app.name) : look.what}
                    </p>
                  )}
                </div>
                {app.locked && !app.connected ? (
                  <Link href="/app/billing" className={cn(btn.soft, "h-10 shrink-0 px-4 text-[14px]")}>{tr("Upgrade")}</Link>
                ) : (
                <button
                  type="button"
                  disabled={busy !== null}
                  aria-label={`${app.connected ? tr("Disconnect") : tr("Connect")} ${app.name}`}
                  onClick={() => void (app.connected ? disconnect(app) : connect(app))}
                  className={cn(app.connected ? btn.soft : btn.primary, "h-10 shrink-0 px-4 text-[14px]")}
                >
                  {busy === app.app && <Spinner />}
                  {app.connected ? tr("Disconnect") : app.needs_reconnect ? tr("Reconnect") : tr("Connect")}
                </button>
                )}
              </div>
              {app.connected && (
                <div className="mt-3 border-t border-line pt-3">
                  {app.locked || app.changes_locked ? (
                    <p className="text-[13px] text-ink-soft">
                      {app.locked
                        ? tr("Your plan covers one app, so agents can't use this one. ")
                        : tr("On the Free plan agents only read. ")}
                      <Link href="/app/billing" className="font-medium text-ink underline underline-offset-4">
                        {app.locked ? tr("Upgrade to use it") : tr("Upgrade to let them make changes")}
                      </Link>
                    </p>
                  ) : (
                    <Switch
                      checked={app.can_write}
                      onChange={(next) => save(app, { can_write: next })}
                      label={look.write}
                      hint={look.hint}
                    />
                  )}
                </div>
              )}
              {app.connected && !app.locked && app.watching != null && (
                <div className="mt-3 border-t border-line pt-3">
                  {app.watching_locked ? (
                    <p className="text-[13px] text-ink-soft">{tr("Agents can also spot what needs you in new mail.")}{" "}<Link href="/app/billing" className="font-medium text-ink underline underline-offset-4">{tr("Upgrade to use it")}</Link>
                    </p>
                  ) : (
                    <Switch
                      checked={app.watching}
                      onChange={(next) => save(app, { watching: next })}
                      label={tr("Keep an eye on my inbox")}
                      hint={tr("About once an hour, your agents see who new mail is from, the subject and first lines, and open one if it looks like it needs you. That goes to Google's Gemini to decide. You only hear when something does.")}
                    />
                  )}
                </div>
              )}
              {error?.app === app.app && (
                <p role="alert" className="mt-3 text-[14px] text-[#B0412C] dark:text-coral">
                  {error.text}
                </p>
              )}
            </div>
          );
        })}
      {apps.some((a) => a.available) && (
        <p className="px-1 text-[12px] leading-relaxed text-ink-soft">{tr("Sign-in runs through Composio, our connection partner, so you'll see its name on the permission screen. Gmail only offers full access there; Callio reads, and sends only if you switch it on. Disconnecting ends the access.")}</p>
      )}
    </div>
  );
}
