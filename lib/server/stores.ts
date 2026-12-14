import "server-only";
import { DEFAULT_AVAILABILITY, type StoreAvailability } from "@/lib/stores";

/** Which store listings are live. Both are, so this no longer asks Apple's lookup API. */
export async function storeAvailability(): Promise<StoreAvailability> {
  return DEFAULT_AVAILABILITY;
}
