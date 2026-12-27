// v2 "Calm" values shared by server and client screens (kept out of client modules so servers get real values).

/** Card tints, one per agent in order, so each agent keeps its colour across Home and Agents. */
export const TINTS = ["bg-tint-teal", "bg-tint-amber", "bg-tint-peri", "bg-tint-coral"] as const;
export const tintFor = (i: number) => TINTS[i % TINTS.length];

export type Tone = "teal" | "amber" | "coral" | "peri";
const TILES: Record<string, Tone> = { "#CFE7E5": "teal", "#FBE5C4": "amber", "#FBD3CA": "coral", "#D9DEF8": "peri" };
const TONES: Tone[] = ["teal", "amber", "peri", "coral"];

/** An agent's own colour, from its portrait's background (the same as in the mobile app), so it's the same everywhere. */
export const toneOf = (agent: { face: { tile: string } }, index = 0): Tone =>
  TILES[agent.face.tile.toUpperCase()] ?? TONES[index % TONES.length];

/** Whole class names, so Tailwind finds them. `bold` carries dark ink in both themes. */
export const TINT: Record<Tone, string> = { teal: "bg-tint-teal", amber: "bg-tint-amber", coral: "bg-tint-coral", peri: "bg-tint-peri" };
export const BOLD: Record<Tone, string> = { teal: "fill-teal", amber: "fill-amber", coral: "fill-coral", peri: "fill-peri" };
/** Their messages in a chat. */
export const SOFT: Record<Tone, string> = { teal: "soft-teal", amber: "soft-amber", coral: "soft-coral", peri: "soft-peri" };

export const PHONE_PATH =
  "M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z";
export const MESSAGE_PATH = "M4 5h16v11H9l-5 4z";

/** A settings row in a white group card (You, Help, an agent's page). */
export const HUB_ROW =
  "flex h-[52px] w-full items-center gap-3 border-b border-line px-4 text-left text-[16px] text-ink transition-colors last:border-b-0 hover:bg-ink/[0.03]";
