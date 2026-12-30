import Link from "next/link";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import type { PersonalAgent } from "@/lib/agents/personalize";
import type { ComingUpItem, RecentItem } from "@/lib/server/recents";
import { cn } from "@/lib/utils";
import { NoteLink } from "./note-link";
import { tr } from "@/lib/i18n";

const PHONE =
  "M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z";
const BELL = "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0";

/** One row of Recents: who, what happened, when; calls get a call-back button. */
export function RecentRows({
  items,
  byId,
  size = 42,
  className,
}: {
  items: (RecentItem & { time: string })[];
  byId: Map<string, PersonalAgent>;
  size?: number;
  className?: string;
}) {
  return (
    <div className={cn("calm-card rounded-[28px] px-4 py-1 sm:px-5", className)}>
      {items.map((it) => {
        const a = it.agentId ? byId.get(it.agentId) : undefined;
        return (
          <div key={it.key} className="relative flex items-center gap-3 border-b border-line py-[11px] last:border-b-0">
            <span className="shrink-0 overflow-hidden rounded-full" style={{ width: size, height: size }}>
              {a ? (
                <AgentAvatar agent={a} halo={false} className="size-full" />
              ) : (
                <span className="grid size-full place-items-center bg-ink/[0.06] text-ink">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
                    <path d={BELL} />
                  </svg>
                </span>
              )}
            </span>
            <NoteLink
              href={it.href}
              noteId={it.noteId}
              sheet={it.sheet}
              className="min-w-0 flex-1 after:absolute after:inset-0"
            >
              <b className="block truncate text-[15.5px] font-semibold">{it.title}</b>
              <span className="block truncate text-[13.5px] text-ink-soft">{it.sub}</span>
            </NoteLink>
            <span className="shrink-0 text-[13px] text-ink-soft">{it.time}</span>
            {it.callBack && a && (
              <Link
                href={`/call/${a.id}`}
                aria-label={tr("Call {0} back", a.name)}
                className="relative z-[1] grid size-[38px] shrink-0 place-items-center rounded-full bg-tint-teal text-ink transition-transform hover:scale-105"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
                  <path d={PHONE} />
                </svg>
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** The Coming up card: what's booked, soonest first. */
export function ComingUpCard({ items, more, href = "/app/upcoming" }: { items: ComingUpItem[]; more?: number; href?: string }) {
  return (
    <section className="calm-card flex flex-col gap-2.5 rounded-[28px] px-5 py-[18px]">
      <div className="flex items-center justify-between">
        <span className="calm-label text-ink-soft">{tr("Coming up")}</span>
        <Link href={href} className="-my-3 inline-flex min-h-11 items-center px-1 text-[13.5px] font-semibold text-ink-soft underline-offset-4 hover:underline">
          {more ? tr("All {0}", more) : tr("Manage")}
        </Link>
      </div>
      {items.length ? (
        items.map((s) => (
          <div key={s.id} className="flex justify-between gap-4 text-[15.5px]">
            <b className="min-w-0 truncate font-semibold">{s.title}</b>
            <span className="shrink-0">{s.label}</span>
          </div>
        ))
      ) : (
        <p className="text-[15px] text-ink-mid">{tr("Nothing booked. On a call, say “call me tomorrow at 8”.")}</p>
      )}
    </section>
  );
}
