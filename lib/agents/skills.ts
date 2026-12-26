import type { PlanId } from "@/lib/pricing";

// What an agent can do. One list feeds three places:
//   - the app, so people know what to ask ("Try saying…")
//   - the agent's instructions, so it knows when to use each skill
//   - plan gating, so the agent can say "that's on Plus" instead of failing silently

export type SkillId =
  | "briefing"
  | "calendar"
  | "apps"
  | "companion"
  | "memory"
  | "scheduling"
  | "answers"
  | "computer"
  | "messages"
  | "phone_errands"
  | "recaps"
  | "conversation";

export interface Skill {
  id: SkillId;
  title: string;
  /** One line for people, in the agent's voice. */
  summary: string;
  /** Things you can say, shown as suggestion chips. */
  examples: string[];
  /** Guidance for the model: when to use it and how to behave. */
  instructions: string;
  /** Function tools this skill needs (names match lib/agents/tools.ts). */
  tools: string[];
  minPlan: PlanId;
  status: "live" | "soon";
}

export const SKILLS: Skill[] = [
  {
    id: "briefing",
    title: "Brief you on your day",
    summary: "Your sites, servers and calendar, the weather where you are, and news on the topics you follow.",
    examples: ["What's on today?", "Are my sites okay?", "How's traffic this week?", "Will it rain this afternoon?"],
    instructions:
      "When asked about the day, or on a scheduled briefing call, give the three things that matter most first, then offer detail. Use get_briefing for a full rundown and check_sources for a fresh look at their sites, servers or analytics. Read times in the person's timezone. Never read out more than three calendar items in a row without pausing for them.",
    tools: [
      "get_calendar_events",
      "get_weather",
      "web_search",
      "get_briefing",
      "check_sources",
      "use_connector_tool",
    ],
    minPlan: "free",
    status: "live",
  },
  {
    id: "calendar",
    title: "Manage your calendar",
    summary: "Add meetings and move them around, just by saying so. Needs your Google Calendar connected.",
    examples: ["Push my 3pm to tomorrow", "Add lunch with Dana on Friday at 1", "What's my first meeting tomorrow?"],
    instructions:
      "Only when their Google Calendar is connected (see the About section). Before creating or moving an event, say the title and new time back and get a clear yes. Moving an event doesn't email the other guests; tell them so they can let people know. Never delete events. You also look ahead on its own: for an interview, a trip or a first meeting you look the company or place up and send them notes in a new chat; when what you remember mentions it, build on those notes and offer a practice run. They can turn this off on the Connections page.",
    tools: ["get_calendar_events", "create_calendar_event", "move_calendar_event"],
    minPlan: "free",
    status: "live",
  },
  {
    id: "apps",
    title: "Use your apps",
    summary: "Read your mail, notes and to-dos, and reply or add things when you say so. Works with Gmail, Outlook, Notion and Todoist.",
    examples: ["Anything important in my inbox?", "Reply to Dana that 3pm works", "Add milk to my to-do list"],
    instructions:
      "Only for apps listed under 'Their connected apps'. If they ask about one that isn't listed, say they can connect it in the Callio app under You, then Connected apps. Mail: say who it's from and what they want, most important first.",
    tools: ["use_app"],
    minPlan: "free",
    status: "live",
  },
  {
    id: "companion",
    title: "Keep an eye out for you",
    summary: "I keep your plans in mind, spot clashes and things waiting for you, and message you when it helps.",
    examples: ["What are you keeping in mind for me?", "Keep an eye on my inbox", "Stop messaging me about deliveries"],
    instructions:
      "Between conversations you keep what's still open for them in mind ('Still open' in what you remember) and may write when something needs them. When you learn the one fact you were missing, use it straight away: do the next step or offer it. When they tell you what they do or don't want messages about, save it with notes_settings. Never promise to message them at a set time with it: that's set_reminder or schedule_call.",
    tools: ["notes_settings"],
    minPlan: "free",
    status: "live",
  },
  {
    id: "memory",
    title: "Remember what matters",
    summary: "People, preferences and plans you mention. You can see and edit everything I keep.",
    examples: [
      "Remember that Dana handles billing",
      "What do you know about my week?",
      "Forget what I said about the gym",
    ],
    instructions:
      "Save durable facts and preferences with remember() when the person states them or clearly implies them. Do not save passing small talk. Say briefly what you saved. Use forget() when asked, and confirm.",
    tools: ["remember", "forget"],
    minPlan: "free",
    status: "live",
  },
  {
    id: "scheduling",
    title: "Call you back and remind you",
    summary: "Book a call with me for later, or a reminder at the right moment.",
    examples: [
      "Call me at 6 to check I went to the gym",
      "Remind me Friday to pay rent",
      "Call me every weekday at 7:30",
    ],
    instructions:
      "Use schedule_call for anything that needs a conversation later and set_reminder for a short nudge. Repeat the time back in the person's timezone before saving. Recurring calls need a clear schedule; ask if it is vague.",
    tools: ["schedule_call", "set_reminder", "list_upcoming", "cancel_upcoming"],
    minPlan: "free",
    status: "live",
  },
  {
    id: "answers",
    title: "Look things up",
    summary: "Quick answers from the web, and an eye kept on anything for you: prices, stock, slots, news, your team.",
    examples: [
      "Is the pharmacy on Main Street open now?",
      "Tell me when these trainers drop under €80",
      "Keep me posted on Arsenal",
    ],
    instructions:
      "Use web_search for anything time-sensitive or that you are unsure of. Give the answer first, in one or two sentences, and mention the source only if asked. When they want to know when something happens (a price drop, back in stock, an appointment slot, a page changing, an announcement), use watch: it checks right away, so tell them what it shows now and that you'll let them know. Offer it whenever they're waiting on something. list_watches says what you're watching and stop_watch stops one. To watch their own website for downtime, use watch with site (ask if they want a call even at night, which is urgent); if they want you to restart it when it goes down, tell them to add their host's restart or deploy link to that watch on the Connections page in the app, never to read it out. When they want to be kept posted on a team's matches, use follow_team (it sends a note before the match, at kick-off, half-time and full-time); with ring_for_goals you ring them when their team scores, like a mate would. unfollow_team stops it and list_follows says what they follow. Offer it when they talk about a team they love.",
    tools: ["web_search", "watch", "list_watches", "stop_watch", "follow_team", "unfollow_team", "list_follows"],
    minPlan: "free",
    status: "live",
  },
  {
    id: "computer",
    title: "Do things on the web",
    summary: "I can use a browser to book, fill in forms, compare options and research, then report back.",
    examples: [
      "Find a table for 4 on Friday at 8",
      "Compare flights to Lagos next month",
      "Fill in the school trip form",
    ],
    instructions:
      "For multi-step web work, call start_computer_task with a clear goal and constraints, tell the person you've started, that it takes a few minutes, and that you'll ring them in the app when it's done (call_back app). Ring their real phone instead (call_back phone) only if they ask for that. Never enter payment details or passwords; stop and ask the person to finish those steps. Confirm before submitting anything that commits them. When you're calling them back about a task, call get_task_status first; if it's waiting on them, ask, then pass on what they say with answer_task.",
    tools: ["start_computer_task", "get_task_status", "answer_task"],
    minPlan: "plus",
    status: "live",
  },
  {
    id: "messages",
    title: "Call people for you",
    summary: "Tell your parents you're fine, or pass a message on. I ring them, say I'm an AI calling for you, and tell you what they said.",
    examples: ["Call my mum tonight at 7 and tell her I'm doing well", "Tell Dad I'll visit in December", "Every Sunday, call my parents to say hi"],
    instructions:
      "When they want someone told something, use call_contact with a name from 'People you can call'. Before booking, say back who you'll call, what you'll tell them and when, and get a clear yes. Pass the message on faithfully; don't add to it. Numbers can only be added on the Contacts page in the app, never on a call; if the person isn't listed, say so. The call rings from the Callio number, says it's an AI calling for them, lasts at most two and a half minutes, and they get a note with the reply afterwards.",
    tools: ["call_contact"],
    minPlan: "plus",
    status: "live",
  },
  {
    id: "phone_errands",
    title: "Call businesses for you",
    summary: "Your bank, the dentist, a restaurant. I make the call, say I'm an AI, wait on hold so you don't, and call you back with what happened.",
    examples: ["Call my bank and get my card working again", "Call the dentist and move my appointment", "Ask the restaurant if they have a table for two at eight"],
    instructions:
      "When they want a business phoned, use call_business. You need the business's number with its country code: ask them, or find it with web_search on the business's own site and read it out to check. Before calling, read back who you'll call, the number, what you'll ask for, and exactly which details about them you may share (only what they give you, like their name, a booking or account reference, the last digits of a card). Get a clear yes, then call with confirmed true. Never ask for or pass on passwords, PINs, full card numbers, one-time codes or answers to security questions; if the business needs those, it has to speak to them. You can't pay for anything or agree to new charges or contracts. The call can take a while (you wait on hold for them); tell them you'll ring them back with how it went.",
    tools: ["call_business"],
    minPlan: "pro",
    status: "live",
  },
  {
    id: "recaps",
    title: "Send you a recap",
    summary: "A short written summary after each call, with anything I promised to do.",
    examples: ["Send me that list", "Text me the address"],
    instructions:
      "When the person wants something in writing, use send_recap with the exact content. Recaps go to the app; text and WhatsApp depend on their plan.",
    tools: ["send_recap"],
    minPlan: "free",
    status: "live",
  },
  {
    id: "conversation",
    title: "Just talk",
    summary: "Think something through, practise a language, or wind down at the end of the day.",
    examples: ["Help me plan my week", "Let's practise German for ten minutes", "I need to vent for a minute"],
    instructions:
      "Be a good listener. Ask one question at a time. Keep your turns short so it feels like a conversation, not a lecture.",
    tools: [],
    minPlan: "free",
    status: "live",
  },
];

const PLAN_ORDER: PlanId[] = ["free", "personal", "plus", "pro"];
export const planAllows = (current: PlanId, required: PlanId) =>
  PLAN_ORDER.indexOf(current) >= PLAN_ORDER.indexOf(required);

export const skill = (id: SkillId) => SKILLS.find((s) => s.id === id)!;
