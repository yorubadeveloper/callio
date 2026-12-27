/** What a chat message can carry besides text. Shared with the mobile app; the backend checks them too. */
export const MAX_PICTURES = 4;
export const MAX_VOICE_SECONDS = 180;
/** Pictures are shrunk before they're sent: longest side in pixels. */
export const PICTURE_SIDE = 1500;

/** 75 → "1:15" */
export const voiceTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
