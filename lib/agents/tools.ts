import { Behavior, FunctionResponseScheduling, type FunctionDeclaration, type Tool } from "@google/genai";
import type { PlanId } from "@/lib/pricing";
import type { CallAction } from "@/lib/call/types";
import { planAllows, SKILLS } from "./skills";
import { tr } from "@/lib/i18n";

// Function tools the agent can call mid-conversation. Each one carries how the
// call screen should describe it and how its result re-enters the conversation:
//   BLOCKING      the agent needs the answer before it can reply (calendar, weather)
//   NON_BLOCKING  the agent keeps talking while it runs (memory, long tasks)

interface ToolMeta {
  declaration: FunctionDeclaration;
  kind: CallAction["kind"];
  /** Label for the call screen while it runs, from the call's arguments. */
  label: (args: Record<string, unknown>) => string;
  /** Label once it's done, for chat history. Defaults to `label`. */
  done?: (args: Record<string, unknown>) => string;
  /** When the result is handed back to the model. */
  scheduling: FunctionResponseScheduling;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const appName = (v: unknown) => (str(v) ? str(v)[0].toUpperCase() + str(v).slice(1) : "your apps");

export const TOOLS: Record<string, ToolMeta> = {
  remember: {
    kind: "memory",
    label: (a) => tr("Remembered: {0}", str(a.fact)),
    scheduling: FunctionResponseScheduling.SILENT,
    declaration: {
      name: "remember",
      description: "Save a durable fact or preference about the person for future calls.",
      behavior: Behavior.NON_BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { fact: { type: "string", description: "One short sentence, in the third person." } },
        required: ["fact"],
      },
    },
  },
  forget: {
    kind: "memory",
    label: (a) => tr("Forgot: {0}", str(a.about)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "forget",
      description: "Delete remembered facts that match what the person asked you to forget.",
      behavior: Behavior.NON_BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { about: { type: "string", description: "What to forget, in a few words." } },
        required: ["about"],
      },
    },
  },
  schedule_call: {
    kind: "schedule",
    label: (a) => tr("Scheduling a call: {0}", str(a.purpose)),
    done: (a) => tr("Scheduled a call: {0}", str(a.purpose)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "schedule_call",
      description: "Book a future call from you to the person. Confirm the time out loud first.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          when: {
            type: "string",
            description: "ISO 8601 local date-time in the person's timezone, e.g. 2026-10-21T18:00.",
          },
          purpose: { type: "string", description: "What the call is for, in a few words." },
          repeat: {
            type: "string",
            enum: ["none", "daily", "weekdays", "weekly"],
            description: "How often it repeats.",
          },
        },
        required: ["when", "purpose"],
      },
    },
  },
  set_reminder: {
    kind: "schedule",
    label: (a) => tr("Reminder: {0}", str(a.text)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "set_reminder",
      description: "Set a short written reminder that pops up at a time. Use schedule_call if it needs a conversation.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          when: { type: "string", description: "ISO 8601 local date-time in the person's timezone." },
          text: { type: "string" },
        },
        required: ["when", "text"],
      },
    },
  },
  list_upcoming: {
    kind: "schedule",
    label: () => tr("Checking what's coming up"),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "list_upcoming",
      description: "List scheduled calls and reminders.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: { type: "object", properties: {} },
    },
  },
  cancel_upcoming: {
    kind: "schedule",
    label: (a) => tr("Cancelling: {0}", str(a.what)),
    done: (a) => tr("Cancelled: {0}", str(a.what)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "cancel_upcoming",
      description: "Cancel a scheduled call or reminder that matches the description.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { what: { type: "string" } },
        required: ["what"],
      },
    },
  },
  get_calendar_events: {
    kind: "calendar",
    label: () => tr("Checking your calendar"),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "get_calendar_events",
      description: "Get the person's calendar events for a day.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          date: { type: "string", description: "YYYY-MM-DD in the person's timezone. Defaults to today." },
        },
      },
    },
  },
  create_calendar_event: {
    kind: "calendar",
    label: (a) => tr("Adding to your calendar: {0}", str(a.title)),
    done: (a) => tr("Added to your calendar: {0}", str(a.title)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "create_calendar_event",
      description: "Add an event to the person's Google Calendar. Confirm title and time out loud first.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          title: { type: "string" },
          start: {
            type: "string",
            description: "Local ISO date-time in the person's timezone, e.g. 2026-10-23T13:00.",
          },
          end: { type: "string", description: "Local ISO date-time. Defaults to 30 minutes after start." },
          description: { type: "string" },
        },
        required: ["title", "start"],
      },
    },
  },
  move_calendar_event: {
    kind: "calendar",
    label: (a) => tr("Moving {0}", str(a.query) || tr("your event")),
    done: (a) => tr("Moved {0}", str(a.query) || tr("your event")),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "move_calendar_event",
      description:
        "Move an existing event to a new time, keeping its length. Pass event_id from get_calendar_events, or a short query like 'call with Dana'. Confirm first.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          event_id: { type: "string" },
          query: { type: "string", description: "Words from the event title, if you don't have the id." },
          new_start: { type: "string", description: "Local ISO date-time in the person's timezone." },
          new_end: { type: "string", description: "Local ISO date-time. Defaults to keeping the same length." },
        },
        required: ["new_start"],
      },
    },
  },
  get_weather: {
    kind: "search",
    label: (a) => a.place ? tr("Checking the weather in {0}", str(a.place)) : tr("Checking the weather"),
    done: (a) => a.place ? tr("Checked the weather in {0}", str(a.place)) : tr("Checked the weather"),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "get_weather",
      description: "Weather now and the forecast for a place. Always this for weather, never web_search.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { place: { type: "string", description: "City name. Defaults to where the person lives." } },
      },
    },
  },
  web_search: {
    kind: "search",
    label: (a) => tr("Looking up {0}", str(a.query)),
    done: (a) => tr("Looked up {0}", str(a.query)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "web_search",
      description:
        "Search the web for anything current or that you're unsure of: scores, news, opening hours, prices, facts. Returns a short answer to say in your own words.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { query: { type: "string", description: "The question, complete enough to search on its own." } },
        required: ["query"],
      },
    },
  },
  start_computer_task: {
    kind: "task",
    label: (a) => tr("Working on: {0}", str(a.goal)),
    done: (a) => tr("Started: {0}", str(a.goal)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "start_computer_task",
      description:
        "Start a task in a web browser for the person, e.g. finding and booking a table, filling a form, comparing prices. Runs in the background for a few minutes. When it's done, or if it needs them, you call them back.",
      behavior: Behavior.NON_BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          goal: { type: "string", description: "What done looks like, in one sentence." },
          constraints: { type: "string", description: "Budget, times, names, anything that must be respected." },
          call_back: {
            type: "string",
            enum: ["app", "phone", "none"],
            description:
              "How to reach them when it's done or has a question. app (default): ring their Callio app. phone: ring their real phone, only if they asked for that. none: they'll check the app themselves.",
          },
        },
        required: ["goal"],
      },
    },
  },
  get_task_status: {
    kind: "task",
    label: () => tr("Checking on the task"),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "get_task_status",
      description:
        "How a browser task is going: its status, its report when done (summary, options with prices, notes), and waiting_for when it needs the person.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { task_id: { type: "string" } },
        required: ["task_id"],
      },
    },
  },
  answer_task: {
    kind: "task",
    label: () => tr("Passing on your answer"),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "answer_task",
      description:
        "Pass the person's reply to a browser task that's waiting on them: their answer to its question, or approve true/false for an OK to go ahead.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          task_id: { type: "string" },
          answer: { type: "string", description: "Their answer, in their words, when the task asked a question." },
          approve: { type: "boolean", description: "For an OK to go ahead: whether they agreed." },
        },
        required: ["task_id"],
      },
    },
  },
  send_recap: {
    kind: "recap",
    label: () => tr("Sending you a written recap"),
    scheduling: FunctionResponseScheduling.SILENT,
    declaration: {
      name: "send_recap",
      description: "Send the person something in writing: a list, an address, a summary.",
      behavior: Behavior.NON_BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { content: { type: "string" } },
        required: ["content"],
      },
    },
  },
  get_briefing: {
    kind: "search",
    label: () => tr("Putting your briefing together"),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "get_briefing",
      description:
        "Today's briefing: their sites, servers and analytics, calendar, weather and news, ranked by what matters. Use when they ask how things are, what they missed, or for their morning briefing. Never call it before you've greeted them, and never wait on it in silence: it runs in the background (up to half a minute when none was prepared), so say you're pulling it up and keep talking with them until it arrives.",
      behavior: Behavior.NON_BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { fresh: { type: "boolean", description: "True to ignore the one prepared earlier today." } },
      },
    },
  },
  check_sources: {
    kind: "search",
    label: (a) => (a.source ? tr("Checking {0}", str(a.source)) : tr("Checking your sites and servers")),
    done: (a) => (a.source ? tr("Checked {0}", str(a.source)) : tr("Checked your sites and servers")),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "check_sources",
      description:
        "A fresh look at their connected sources right now: whether sites are up, which apps or deploys failed on their servers, and recent traffic from Analytix. Always use this instead of memory for anything about how these are doing.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          source: {
            type: "string",
            description: 'A connection\'s name or what it covers ("my sites", "servers", "analytics"). Empty for all.',
          },
        },
      },
    },
  },
  use_connector_tool: {
    kind: "search",
    label: (a) => (a.tool ? tr("Asking {0}", str(a.connector)) : tr("Looking at what {0} can do", str(a.connector))),
    done: (a) => (a.tool ? tr("Asked {0}", str(a.connector)) : tr("Looked at what {0} can do", str(a.connector))),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "use_connector_tool",
      description:
        "Ask Analytix or a custom connector something. Call it first with just `connector` to see its tools and their inputs, then with `tool` and `arguments`. Tools marked as changing things need a clear yes from them first.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          connector: { type: "string", description: "The connection's name, e.g. Analytix." },
          tool: { type: "string", description: "A tool name from the list. Leave out to list tools." },
          arguments: { type: "object", description: "The tool's inputs, matching its input schema." },
        },
        required: ["connector"],
      },
    },
  },
  use_app: {
    kind: "search",
    label: (a) => (a.confirm ? tr("Finishing up in {0}", appName(a.app)) : tr("Looking in {0}", appName(a.app))),
    done: (a) => (a.confirm ? tr("Done in {0}", appName(a.app)) : tr("Used {0}", appName(a.app))),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "use_app",
      description:
        "Use one of their connected apps: Gmail, Outlook, Notion or Todoist. The actions and inputs for each are under 'Their connected apps'. Sending and inviting return a confirm id first: read it back, wait for their yes, then call again with just `app` and `confirm`.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          app: { type: "string", enum: ["gmail", "outlook", "notion", "todoist"] },
          action: { type: "string", description: "An action name from the app's list." },
          arguments: { type: "object", description: "The action's inputs by name." },
          confirm: { type: "string", description: "The confirm id, only after they said yes to what you read back." },
        },
        required: ["app"],
      },
    },
  },
  notes_settings: {
    kind: "other",
    label: () => tr("Updating what I message you about"),
    done: (a) =>
      a.stop ? `Won't message about ${str(a.stop)}` : a.want ? `Will look out for ${str(a.want)}` : "Updated what I message you about",
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "notes_settings",
      description:
        "What you write to them about on your own. Use it when they say they don't want to hear about something, want more of it, want fewer or more messages, or want you to keep an eye on their inbox (or stop). Without arguments: how it's set and what you're keeping in mind.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          stop: { type: "string", description: "One thing they don't want messages about, in their words." },
          want: { type: "string", description: "One thing they'd like to hear about." },
          level: { type: "string", enum: ["off", "normal", "more"] },
          watch_inbox: { type: "boolean", description: "Look at new mail on your own. Only when they clearly ask for it." },
        },
      },
    },
  },
  call_contact: {
    kind: "schedule",
    label: (a) => tr("Booking a call to {0}", str(a.contact)),
    done: (a) => tr("Booked a call to {0}", str(a.contact)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "call_contact",
      description:
        "Book a real phone call to one of their contacts that passes a message on, now or at a time. Say back who, what and when, and get a yes first.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          contact: { type: "string", description: "A name from 'People you can call', e.g. Mum." },
          message: {
            type: "string",
            description:
              "What to tell them, in the person's words, e.g. \"I'm doing well and I'll visit in December\".",
          },
          when: {
            type: "string",
            description: "Local ISO date-time in the person's timezone, e.g. 2026-10-21T19:00. Leave out to call now.",
          },
          repeat: { type: "string", enum: ["none", "daily", "weekdays", "weekly"] },
        },
        required: ["contact", "message"],
      },
    },
  },
  call_business: {
    kind: "schedule",
    label: (a) => tr("Calling {0}", str(a.business)),
    done: (a) => tr("Calling {0} now", str(a.business)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "call_business",
      description:
        "Phone a business for the person to get something done: unblock a card, move an appointment, ask about a table. You say you're an AI calling for them, go through the phone menu, wait on hold, and ring them back with how it went. Only after you've read back the business, the number, what you'll ask and which details you may share, and they said yes.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          business: { type: "string", description: "Who to call, e.g. Barclays card services." },
          number: { type: "string", description: "Their phone number with the country code, e.g. +44 345 600 0000." },
          goal: { type: "string", description: "What to get done, in their words, e.g. get my blocked debit card working again." },
          details: {
            type: "string",
            description: "Only the details they said you may share, e.g. name Tee Adeyemi, card ending 4821, booking ref AB12.",
          },
          report: {
            type: "string",
            enum: ["call", "note"],
            description: "call (ring them with how it went, the default) or note.",
          },
          confirmed: { type: "boolean", description: "True only after they said yes to the read-back." },
        },
        required: ["business", "number", "goal", "confirmed"],
      },
    },
  },
  stop_calls: {
    kind: "other",
    label: () => tr("They asked not to be called again"),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "stop_calls",
      description: "The person you called asked not to be called by Callio again. Confirm, then say goodbye.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: { type: "object", properties: {} },
    },
  },
  follow_team: {
    kind: "schedule",
    label: (a) => tr("Following {0}", str(a.team)),
    done: (a) => tr("Following {0}", str(a.team)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "follow_team",
      description:
        "Keep the person posted on a sports team's matches: a note before the match, at kick-off, half-time and full-time (every goal too if they ask, where live scores are available; the result says). Use when they say things like \"keep me posted on Arsenal\". If it returns candidates, ask which one and call again with the country.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          team: { type: "string", description: "The team's name, e.g. Arsenal." },
          country: { type: "string", description: "The team's country, to tell teams with the same name apart." },
          goals: { type: "boolean", description: "True if they also want a note for every goal." },
          ring_for_goals: {
            type: "boolean",
            description: "True if they want you to ring them (a call, not a note) when their team scores, and at full-time.",
          },
        },
        required: ["team"],
      },
    },
  },
  unfollow_team: {
    kind: "schedule",
    label: (a) => tr("Stopping updates on {0}", str(a.team)),
    done: (a) => tr("Stopped updates on {0}", str(a.team)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "unfollow_team",
      description: "Stop match updates for a team they follow.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { team: { type: "string" } },
        required: ["team"],
      },
    },
  },
  list_follows: {
    kind: "schedule",
    label: () => tr("Checking the teams you follow"),
    done: () => tr("Checked the teams you follow"),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "list_follows",
      description: "The teams they get match updates for, with each one's next match.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: { type: "object", properties: {} },
    },
  },
  watch: {
    kind: "schedule",
    label: (a) => tr("Keeping an eye on {0}", str(a.what)),
    done: (a) => tr("Watching {0}", str(a.what)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "watch",
      description:
        "Keep an eye on something for the person and tell them when it happens: a price dropping, something back in stock, an appointment slot opening, a page changing, news being announced, or their own website going down. It checks right away and says what it shows now; tell them that. Give url for a specific page, product for a product's price across shops, query for something to search for, or site for a website to check is up (no condition needed). If it says it can't read a page, try again with query.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: {
          what: { type: "string", description: "What it is, in a few words, e.g. Nike Pegasus 41 men's size 44." },
          condition: {
            type: "string",
            description: "When to tell them, in their words, e.g. under €80, back in stock, any slot before 20 December, any change.",
          },
          url: { type: "string", description: "The page to watch, if there is one." },
          product: { type: "string", description: "A product to watch the price of across shops (brand, model, size)." },
          query: { type: "string", description: "What to search for, for news or anything without one page." },
          site: { type: "string", description: "Their website's address, to tell them if it goes down, e.g. https://myshop.com." },
          every: {
            type: "string",
            enum: ["1m", "2m", "5m", "10m", "15m", "30m", "1h", "3h", "6h", "12h", "day", "week"],
            description: "How often to check. Leave it out for a sensible default.",
          },
          alert: {
            type: "string",
            enum: ["notify", "call"],
            description: "notify (a note) unless they ask to be called.",
          },
          once: { type: "boolean", description: "False to keep telling them each time it changes. Default true." },
          urgent: { type: "boolean", description: "True only if they want it even during their quiet hours." },
        },
        required: ["what"],
      },
    },
  },
  list_watches: {
    kind: "schedule",
    label: () => tr("Checking what I'm keeping an eye on"),
    done: () => tr("Checked what I'm keeping an eye on"),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "list_watches",
      description: "What you're keeping an eye on for them, with what each one shows now.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: { type: "object", properties: {} },
    },
  },
  stop_watch: {
    kind: "schedule",
    label: (a) => tr("Stopping the watch on {0}", str(a.what)),
    done: (a) => tr("Stopped watching {0}", str(a.what)),
    scheduling: FunctionResponseScheduling.WHEN_IDLE,
    declaration: {
      name: "stop_watch",
      description: "Stop keeping an eye on something.",
      behavior: Behavior.BLOCKING,
      parametersJsonSchema: {
        type: "object",
        properties: { what: { type: "string" } },
        required: ["what"],
      },
    },
  },
  end_call: {
    kind: "other",
    label: () => tr("Wrapping up"),
    scheduling: FunctionResponseScheduling.SILENT,
    declaration: {
      name: "end_call",
      description: "Hang up after you've said goodbye and the person has nothing else.",
      behavior: Behavior.NON_BLOCKING,
      parametersJsonSchema: { type: "object", properties: {} },
    },
  },
};

