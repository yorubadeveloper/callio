// The native Callio apps. Google Play has been live since 24 Nov 2026, the App Store since 13 Dec 2026.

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

export const DEFAULT_AVAILABILITY: StoreAvailability = { android: true, ios: true };
