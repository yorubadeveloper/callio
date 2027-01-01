// Shapes returned by the Callio backend. Mirrors voice-bot/docs/api-contract.md.
import type { HairStyle } from "@/components/landing/agents";
import type { PlanId } from "@/lib/pricing";

export type Tone = "casual" | "balanced" | "formal";
export type Detail = "brief" | "normal" | "detailed";
export type PersonalityId = "warm" | "direct" | "playful" | "calm";
export type Pronouns = "he" | "she" | "they";

export interface User {
  id: string;
  email: string;
  name: string;
  image: string | null;
  timezone: string;
  locale: string;
  city: string | null;
  plan: PlanId;
  plan_status: "active" | "past_due" | "cancelled" | "none";
  credits: { plan: number; topup: number; total: number };
  onboarded: boolean;
  /** One-time guides finished or dismissed: "tour", "guide". */
  seen?: string[];
  /** Notes agents send on their own: off, now and then (up to 2 a day) or more often (up to 4). */
  nudges?: NudgeLevel;
  /** Agents look up what's coming on their calendar (an interview, a trip) and send prep notes. Default on. */
  calendar_prep?: boolean;
  nickname: string | null;
  /** How agents refer to them when talking about them. Unset: worked out from `about`, else "they". */
  pronouns?: Pronouns | null;
  about: string | null;
  interests: string[];
  tone: Tone;
  detail: Detail;
  languages: string[];
  /** How the person talks and writes, and how they like to be spoken to. */
  style: string | null;
  integrations: {
    google_calendar: {
      connected: boolean;
      account_email: string | null;
      connected_at: string | null;
      /** Google revoked our access (e.g. password change); the person needs to connect again. */
      needs_reconnect?: boolean;
    };
  };
  created_at: string;
}

export interface ProfileSuggestion {
  nickname?: string | null;
  about?: string | null;
  interests?: string[];
  tone?: Tone | null;
  detail?: Detail | null;
  languages?: string[];
  style?: string | null;
  city?: string | null;
  timezone?: string | null;
}

export interface ImportedFact {
  text: string;
  category: "about" | "people" | "work" | "preferences" | "routines" | "goals" | "other";
}

export interface AgentLook {
  tile: string;
  skin: string;
  hair: HairStyle;
  hairColor: string;
  shirt: string;
  glasses: boolean;
}

export interface UserAgent {
  id: string;
  template: string;
  name: string;
  voice: string | null;
  look: AgentLook | null;
  personality: PersonalityId | null;
  instructions: string | null;
  created_at: string;
}

export interface Memory {
  id: string;
  text: string;
  agent_id: string | null;
  source: "call" | "import" | "manual";
  created_at: string;
}

export interface TranscriptLine {
  who: "you" | "agent";
  text: string;
}

export interface Call {
  id: string;
  agent_id: string;
  channel: "app" | "phone";
  status: "live" | "ended";
  started_at: string;
  ended_at: string | null;
  seconds: number;
  credits: number;
  summary: string | null;
  /** Phone calls to one of their contacts: who was called and how it went. */
  contact_id?: string | null;
  contact_name?: string | null;
  outcome?: string | null;
  transcript?: TranscriptLine[];
}

export interface Schedule {
  id: string;
  agent_id: string;
  type: "call" | "reminder";
  when: string;
  local_when: string;
  text: string;
  repeat: "none" | "daily" | "weekdays" | "weekly";
  status: "pending" | "done" | "cancelled";
  /** The morning call: a briefing is written just before it rings. */
  briefing?: boolean;
  /** A message call: the agent phones this contact and passes `text` on. */
  contact_id?: string | null;
  contact_name?: string | null;
}

export interface AppNotification {
  id: string;
  kind: "recap" | "reminder" | "task" | "call" | "alert" | "nudge";
  title: string;
  body: string;
  created_at: string;
  read: boolean;
  /** Where tapping it goes, the same path its push opens; null for recaps and reminders (the text is the message). */
  url?: string | null;
}

export interface TaskStep {
  n: number;
  action: string;
  detail: string;
  at: string;
}