/** On a call to one of their contacts the agent can only end the call or record an opt-out. */
export const CONTACT_CALL_TOOLS: Tool[] = [
  { functionDeclarations: [TOOLS.stop_calls.declaration, TOOLS.end_call.declaration] },
];

/**
 * Spitch message calls: the message is written in the contact's language and spoken before the call connects, so
 * the agent plays it with a tool instead of saying it (no wait for speech, and the wording is the checked one).
 */
export const SPOKEN_MESSAGE_CONTACT_TOOLS: Tool[] = [
  {
    functionDeclarations: [
      {
        name: "deliver_message",
        description:
          "Play the message, already written in their language, in your voice. Call it once you know you're speaking to the right person, instead of saying the message yourself.",
        parametersJsonSchema: { type: "object", properties: {} },
      },
      TOOLS.stop_calls.declaration,
      TOOLS.end_call.declaration,
    ],
  },
];

/** On a call to a business (a phone errand): menu keys, waiting on hold, hanging up. Nothing of the user's. */
export const ERRAND_CALL_TOOLS: Tool[] = [
  {
    functionDeclarations: [
      {
        name: "press_keys",
        description:
          "Press keys on the phone keypad to choose from a phone menu or enter a number they asked for (e.g. 2, or 1#). Only digits, * and #.",
        behavior: Behavior.BLOCKING,
        parametersJsonSchema: {
          type: "object",
          properties: { keys: { type: "string", description: "The keys to press, e.g. 2 or 0#." } },
          required: ["keys"],
        },
      },
      {
        name: "hold_on",
        description:
          "You've been put on hold (music, 'please hold', a queue message). Call this and say nothing: you'll be told the moment a person picks up.",
        behavior: Behavior.BLOCKING,
        parametersJsonSchema: { type: "object", properties: {} },
      },
      TOOLS.end_call.declaration,
    ],
  },
];

