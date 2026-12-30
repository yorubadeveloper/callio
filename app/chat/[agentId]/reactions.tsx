"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Plus } from "@phosphor-icons/react";
import { MORE_REACTIONS, QUICK_REACTIONS } from "@/lib/reactions";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

const POP = { type: "spring", stiffness: 520, damping: 22 } as const;

/** The emoji on a message. A button when it's theirs to change. */
export function ReactionBadge({ emoji, label, onClick, className }: { emoji: string; label: string; onClick?: () => void; className?: string }) {
  const reduce = useReducedMotion();
  const look = cn(
    "relative z-[1] inline-grid h-7 min-w-9 place-items-center rounded-full border border-line bg-plate px-2 text-[15px] leading-none shadow-[0_2px_8px_rgb(18_18_18/0.08)] dark:shadow-none",
    className,
  );
  const motionProps = { key: emoji, initial: reduce ? false : { scale: 0.3, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: POP } as const;
  const { key, ...rest } = motionProps;
  return onClick ? (
    <motion.button key={key} {...rest} type="button" onClick={onClick} aria-label={label} className={look}>
      {emoji}
    </motion.button>
  ) : (
    <motion.span key={key} {...rest} role="img" aria-label={label} className={look}>
      {emoji}
    </motion.span>
  );
}

/** Six quick emoji and a plus for the rest, just above the message's foot. */
export function ReactionPicker({
  open,
  current,
  onClose,
  onPick,
}: {
  open: boolean;
  current: string | null;
  onClose: () => void;
  onPick: (emoji: string) => void;
}) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && onClose();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open, onClose]);

  const item = (emoji: string) => (
    <button
      key={emoji}
      type="button"
      onClick={() => onPick(emoji)}
      aria-label={emoji === current ? tr("Remove {0}", emoji) : tr("React {0}", emoji)}
      aria-pressed={emoji === current}
      className={cn(
        "grid size-10 place-items-center rounded-full text-[23px] leading-none transition-transform duration-150 hover:scale-125 active:scale-95",
        emoji === current && "bg-ink/10",
      )}
    >
      {emoji}
    </button>
  );

  return (
    <AnimatePresence onExitComplete={() => setAll(false)}>
      {open && (
        <motion.div
          ref={box}
          role="dialog"
          aria-label={tr("Pick a reaction")}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }}
          transition={POP}
          className="absolute bottom-0 left-0 z-20 w-max max-w-[calc(100vw-2rem)] origin-bottom-left rounded-[26px] border border-line bg-plate p-1.5 shadow-[0_12px_36px_rgb(18_18_18/0.18)]"
        >
          {all && (
            <div className="mb-1 grid max-h-56 grid-cols-7 overflow-y-auto border-b border-line pb-1">{MORE_REACTIONS.map(item)}</div>
          )}
          <div className="flex">
            {QUICK_REACTIONS.map(item)}
            <button
              type="button"
              onClick={() => setAll((x) => !x)}
              aria-label={all ? tr("Fewer emoji") : tr("More emoji")}
              aria-expanded={all}
              className={cn("grid size-10 place-items-center rounded-full bg-ink/[0.06] text-[16px] text-ink-soft transition-transform hover:bg-ink/10", all && "rotate-45")}
            >
              <Plus weight="bold" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
