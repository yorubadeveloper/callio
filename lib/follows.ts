import { dateLocale, tr } from "@/lib/i18n";
// Follows (teams with match updates) and notification settings, as the backend returns them
// (voice-bot docs/api-contract.md, "Follows (match updates) and notification settings").

export type FollowMoment = "preview" | "kickoff" | "halftime" | "fulltime" | "goals";

export const MOMENTS: { value: FollowMoment; label: string }[] = [
  { value: "preview", get label() { return tr("Before the match"); } },
  { value: "kickoff", get label() { return tr("Kick-off"); } },
  { value: "halftime", get label() { return tr("Half-time"); } },
  { value: "fulltime", get label() { return tr("Full-time"); } },
  { value: "goals", get label() { return tr("Every goal"); } },
];

export const DEFAULT_MOMENTS: FollowMoment[] = ["preview", "kickoff", "halftime", "fulltime"];

export interface FollowMatch {
  id: string;
  kickoff: string;
  status: "scheduled" | "live" | "halftime" | "finished" | "postponed" | "cancelled";
  home: string;
  away: string;
  home_goals: number | null;
  away_goals: number | null;
  minute: number | null;
  competition: string | null;
  /** False when only the day is known (a search found no confirmed kick-off time). */
  time_known?: boolean;
}

export interface Follow {
  id: string;
  kind: "team";
  name: string;
  sport: string;
  provider: string | null;
  provider_ref: string | null;
  country: string | null;
  crest: string | null;
  moments: FollowMoment[];
  /** Moments that ring like a call instead of a note (e.g. ["goals"]). */
  rings?: FollowMoment[];
  active: boolean;
  agent_id: string | null;
  live: boolean;
  /** Goal alerts are possible (live data). Search-based follows check half-time and full-time only. */
  goals_available?: boolean;
  next_match: FollowMatch | null;
  created_at: string;
}

export interface FollowList {
  items: Follow[];
  max: number;
  live: boolean;
  /** Where new follows get their data: live scores ("api-football") or web search ("search"). */
  provider?: "api-football" | "search" | null;
  goals_available?: boolean;
}

/** The moments a follow can have: no "Every goal" without live scores. */
export const momentsFor = (goals: boolean) => (goals ? MOMENTS : MOMENTS.filter((m) => m.value !== "goals"));

export interface TeamResult {
  provider: string;
  provider_ref: string;
  name: string;
  country: string | null;
  crest: string | null;
  national: boolean;
}

export interface NotificationSettings {
  daily_limit: number;
  max_daily_limit: number;
  quiet_start: string;
  quiet_end: string;
  nudges: "off" | "normal" | "more";
  sent_today: number;
  timezone: string;
}

/** One line about a follow's next match: "Live · 1–0 · 34'", "Sat 16:00 v Chelsea", or null. */
export function matchLine(follow: Pick<Follow, "name" | "next_match">, locale?: string): string | null {
  const m = follow.next_match;
  if (!m) return null;
  const score = `${m.home} ${m.home_goals ?? 0}–${m.away_goals ?? 0} ${m.away}`;
  if (m.status === "live") return tr("Live") + ` · ${score}${m.minute ? ` · ${m.minute}'` : ""}`;
  if (m.status === "halftime") return tr("Half-time · {0}", score);
  if (m.status === "finished") return tr("Full-time · {0}", score);
  if (m.status !== "scheduled") return null;
  // Searched names differ a little ("Arsenal FC" vs "Arsenal"): match on the first word.
  const first = follow.name.toLowerCase().split(" ")[0];
  const home = m.home.toLowerCase().includes(first) || !m.away.toLowerCase().includes(first);
  const when =
    m.time_known === false
      ? new Date(m.kickoff).toLocaleDateString(dateLocale(locale), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
      : new Date(m.kickoff).toLocaleString(dateLocale(locale), { weekday: "short", hour: "2-digit", minute: "2-digit" });
  return home ? tr("{0} v {1}", when, m.away) : tr("{0} at {1}", when, m.home);
}
