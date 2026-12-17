import type { AppNotification } from "@/lib/types";

// Where a notification row opens: its own url (the same path its push opens), else the closest place for its kind.
// Recaps and reminders have no url; their text is the whole message, so callers show it in a sheet instead.

const WATCHY = /watch|monitor|price|restock|back up|is down|went down|back to normal|something'?s wrong/i;

export function notificationHref(
  n: Pick<AppNotification, "kind" | "title" | "body" | "url" | "created_at">,
  now = Date.now(),
): string | null {
  // An agent's note opens on the call screen, but only for 2 days (then the note itself is gone): show the text.
  if (n.url?.includes("?nudge=") && now - Date.parse(n.created_at) > 47 * 3_600_000) return null;
  if (n.url) return n.url.startsWith("/app/watches") ? "/app/routines" : n.url;
  switch (n.kind) {
    case "task":
      return "/app/tasks";
    case "call":
      return "/app/calls";
    case "alert":
      return WATCHY.test(`${n.title} ${n.body}`) ? "/app/routines" : "/app/connections";
    case "nudge":
      return "/app/recents";
    default:
      return null;
  }
}
