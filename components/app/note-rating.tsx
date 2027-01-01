"use client";

import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const DAYS = 3 * 86_400_000;
/** Old notes don't ask any more. */
export const canRate = (createdAt: string) => Date.now() - new Date(createdAt).getTime() < DAYS;

/** Useful or not, under a note an agent wrote on its own. The answer decides what it writes next, and how often.
 *  `dark`: on the call screen, which is dark in both themes. */
export function NoteRating({ id, useful, dark, className }: { id: string; useful: boolean | null; dark?: boolean; className?: string }) {
  const [said, setSaid] = useState(useful);
  // A reaction on the message rates it too.
  const [seen, setSeen] = useState(useful);
  if (seen !== useful) {
    setSeen(useful);
    setSaid(useful);
  }

  async function rate(value: boolean) {
    const before = said;
    const next = value === said ? null : value;
    setSaid(next);
    await api(`/nudges/${id}/feedback`, { method: "POST", body: { useful: next } }).catch(() => setSaid(before));
  }

  const option = (value: boolean, label: string, Glyph: typeof ThumbsUp) => {
    const on = said === value;
    return (
      <button
        type="button"
        onClick={() => void rate(value)}
        aria-pressed={on}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold transition-[background-color,color,scale] duration-150 active:scale-[0.97]",
          dark ? (on ? "bg-white text-black" : "bg-white/10 text-white/75 hover:bg-white/15") : on ? "bg-ink text-page" : "bg-sunk text-ink-soft hover:text-ink",
        )}
      >
        <Glyph size={16} weight={on ? "fill" : "regular"} />
        {label}
      </button>
    );
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {option(true, tr("Useful"), ThumbsUp)}
      {option(false, tr("Not useful"), ThumbsDown)}
      <span role="status" className={cn("text-[13px]", dark ? "text-white/60" : "text-ink-soft")}>
        {said === null ? "" : said ? tr("Thanks. More like this.") : tr("Got it. Fewer like this.")}
      </span>
    </div>
  );
}
