import "server-only";
import { personalize, type PersonalAgent } from "@/lib/agents/personalize";
import { clockTime, dayLabel, duration, when } from "@/lib/format";
import type { AppNotification, Call, ChatThread, Schedule, Task, User, UserAgent } from "@/lib/types";
import { userBackend } from "./backend";

// Recents is one feed: calls, chats, web tasks and alerts, newest first. Home shows the top of it.

export interface RecentItem {
  key: string;
  agentId: string | null;
  title: string;
  sub: string;
  at: string;
  href: string;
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

export async function loadRecents(user: User, opts: { calls?: number; tasks?: number; alerts?: number; limit?: number } = {}) {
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
  const name = (id: string | null) => (id && byId.get(id)?.name) || "Your agent";

  const items: RecentItem[] = [
    ...calls.map((c) => ({
      key: `call-${c.id}`,
      agentId: c.agent_id,
      title: c.contact_name ? `${name(c.agent_id)} called ${c.contact_name}` : name(c.agent_id),
      sub: [
        c.contact_name ? "Phone call" : c.channel === "phone" ? "Phone call" : "Call",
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
      sub: `Chat · ${short(t.title ?? "New chat", 48)}`,
      at: t.last_message_at,
      href: `/chat/${t.agent_id}?t=${t.id}`,
    })),
    ...tasks.map((t) => ({
      key: `task-${t.id}`,
      agentId: t.agent_id,
      title: name(t.agent_id),
      sub: `Web task · ${short(t.goal, 48)}`,
      at: t.updated_at || t.created_at,
      href: `/app/tasks/${t.id}`,
    })),
    // Alerts and the agents' own notes; call recaps and task updates are already above.
    ...notifications
      .filter((n) => n.kind === "alert" || n.kind === "nudge" || n.kind === "reminder")
      .map((n) => ({
        key: `note-${n.id}`,
        agentId: null,
        title: short(n.title, 48),
        sub: `${n.kind === "alert" ? "Alert" : n.kind === "reminder" ? "Reminder" : "Note"} · ${short(n.body, 48)}`,
        at: n.created_at,
        href: "/app/upcoming#recent",
      })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  // The same alert many times in a day (a site going up and down) is one row: "Alert · … · 6 times".
  const seen = new Map<string, RecentItem & { n: number }>();
  const feed: RecentItem[] = [];
  for (const it of items) {
    if (!it.key.startsWith("note-")) {
      feed.push(it);
      continue;
    }
    const k = `${it.title}|${dayLabel(it.at, user.timezone, user.locale)}`;
    const first = seen.get(k);
    if (first) first.n += 1;
    else {
      const row = { ...it, n: 1 };
      seen.set(k, row);
      feed.push(row);
    }
  }
  for (const row of seen.values()) if (row.n > 1) row.sub = `${row.sub.split(" · ")[0]} · ${row.n} times`;

  const comingUp: ComingUpItem[] = schedules
    .filter((s) => s.status === "pending")
    .sort((a, b) => a.when.localeCompare(b.when))
    .map((s) => ({
      id: s.id,
      agentId: s.agent_id,
      title: s.briefing
        ? `${name(s.agent_id)}'s morning call`
        : s.contact_name
          ? `${name(s.agent_id)} phones ${s.contact_name}`
          : short(s.text, 60),
      at: s.when,
      label: when(s.when, user.timezone, user.locale),
    }));

  const needsYou = tasks.filter((t) => t.status === "needs_confirmation");
  return { people, byId, items: feed.slice(0, opts.limit ?? 40), comingUp, needsYou, notifications, schedules, calls };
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
