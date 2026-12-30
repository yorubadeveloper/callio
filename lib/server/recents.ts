import "server-only";
import { personalize, type PersonalAgent } from "@/lib/agents/personalize";
import { clockTime, dayLabel, duration, soon, when } from "@/lib/format";
import { notificationHref } from "@/lib/notification-href";
import type { AppNotification, Call, ChatThread, Schedule, Task, User, UserAgent } from "@/lib/types";
import { userBackend } from "./backend";
import { tr } from "@/lib/i18n";

// Recents is one feed: calls, chats, web tasks and alerts, newest first. Home shows the top of it.

export interface RecentItem {
  key: string;
  /** A notification behind the row: marked read when it's opened. */
  noteId?: string;
  /** No page to open (a recap or reminder): the full text opens in a sheet. */
  sheet?: { title: string; body: string; when?: string };
  agentId: string | null;
  title: string;
  sub: string;
  at: string;
  href: string | null;
  /** Calls with the person get a call-back button. */
  callBack?: boolean;
}

export interface ComingUpItem {
  id: string;
  agentId: string;
  title: string;
  at: string;
  label: string;
}

const short = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export async function loadRecents(user: User, opts: { calls?: number; tasks?: number; alerts?: number; limit?: number; days?: number } = {}) {
  const call = await userBackend();
  const [agents, calls, tasks, notifications, schedules] = await Promise.all([
    call<UserAgent[]>("/v1/agents"),
    call<Call[]>(`/v1/calls?limit=${opts.calls ?? 30}`),
    call<Task[]>(`/v1/tasks?limit=${opts.tasks ?? 20}`),
    call<AppNotification[]>(`/v1/notifications?limit=${opts.alerts ?? 30}`),
    call<Schedule[]>("/v1/schedules"),
  ]);
  const people = agents.map(personalize);
  const byId = new Map(people.map((a) => [a.id, a]));
  const threads = (
    await Promise.all(
      people.map((a) => call<ChatThread[]>(`/v1/agents/${a.id}/chats`).catch(() => [] as ChatThread[])),
    )
  ).flat();
  const name = (id: string | null) => (id && byId.get(id)?.name) || tr("Your agent");

  type Raw = RecentItem & { group?: string; label?: string | null };
  const items: Raw[] = [
    ...calls.map((c) => ({
      key: `call-${c.id}`,
      // Message calls to one contact batch up: "Lola called Mum 14 times".
      group: c.contact_name ? `contact:${c.agent_id}:${c.contact_name}` : undefined,
      agentId: c.agent_id,
      title: c.contact_name ? tr("{0} called {1}", name(c.agent_id), c.contact_name) : name(c.agent_id),
      sub: [
        c.contact_name ? tr("Phone call") : c.channel === "phone" ? tr("Phone call") : tr("Call"),
        duration(c.seconds),
        c.outcome ?? c.summary,
      ]
        .filter(Boolean)
        .map((s) => short(String(s), 48))
        .join(" · "),
      at: c.started_at,
      href: `/app/calls/${c.id}`,
      callBack: !c.contact_name && byId.has(c.agent_id),
    })),
    ...threads.map((t) => ({
      key: `chat-${t.id}`,
      agentId: t.agent_id,
      title: name(t.agent_id),
      sub: tr("Chat · {0}", short(t.title ?? tr("New chat"), 48)),
      at: t.last_message_at,
      href: `/chat/${t.agent_id}?t=${t.id}`,
    })),
    ...tasks.map((t) => ({
      key: `task-${t.id}`,
      agentId: t.agent_id,
      title: name(t.agent_id),
      sub: tr("Web task · {0}", short(t.goal, 48)),
      at: t.updated_at || t.created_at,
      href: `/app/tasks/${t.id}`,
    })),
    // Alerts and the agents' own notes; call recaps and task updates are already above.
    ...notifications
      .filter((n) => n.kind === "alert" || n.kind === "nudge" || n.kind === "reminder" || (n.kind === "recap" && !!n.url))
      .map((n) => ({
        key: `note-${n.id}`,
        // A watch or site that fires again and again is one row: "Website monitor: back to normal" and
        // "Website monitor: something's wrong" share "Website monitor".
        group: n.kind === "alert" ? `alert:${n.title.split(":")[0].trim()}` : `note:${n.title}:${n.body}`,
        label: n.title.includes(":") ? n.title.slice(n.title.indexOf(":") + 1).trim() : null,
        title: short(n.title, 48),
        sub: [n.kind === "alert" ? tr("Alert") : n.kind === "reminder" ? tr("Reminder") : tr("Note"), short(n.body, 48)].join(" · "),
        at: n.created_at,
        noteId: n.id,
        // Agents' notes link to their call or chat: that's whose face goes on the row.
        agentId: n.url?.match(/^\/(?:call|chat)\/([0-9a-f-]{36})/)?.[1] ?? null,
        href: notificationHref(n),
        sheet: notificationHref(n) ? undefined : { title: n.title, body: n.body, when: when(n.created_at, user.timezone, user.locale) },
      })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  // Per day, repeats become one row with the latest first: "Website monitor · 6 alerts · now: back to normal".
  const groups = new Map<string, { row: RecentItem; n: number }>();
  const feed: RecentItem[] = [];
  for (const it of items) {
    const { group, label, ...row } = it;
    if (!group) {
      feed.push(row);
      continue;
    }
    const k = `${group}|${dayLabel(it.at, user.timezone, user.locale)}`;
    const seen = groups.get(k);
    if (seen) {
      seen.n += 1;
      continue;
    }
    const entry = { row: { ...row }, n: 1 };
    groups.set(k, entry);
    feed.push(entry.row);
    if (group.startsWith("alert:")) {
      entry.row.title = short(group.slice(6), 48);
      entry.row.sub = label ? [tr("Alert"), tr("now: {0}", short(label, 40))].join(" · ") : row.sub;
    }
  }
  for (const [k, { row, n }] of groups) {
    if (n < 2) continue;
    if (k.startsWith("contact:")) {
      row.sub = tr("{0} phone calls · last {1}", n, clockTime(row.at, user.timezone, user.locale));
      row.href = "/app/calls";
    } else if (k.startsWith("alert:")) {
      row.sub = tr("{0} alerts", n) + row.sub.slice(tr("Alert").length);
    } else {
      row.sub = tr("{0} · {1} times", row.sub.split(" · ")[0], n);
    }
  }
  const since = Date.now() - (opts.days ?? 7) * 86_400_000;
  const recent = feed.filter((it) => Date.parse(it.at) >= since);

  const comingUp: ComingUpItem[] = schedules
    .filter((s) => s.status === "pending")
    .sort((a, b) => a.when.localeCompare(b.when))
    .map((s) => ({
      id: s.id,
      agentId: s.agent_id,
      title: s.briefing
        ? tr("{0}'s morning call", name(s.agent_id))
        : s.contact_name
          ? tr("{0} phones {1}", name(s.agent_id), s.contact_name)
          : short(s.text, 60),
      at: s.when,
      label: soon(s.when, user.timezone, user.locale),
    }));

  const needsYou = tasks.filter((t) => t.status === "needs_confirmation");
  return { people, byId, items: opts.days ? recent : feed.slice(0, opts.limit ?? 40), hasOlder: recent.length < feed.length, comingUp, needsYou, notifications, schedules, calls };
}

/** Group feed items under "Today", "Yesterday", "Monday 15 December". */
export function byDay(items: RecentItem[], user: User) {
  const groups = new Map<string, (RecentItem & { time: string })[]>();
  for (const it of items) {
    const label = dayLabel(it.at, user.timezone, user.locale);
    groups.set(label, [...(groups.get(label) ?? []), { ...it, time: clockTime(it.at, user.timezone, user.locale) }]);
  }
  return [...groups.entries()];
}

export type { PersonalAgent };
