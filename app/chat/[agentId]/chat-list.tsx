"use client";

import { useEffect, useRef, useState } from "react";
import { Check, PencilSimple, Plus, Trash, X } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import type { ChatThread } from "@/lib/types";
import { dateLocale, tr } from "@/lib/i18n";

export const untitled = () => tr("New chat");

/** "now", "5m", "3h", "Yesterday", "Tue", "12 Oct": how long ago a chat was last used. */
function ago(iso: string, timezone: string, locale: string, now = new Date()) {
  const date = new Date(iso);
  const minutes = Math.max(0, Math.round((now.getTime() - date.getTime()) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(d);
  const days = Math.round((Date.parse(day(now)) - Date.parse(day(date))) / 86_400_000);
  if (days === 0) return `${Math.round(minutes / 60)}h`;
  if (days === 1) return tr("Yesterday");
  if (days < 7) return new Intl.DateTimeFormat(dateLocale(locale), { weekday: "short", timeZone: timezone }).format(date);
  return new Intl.DateTimeFormat(dateLocale(locale), { day: "numeric", month: "short", timeZone: timezone }).format(date);
}

/** This agent's chats, newest activity first, with New chat, rename and delete (confirmed in place). */
export function ChatList({
  threads,
  current,
  agentName,
  timezone,
  locale,
  onPick,
  onNew,
  onRename,
  onDelete,
}: {
  threads: ChatThread[];
  current: string | null;
  agentName: string;
  timezone: string;
  locale: string;
  onPick: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-3 pb-2">
        <button
          type="button"
          onClick={onNew}
          className={cn(
            "flex h-11 w-full items-center gap-2.5 rounded-full px-4 text-[15px] font-semibold transition-colors",
            current === null ? "bg-ink text-page" : "bg-ink/[0.06] text-ink hover:bg-ink/10",
          )}
        >
          <Plus weight="bold" />{tr("New chat")}</button>
      </div>
      <nav aria-label={tr("Chats with {0}", agentName)} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
        {threads.length === 0 ? (
          <p className="px-3 py-6 text-center text-[14px] text-ink-soft">{tr("Your chats with {0} will show up here, one per topic.", agentName)}</p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {threads.map((t) => (
              <li key={t.id}>
                {editing === t.id ? (
                  <RenameRow
                    initial={t.title ?? ""}
                    onCancel={() => setEditing(null)}
                    onSave={async (title) => {
                      setEditing(null);
                      if (title && title !== t.title) await onRename(t.id, title);
                    }}
                  />
                ) : confirming === t.id ? (
                  <div className="rounded-2xl bg-coral/10 px-3 py-2.5" role="group" aria-label={tr("Confirm delete")}>
                    <p className="truncate text-[14px] font-medium text-ink">{tr("Delete “{0}”?", t.title ?? untitled())}</p>
                    <p className="mt-0.5 text-[12.5px] text-ink-soft">{tr("{0} still remembers what you shared.", agentName)}</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        autoFocus
                        onClick={() => {
                          setConfirming(null);
                          void onDelete(t.id);
                        }}
                        className="h-8 rounded-full bg-[#B0412C] px-3.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 dark:bg-coral dark:text-[#0E0E10]"
                      >{tr("Delete")}</button>
                      <button
                        type="button"
                        onClick={() => setConfirming(null)}
                        className="h-8 rounded-full px-3 text-[13px] font-semibold text-ink-soft transition-colors hover:bg-ink/[0.06]"
                      >{tr("Cancel")}</button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={cn(
                      "group relative flex items-center rounded-2xl transition-colors",
                      t.id === current ? "bg-ink/[0.07]" : "hover:bg-ink/[0.04]",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onPick(t.id)}
                      aria-current={t.id === current ? "page" : undefined}
                      className="flex min-w-0 flex-1 items-baseline gap-2 py-2.5 pl-3 pr-2 text-left"
                    >
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-[14.5px]",
                          t.id === current ? "font-semibold text-ink" : "text-ink",
                          !t.title && "text-ink-soft",
                        )}
                      >
                        {t.title ?? untitled()}
                      </span>
                      <span
                        suppressHydrationWarning
                        className="shrink-0 text-[12px] text-ink-soft/80 transition-opacity group-focus-within:opacity-0 group-hover:opacity-0 [@media(hover:none)]:hidden"
                      >
                        {ago(t.last_message_at, timezone, locale)}
                      </span>
                    </button>
                    <div className="absolute right-1.5 flex gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:static [@media(hover:none)]:opacity-100">
                      <button
                        type="button"
                        aria-label={tr("Rename {0}", t.title ?? untitled())}
                        onClick={() => setEditing(t.id)}
                        className="grid size-8 place-items-center rounded-full text-[16px] text-ink-soft transition-colors hover:bg-ink/[0.08] hover:text-ink"
                      >
                        <PencilSimple />
                      </button>
                      <button
                        type="button"
                        aria-label={tr("Delete {0}", t.title ?? untitled())}
                        onClick={() => setConfirming(t.id)}
                        className="grid size-8 place-items-center rounded-full text-[16px] text-ink-soft transition-colors hover:bg-coral/15 hover:text-[#B0412C] dark:hover:text-coral"
                      >
                        <Trash />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </nav>
    </div>
  );
}

function RenameRow({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (title: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const field = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => field.current?.select(), []);

  function save() {
    if (done.current) return;
    done.current = true;
    void onSave(value.trim());
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex items-center gap-1 rounded-2xl bg-plate py-1 pl-3 pr-1 ring-1 ring-ink/25"
    >
      <label htmlFor="chat-rename" className="sr-only">{tr("Chat name")}</label>
      <input
        id="chat-rename"
        ref={field}
        value={value}
        maxLength={80}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            done.current = true;
            onCancel();
          }
        }}
        onBlur={save}
        placeholder={untitled()}
        className="min-w-0 flex-1 bg-transparent py-1.5 text-[14.5px] text-ink outline-none placeholder:text-ink-soft/70"
      />
      <button
        type="submit"
        aria-label={tr("Save name")}
        onMouseDown={(e) => e.preventDefault()}
        className="grid size-8 place-items-center rounded-full text-[16px] text-ink transition-colors hover:bg-ink/[0.08]"
      >
        <Check weight="bold" />
      </button>
      <button
        type="button"
        aria-label={tr("Cancel")}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          done.current = true;
          onCancel();
        }}
        className="grid size-8 place-items-center rounded-full text-[16px] text-ink-soft transition-colors hover:bg-ink/[0.08]"
      >
        <X weight="bold" />
      </button>
    </form>
  );
}
