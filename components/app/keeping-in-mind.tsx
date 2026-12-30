"use client";

import { useEffect, useState } from "react";
import { X } from "@phosphor-icons/react";
import { api } from "@/lib/api";
import type { Companion } from "@/lib/types";
import { dateLocale, tr } from "@/lib/i18n";

const KIND = { get plan() { return tr("Coming up"); }, get waiting() { return tr("Waiting for"); }, get promise() { return tr("To do"); }, get goal() { return tr("Working on"); } } as const;

/** What agents are keeping in mind between conversations, and what they've been asked not to message about. */
export function KeepingInMind({ timezone, locale }: { timezone: string; locale: string }) {
  const [data, setData] = useState<Companion | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<Companion>("/companion").then(setData, () => setFailed(true));
  }, []);

  if (failed || !data) return null;
  const drop = (id: string) => {
    const before = data;
    setData({ ...data, loops: data.loops.filter((l) => l.id !== id) });
    api(`/companion/loops/${id}`, { method: "DELETE" }).catch(() => setData(before));
  };
  const unmute = (phrase: string) => {
    const before = data;
    const stop = data.stop.filter((s) => s !== phrase);
    setData({ ...data, stop });
    api<Companion>("/companion", { method: "PATCH", body: { stop } }).then(setData, () => setData(before));
  };
  const day = (iso: string) =>
    new Intl.DateTimeFormat(dateLocale(locale), { weekday: "short", day: "numeric", month: "short", timeZone: timezone }).format(new Date(iso));

  return (
    <section className="mt-8">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">{tr("Keeping in mind")}</h2>
      <div className="calm-card mt-3 overflow-hidden rounded-[24px]">
        {data.loops.length === 0 ? (
          <p className="px-5 py-4 text-[14px] text-ink-soft">{tr("Nothing right now. When you mention a plan or something you're waiting for, your agents remember it here and message you when it matters.")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.loops.map((l) => (
              <li key={l.id} className="flex items-start gap-3 py-3 pl-5 pr-2">
                <div className="min-w-0 flex-1 py-1">
                  <p className="text-[15px]">{l.what}</p>
                  <p className="mt-0.5 text-[13px] text-ink-soft">
                    {KIND[l.kind]}
                    {l.due_at && ` · ${day(l.due_at)}`}
                    {l.missing && tr(" · Still to find out: {0}", l.missing)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => drop(l.id)}
                  aria-label={tr("Stop keeping in mind: {0}", l.what)}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition-colors hover:bg-ink/[0.06] hover:text-ink"
                >
                  <X />
                </button>
              </li>
            ))}
          </ul>
        )}
        {data.stop.length > 0 && (
          <div className="border-t border-line px-5 py-4">
            <p className="text-[13px] text-ink-soft">{tr("Never messaging you about")}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {data.stop.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => unmute(s)}
                    aria-label={tr("Allow messages about {0} again", s)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink/[0.06] px-3 text-[14px] transition-colors hover:bg-ink/[0.1]"
                  >
                    {s} <X className="text-ink-soft" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
