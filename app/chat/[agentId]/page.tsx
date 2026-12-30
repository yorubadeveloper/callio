import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { personalize } from "@/lib/agents/personalize";
import { currentUser, userBackend } from "@/lib/server/backend";
import type { ChatMessage, ChatThread, UserAgent } from "@/lib/types";
import { ChatRoom } from "./chat-room";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = { get title() { return tr("Messages"); }, robots: { index: false, follow: false } };

export default async function ChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ agentId: string }>;
  searchParams: Promise<{ t?: string | string[]; say?: string | string[] }>;
}) {
  const { agentId } = await params;
  const { t, say } = await searchParams;
  const user = await currentUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/chat/${agentId}`)}`);
  if (!user.onboarded) redirect("/welcome");

  const call = await userBackend();
  const agents = await call<UserAgent[]>("/v1/agents");
  const agent = agents.find((a) => a.id === agentId);
  if (!agent) notFound();
  const threads = await call<ChatThread[]>(`/v1/agents/${agent.id}/chats`);
  // ?t=<id> opens that chat, ?t=new a fresh one; otherwise the chat they used last.
  const wanted = typeof t === "string" ? t : undefined;
  const thread = wanted === "new" ? null : (threads.find((x) => x.id === wanted) ?? threads[0] ?? null);
  const history = thread
    ? await call<{ messages: ChatMessage[]; has_more: boolean }>(`/v1/agents/${agent.id}/chats/${thread.id}/messages`)
    : { messages: [], has_more: false };

  return (
    <ChatRoom
      key={`${thread?.id ?? "new"}:${typeof say === "string" ? say : ""}`}
      agent={personalize(agent)}
      threads={threads}
      threadId={thread?.id ?? null}
      initial={history.messages}
      hasMore={history.has_more}
      credits={user.credits.total}
      timezone={user.timezone}
      locale={user.locale}
      say={typeof say === "string" ? say.slice(0, 200) : undefined}
    />
  );
}
