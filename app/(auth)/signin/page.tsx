import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { devLoginEnabled } from "@/auth";
import { DevSignInButton, GoogleSignInButton } from "@/components/auth/google-signin-button";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import { Wordmark } from "@/components/brand/logo";
import { AGENT_PROFILES } from "@/lib/agents/catalog";
import { currentUser } from "@/lib/server/backend";
import { tr } from "@/lib/i18n";

export const metadata: Metadata = {
  get title() { return tr("Sign in"); },
  get description() { return tr("Sign in to Callio with Google and meet your first agent."); },
};

// Auth.js error codes, in words people understand.
const ERRORS: Record<string, string> = {
  get AccessDenied() { return tr("That Google account couldn't be used. Try one with a verified email."); },
  get Configuration() { return tr("Sign-in is having a moment on our side. Try again in a minute."); },
  get OAuthCallbackError() { return tr("Google didn't finish signing you in. Try again."); },
  get Default() { return tr("Something went wrong signing in. Try again."); },
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; plan?: string; billing?: string }>;
}) {
  const { next, error, plan, billing } = await searchParams;
  // A plan chosen on the pricing page carries through sign-in (and onboarding) to checkout.
  const destination = plan
    ? `/app/billing?${new URLSearchParams({ plan, interval: billing === "yearly" ? "year" : "month" })}`
    : next;
  // Only skip sign-in when the backend still knows this person; a stale cookie must not loop.
  if (await currentUser().catch(() => null)) redirect(destination?.startsWith("/") ? destination : "/app");

  const [lead, ...rest] = AGENT_PROFILES;
  const spots = [
    "left-[6%] top-[11%] size-16",
    "right-[7%] top-[15%] size-14",
    "bottom-[12%] left-[11%] size-[52px]",
    "bottom-[8%] right-[10%] size-[66px]",
  ];

  return (
    <div className="calm flex min-h-dvh flex-col bg-page font-body text-ink">
      <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col px-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-[calc(env(safe-area-inset-top)+20px)]">
        <Link href="/" className="self-start py-2 text-xl" aria-label={tr("Callio home")}>
          <Wordmark />
        </Link>

        {/* the agents, up front */}
        <section aria-hidden className="relative mt-3 h-[min(380px,44dvh)] overflow-hidden rounded-[36px] bg-tint-teal">
          <span className="absolute left-1/2 top-1/2 size-[150px] -translate-x-1/2 -translate-y-1/2">
            <span className="calm-halo absolute -inset-2 rounded-full bg-teal/35" />
            <span className="absolute inset-[11px]">
              <AgentAvatar agent={lead} halo={false} className="size-full" />
            </span>
          </span>
          {rest.slice(0, 4).map((a, i) => (
            <span key={a.name} className={`absolute overflow-hidden rounded-full opacity-90 ${spots[i]}`}>
              <AgentAvatar agent={a} halo={false} className="size-full" />
            </span>
          ))}
        </section>

        <div className="mt-8 flex flex-col gap-2.5 px-2">
          <h1 className="font-display text-[36px] leading-[1.05] font-medium tracking-[-0.035em]">{tr("Agents that pick up the phone")}</h1>
          <p className="text-[16.5px] leading-[1.45] text-ink-soft">{tr("They call you, answer when you call, and remember what matters.")}</p>
        </div>

        {error && (
          <p role="alert" className="mx-2 mt-5 rounded-2xl bg-tint-coral px-4 py-3 text-[15px] text-ink">
            {ERRORS[error] ?? ERRORS.Default}
          </p>
        )}

        <div className="mt-auto flex flex-col gap-2.5 pt-8">
          <GoogleSignInButton next={destination} />
          {devLoginEnabled && <DevSignInButton next={destination} />}
          <p className="mt-1.5 text-center text-[13px] text-ink-soft">{tr("By continuing you agree to the")}{" "}<Link href="/terms" className="text-ink underline underline-offset-4">{tr("Terms")}</Link>{" "}{tr("and")}{" "}<Link href="/privacy" className="text-ink underline underline-offset-4">{tr("Privacy policy")}</Link>
            .
          </p>
          <Link href="/demo/laura" className="py-2 text-center text-[14.5px] font-semibold text-ink-soft hover:text-ink">{tr("Hear a sample call first")}</Link>
        </div>
      </div>
    </div>
  );
}
