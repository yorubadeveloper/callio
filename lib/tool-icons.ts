import {
  ArrowsLeftRight, Bell, BellSlash, Brain, Browser, CalendarBlank, CalendarPlus, ChatTeardropText, CheckCircle, CloudSun,
  Eraser, Eye, EyeSlash, Hourglass, ListChecks, MagnifyingGlass, Newspaper, PhoneOutgoing, Plugs, Pulse, SoccerBall, SquaresFour, XCircle,
  type Icon,
  type IconProps,
} from "@phosphor-icons/react";
import { createElement } from "react";

/** The icon beside "what the agent did" in a chat, one per tool (lib/agents/tools.ts has the words). */
const ICONS: Record<string, Icon> = {
  remember: Brain,
  forget: Eraser,
  schedule_call: CalendarPlus,
  set_reminder: Bell,
  list_upcoming: ListChecks,
  cancel_upcoming: XCircle,
  get_calendar_events: CalendarBlank,
  create_calendar_event: CalendarPlus,
  move_calendar_event: ArrowsLeftRight,
  get_weather: CloudSun,
  web_search: MagnifyingGlass,
  start_computer_task: Browser,
  get_task_status: Hourglass,
  answer_task: ChatTeardropText,
  get_briefing: Newspaper,
  check_sources: Pulse,
  use_connector_tool: Plugs,
  use_app: SquaresFour,
  notes_settings: Bell,
  call_contact: PhoneOutgoing,
  follow_team: SoccerBall,
  unfollow_team: BellSlash,
  list_follows: SoccerBall,
  watch: Eye,
  list_watches: Eye,
  stop_watch: EyeSlash,
};

/** The tool's icon as an element (an element, not a component picked in render). */
export const toolGlyph = (name: string, props: IconProps) => createElement(ICONS[name] ?? CheckCircle, props);
