// The native Callio apps. Google Play has been live since 24 Nov 2026. The App Store link turns on by itself once
// Apple publishes the app: lib/server/stores.ts asks Apple's lookup API (cached for an hour).

export const APPLE_APP_ID = "6837322048";

export const STORE_URLS = {
  android: "https://play.google.com/store/apps/details?id=site.callio.app",
  ios: `https://apps.apple.com/app/id${APPLE_APP_ID}`,
} as const;

/** Which store listings are live right now. */
export interface StoreAvailability {
  android: boolean;
  ios: boolean;
}

export const DEFAULT_AVAILABILITY: StoreAvailability = { android: true, ios: false };