export interface Task {
  id: string;
  agent_id: string;
  goal: string;
  constraints: string | null;
  status: "queued" | "running" | "needs_confirmation" | "done" | "failed" | "cancelled";
  steps: TaskStep[];
  /** Waiting on them: an OK to go ahead ("confirm") or an answer to a question ("question"). */
  confirmation: { question: string; kind?: "confirm" | "question" } | null;
  result: string | null;
  /** The finished answer, laid out: the short answer, the options found, and what to keep in mind. */
  report: TaskReport | null;
  credits: number;
  url: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskReport {
  summary: string;
  items: { title: string; detail: string; price: string; link: string }[];
  notes: string[];
  /** The agent's suggested watch on what it found: offered as "Keep an eye on this". */
  watch?: WatchOffer;
}

/** What to watch and how: one of product (its price across shops), url (one page) or query (a web search). */
export interface WatchOffer {
  what: string;
  condition: string;
  product?: string;
  url?: string;
  query?: string;
}

/** Something an agent keeps an eye on until a condition is met. GET /v1/watches. */
export interface Watch {
  id: string;
  what: string;
  condition: string;
  method: "page" | "price" | "search" | "site";
  /** The URL, product, search query, or the site watched for downtime. */
  target: string;
  every_minutes: number;
  alert: "notify" | "call";
  once: boolean;
  urgent: boolean;
  status: "active" | "paused" | "done" | "error";
  /** What it says now, in a line. */
  current: string | null;
  met: boolean;
  last_error: string | null;
  checks: number;
  alerts: number;
  agent_id: string | null;
  last_checked_at: string | null;
  next_check_at: string | null;
  last_alert_at: string | null;
  expires_at: string;
  created_at: string;
  /** Site watches with a restart link: its host only (the link itself is never sent back). */
  restart_hook_host?: string | null;
  /** Site watches: when the current outage started. */
  down_since?: string | null;
}

export interface WatchList {
  items: Watch[];
  /** Active and paused watches the plan allows. */
  max: number;
}

export interface Highlights {
  calls_this_week: number;
  minutes_this_week: number;
  memories: number;
  next_schedule: Schedule | null;
  streak_days: number;
}

export interface Billing {
  plan: PlanId;
  plan_status: User["plan_status"];
  interval: "month" | "year" | null;
  renews_at: string | null;
  /** Set when the plan is cancelled and ends at this date (or when a gift ends). */
  cancel_at: string | null;
  /** A plan given by Callio: nothing to pay or cancel; it ends at cancel_at. */
  gift?: boolean;
  credits: User["credits"];
  ledger: { delta: number; bucket: "plan" | "topup"; reason: string; created_at: string }[];
}

export interface CallStart {
  call_id: string;
  max_seconds: number;
  user: User;
  agent: UserAgent;
  memory: {
    facts: string[];
    recent_calls: { when: string; summary: string }[];
    /** The last few chat messages with this agent (last 3 days), oldest first. */
    recent_chat?: { who: "you" | "agent"; text: string; when: string }[];
  };
  briefing?: Briefing | null;
  /** The note they tapped to open this call. */
  nudge?: Nudge | null;
  sources?: { name: string; kind: ConnectorKind; status: Connector["status"] }[];
  /** Apps they connected (Gmail, Outlook, Notion, Todoist) and what the agent can do in each. */
  apps?: AgentApp[];
  /** People the agent can phone with a message. */
  contacts?: { name: string; opted_out: boolean }[];
  /** Signs the browser's upload of this call's recording (POST /v1/recordings/{call_id}). */
  recording_token?: string;
  /** The agent's own inner life and what it shares with them, as a ready prompt block ("" = nothing yet). */
  character?: string;
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  language: string | null;
  notes: string | null;
  opted_out: boolean;
  opted_out_at: string | null;
  /** What a minute of calling this number costs, from what the phone network charges to reach it. */
  credits_per_minute: number;
  created_at: string;
}

/** Their own phone: verified number, missed-call fallback, and whether phone calls are available at all. */
export interface PhoneSettings {
  number: string | null;
  verified_at: string | null;
  fallback: boolean;
  /** A number waiting for its code. */
  pending: string | null;
  available: boolean;
  plan_allows: boolean;
  /** The number Callio calls from. */
  caller_id: string | null;
  /** Credits a minute when Callio rings their own number. */
  credits_per_minute: number | null;
}

export interface ChatMessage {
  id: string;
  who: "you" | "agent";
  text: string;
  /** Tools the agent ran on the way to this reply. */
  tools: { name: string; args: Record<string, unknown>; ok: boolean }[];
  created_at: string;
  /** The other side's emoji on this message. */
  reaction?: string | null;
  /** Only a reaction (the text is the emoji): hidden, the emoji shows on the other message. */
  silent?: boolean;
  /** They said it instead of typing: how long, in seconds. */
  voice?: number | null;
  /** Pictures they sent with it: /chat-images/<id>. */
  images?: { id: string; width: number; height: number }[];
  /** Set when the agent wrote it on its own, and what they said about it, if they did. */
  note?: { id: string; useful: boolean | null } | null;
}

/** One chat (a topic) with an agent. The agent and its memory are shared by all of them. */
export interface ChatThread {
  id: string;
  agent_id: string;
  /** Null until the first reply names it. */
  title: string | null;
  created_at: string;
  last_message_at: string;
}

/** What the backend sends /api/internal/live-config to set up a phone call (or a text chat). */
export type PhoneCallSetup =
  | { kind: "user"; channel: "phone"; inbound: boolean; purpose: string | null; start: CallStart }
  /** Not a call: the backend asks for the same agent's instructions and tools for a text chat. */
  | { kind: "chat"; start: Pick<CallStart, "user" | "agent" | "memory" | "sources" | "apps" | "contacts" | "character"> }
  | {
      kind: "contact";
      /** "spitch": Spitch speaks and hears, a text model writes the words (Yoruba, Igbo, Hausa). */
      route?: "gemini" | "spitch";
      user: Pick<User, "name" | "nickname" | "pronouns" | "about" | "languages" | "timezone" | "locale">;
      agent: UserAgent;
      contact: Pick<Contact, "name" | "language" | "notes">;
      message: string;
      max_seconds: number;
      attempt: number;
    }
  /** A phone errand (Pro): the agent rings a business for them. Only the goal and what it may share. */
  | {
      kind: "errand";
      route?: "gemini";
      user: Pick<User, "name" | "nickname" | "pronouns" | "languages" | "timezone" | "locale">;
      agent: UserAgent;
      errand: { business: string; goal: string; details: string };
      max_seconds: number;
    };

export type AppSlug = "gmail" | "outlook" | "notion" | "todoist";

/** An app agents can use, on the Connected apps page (GET /v1/apps). */
export interface ConnectedApp {
  app: AppSlug;
  name: string;
  /** False: the server isn't set up for it yet, so it shows as coming soon. */
  available: boolean;
  connected: boolean;
  needs_reconnect: boolean;
  account: string | null;
  /** Agents may change things there (send, add, tick off). Off until switched on. */
  can_write: boolean;
  /** Needs a bigger plan to connect or use (Free covers one app). */
  locked?: boolean;
  /** Needs a paid plan to let agents change things. */
  changes_locked?: boolean;
  /** Mail apps: agents look at new mail on their own. Null for the others. */
  watching?: boolean | null;
  watching_locked?: boolean | null;
  connected_at: string | null;
}

/** What agents keep in mind for them between conversations (GET /v1/companion). */
export interface Companion {
  loops: {
    id: string;
    kind: "plan" | "waiting" | "promise" | "goal";
    what: string;
    missing: string | null;
    due_at: string | null;
    created_at: string;
  }[];
  stop: string[];
  want: string[];
  inbox: string[];
}

/** The same app as the agent sees it. */
export interface AgentApp {
  app: AppSlug;
  name: string;
  does: string;
  status: "ok" | "needs_reconnect";
  can_write: boolean;
  actions: { name: string; inputs: string; what: string; changes: boolean }[];
  /** What it read back to them in this chat a moment ago, waiting for their yes. */
  waiting?: { confirm: string; will: string; exactly: Record<string, unknown> } | null;
}

export type ConnectorKind = "analytix" | "dokploy" | "website" | "mcp";

export interface SiteCheck {
  url: string;
  up: boolean;
  code?: number;
  ms?: number;
  slow?: boolean;
  error?: string;
}

export interface Connector {
  id: string;
  kind: ConnectorKind;
  name: string;
  url: string | null;
  urls: string[] | null;
  has_secret: boolean;
  in_briefing: boolean;
  alerts: "off" | "notify" | "call";
  status: "ok" | "error" | "unknown";
  summary: string | null;
  last_checked_at: string | null;
  last_error: string | null;
  created_at: string;
  tools?: { name: string; description: string; read_only: boolean; allowed: boolean }[];
  sites?: SiteCheck[];
}

export type NudgeLevel = "off" | "normal" | "more";

/** A note an agent sent on its own: something it found, a follow-up, a question, or a check-in. */
export interface Nudge {
  id: string;
  agent_id: string | null;
  kind: "news" | "followup" | "question" | "checkin" | "birthday" | "holiday" | "prep" | "note";
  text: string;
  /** What the agent found, for the call the note opens. */
  facts: string | null;
  created_at: string;
  /** What they said about it, if they did. */
  useful?: boolean | null;
}

export interface BriefingItem {
  topic: "sites" | "servers" | "day" | "news" | "weather" | "other";
  level: "act" | "watch" | "info";
  say: string;
  detail: string;
}

export interface Briefing {
  id: string;
  created_at: string;
  opening: string;
  all_clear: boolean;
  items: BriefingItem[];
  unreachable: string[];
  sources: Record<string, string>;
}

export interface MorningCall {
  enabled: boolean;
  agent_id: string | null;
  time: string;
  repeat: "daily" | "weekdays";
  next_at: string | null;
  schedule_id: string | null;
  prefs: { calendar: boolean; weather: boolean; news: boolean };
  topics: string[];
}

/** GET /v1/agents/{id}/character: the agent's own small life, and what it shares with them. */
export interface AgentCharacter {
  inner_life: { interests: string[]; opinions: string[]; lately: string | null; refreshed_at: string | null } | null;
  milestones: { key: string; title: string; at: string }[];
  jokes: { id: string; text: string; at: string }[];
}
