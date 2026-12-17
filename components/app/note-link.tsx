"use client";

import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Sheet } from "./ui";

/**
 * A row's tap target. With an href it goes there; without one (a recap or reminder) it opens the full text in a
 * sheet, so no row is ever a dead tap. Notifications are marked read as they're opened.
 */
export function NoteLink({
  href,
  noteId,
  sheet,
  className,
  children,
}: {
  href: string | null;
  noteId?: string;
  sheet?: { title: string; body: string; when?: string };
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const read = () => {
    if (noteId) void api(`/notifications/${noteId}/read`, { method: "POST" }).catch(() => undefined);
  };
  if (href)
    return (
      <Link href={href} onClick={read} className={className}>
        {children}
      </Link>
    );
  return (
    <>
      <button
        type="button"
        onClick={() => {
          read();
          setOpen(true);
        }}
        className={cn("text-left", className)}
      >
        {children}
      </button>
      {sheet && (
        <Sheet open={open} onClose={() => setOpen(false)} title={sheet.title}>
          <p className="whitespace-pre-wrap text-[16px] leading-relaxed">{sheet.body}</p>
          {sheet.when && <p className="mt-4 text-[13px] text-ink-soft">{sheet.when}</p>}
        </Sheet>
      )}
    </>
  );
}
