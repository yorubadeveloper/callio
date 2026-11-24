import "server-only";
import { APPLE_APP_ID, DEFAULT_AVAILABILITY, type StoreAvailability } from "@/lib/stores";

/**
 * Which store listings are live. Apple's lookup API returns no results until the app is published, so the
 * App Store badge appears without a deploy once Apple approves it. Cached for an hour; any failure counts as
 * "not live yet".
 */
export async function storeAvailability(): Promise<StoreAvailability> {
  return { ...DEFAULT_AVAILABILITY, ios: await appStoreLive() };
}

async function appStoreLive(): Promise<boolean> {
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${APPLE_APP_ID}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { resultCount?: number };
    return (data.resultCount ?? 0) > 0;
  } catch {
    return false;
  }
}
