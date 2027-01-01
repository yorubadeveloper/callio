// Crash reports to our own backend (POST /v1/crashes, shown in Admin): what broke and where. Nothing about who it
// happened to. Only signed-in pages can send one; elsewhere the request is refused and dropped.
import { ApiError } from "./api";

// Not ours, or nothing anyone can fix: lost connections, browser extensions, a tab left open over a new version.
const NOISE = /ResizeObserver loop|^Script error|Failed to fetch|Load failed|NetworkError|AbortError|ChunkLoadError|Loading chunk|dynamically imported module|extension:\/\/|NEXT_(REDIRECT|NOT_FOUND)/i;
const MAX = 5; // per page load
const seen = new Set<string>();

/** The page without ids: /chat/[id]. */
const page = () => location.pathname.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "/[id]").slice(0, 200);

export function reportCrash(error: unknown, fatal = false) {
  if (process.env.NODE_ENV !== "production" || error instanceof ApiError || !(error instanceof Error)) return;
  const message = `${error.name}: ${error.message}`.slice(0, 2000);
  if (NOISE.test(message) || NOISE.test(error.stack ?? "") || seen.has(message) || seen.size >= MAX) return;
  seen.add(message);
  void fetch("/api/v1/crashes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ platform: "web", message, stack: error.stack?.slice(0, 20_000), screen: page(), fatal }),
    keepalive: true,
  }).catch(() => undefined);
}