/** When each tool's result goes back to the model, for the phone bridge (it runs tools server-side). */
export const TOOL_SCHEDULING: Record<string, FunctionResponseScheduling> = Object.fromEntries(
  Object.entries(TOOLS).map(([name, t]) => [name, t.scheduling]),
);

// Only make sense on a call (backend tools.CALL_ONLY_TOOLS).
const CALL_ONLY = new Set(["end_call", "stop_calls", "send_recap"]);

/** The same tools for a text chat, as plain declarations the backend hands to Gemini (no Live-only fields). */
export function chatTools(plan: PlanId) {
  return toolsForPlan(plan)
    .flatMap((t) => t.functionDeclarations ?? [])
    .filter((d) => !CALL_ONLY.has(d.name!))
    .map(({ name, description, parametersJsonSchema }) => ({ name, description, parametersJsonSchema }))
    .concat(REACT);
}

/** Only in a text chat, and run by the backend's chat itself (services/chat.py). */
const REACT = {
  name: "react",
  description:
    "Put one emoji on the message they just sent. On its own it's your whole reply: use that when their message needs no words. To write as well, put your words in `message`. Not for questions or requests on its own.",
  parametersJsonSchema: {
    type: "object",
    properties: {
      emoji: { type: "string", description: "Exactly one emoji that fits what they said: ❤️ 😂 🎉 👍 😢 😮 🙏 or any other." },
      message: { type: "string", description: "What you write along with it, if anything." },
    },
    required: ["emoji"],
  },
};

/** The Live API tools for a call, limited to what the person's plan includes. */
export function toolsForPlan(plan: PlanId): Tool[] {
  const skills = SKILLS.filter((s) => s.status === "live" && planAllows(plan, s.minPlan));
  const names = new Set(skills.flatMap((s) => s.tools));
  const declarations = Object.values(TOOLS)
    .filter((t) => names.has(t.declaration.name!) || t.declaration.name === "end_call")
    .map((t) => t.declaration);
  // Search goes through web_search, not Live's built-in Google Search: after a built-in search the model starts its
  // reply over (it greets again, and sometimes never answers).
  return [{ functionDeclarations: declarations }];
}
