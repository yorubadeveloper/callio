"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Phone, Sun } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { AgentAvatar } from "@/components/agent/agent-avatar";
import { draftFromTemplate } from "@/components/app/agent-editor";
import { tintFor } from "@/components/app/calm-tokens";
import { CityInput } from "@/components/app/city-input";
import { TimezoneSelect } from "@/components/app/select-menu";
import { Chip, inputClass } from "@/components/app/ui";
import { HearVoice } from "@/components/app/voice-preview";
import { Spinner } from "@/components/brand/logo-loader";
import { agentProfile } from "@/lib/agents/catalog";
import { personalize } from "@/lib/agents/personalize";
import { api, ApiError } from "@/lib/api";
import { LANGUAGES } from "@/lib/languages";
import { CREDIT_COSTS } from "@/lib/pricing";
import type { User, UserAgent } from "@/lib/types";
import { tr } from "@/lib/i18n";

// First run, as in the app: Laura sets you up in a short chat (no typing delays, Change on every answer, one
// goal), then the agent for that goal is ready, with the morning call already on and a big Call to say hello.

export const GOALS = [
  { id: "mornings", get label() { return tr("Start my day right"); }, template: "laura", get why() { return tr("start the day right"); } },
  { id: "meetings", get label() { return tr("Be ready for meetings"); }, template: "maya", get why() { return tr("get you ready for meetings"); } },
  { id: "family", get label() { return tr("Check in on family"); }, template: "ada", get why() { return tr("keep you close to family"); } },
  { id: "errands", get label() { return tr("Get things done"); }, template: "theo", get why() { return tr("get things done for you"); } },
  { id: "habits", get label() { return tr("Stick to my goals"); }, template: "kemi", get why() { return tr("keep you on track"); } },
  { id: "language", get label() { return tr("Practise a language"); }, template: "mateo", get why() { return tr("practise a language with you"); } },
  { id: "evenings", get label() { return tr("Wind down at night"); }, template: "zoe", get why() { return tr("help you wind down"); } },
  { id: "inbox", get label() { return tr("Stay on top of email"); }, template: "grace", get why() { return tr("keep your inbox under control"); } },
  { id: "everything", get label() { return tr("A bit of everything"); }, template: "robin", get why() { return tr("help with whatever comes up"); } },
] as const;
type GoalId = (typeof GOALS)[number]["id"];

const STEPS = ["name", "place", "languages", "goal"] as const;
type Step = (typeof STEPS)[number];

const HOST = agentProfile("laura")!;

export function OnboardingFlow({ user: initialUser }: { user: User }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [user, setUser] = useState(initialUser);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [nickname, setNickname] = useState(user.nickname ?? user.name.split(" ")[0] ?? "");
  const [city, setCity] = useState(user.city ?? "");
  const [timezone, setTimezone] = useState(user.timezone);
  const [languages, setLanguages] = useState<string[]>(user.languages.length ? user.languages : ["en"]);
  const [goal, setGoal] = useState<GoalId>("mornings");
  const [agent, setAgent] = useState<UserAgent | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The browser knows the timezone better than the server's default.
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected && initialUser.timezone !== detected && !initialUser.onboarded) setTimezone(detected);
  }, [initialUser]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "end" });
  }, [step, reduce]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const name = nickname.trim() || user.name.split(" ")[0];
  const languageNames = languages.map((c) => LANGUAGES.find((l) => l.code === c)?.label ?? c).join(", ");
  const picked = GOALS.find((g) => g.id === goal)!;
  const meet = agentProfile(picked.template)!.name;

  const answer = (s: Step) =>
    s === "name" ? name : s === "place" ? city.trim() || timezone.split("/").pop()!.replace(/_/g, " ") : s === "languages" ? languageNames : picked.label;
  const question = (s: Step) =>
    s === "name"
      ? tr("Hi! I'm {0}. What should your agents call you?", HOST.name)
      : s === "place"
        ? tr("Nice to meet you, {0}. Where are you, so I get the time and weather right?", name)
        : s === "languages"
          ? tr("Which languages do you speak? Your agents switch when you do.")
          : tr("What would help most? Pick one to start.");

  const next = () =>
    run(async () => {
      const s = STEPS[step];
      if (s === "name") setUser(await api<User>("/me", { method: "PATCH", body: { nickname: nickname.trim() || null } }));
      if (s === "place")
        setUser(await api<User>("/me", { method: "PATCH", body: { city: city.trim() || null, timezone } }));
      if (s === "languages") setUser(await api<User>("/me", { method: "PATCH", body: { languages } }));
      if (s === "goal") {
        // The agent for that goal, as it comes; it can be changed on the next screen or any time later.
        const draft = draftFromTemplate(picked.template);
        const body = { name: draft.name, voice: draft.voice, look: draft.look, personality: null, instructions: null };
        if (!agent || agent.template !== picked.template) {
          // A different goal means a different agent (an agent's template can't change): swap the one made before.
          if (agent) await api(`/agents/${agent.id}`, { method: "DELETE" }).catch(() => undefined);
          setAgent(await api<UserAgent>("/agents", { method: "POST", body: { template: picked.template, ...body } }));
        }
      }
      setStep((n) => n + 1);
    });

  if (step >= STEPS.length && agent)
    return (
      <Ready
        user={user}
        agent={agent}
        callName={name}
        why={picked.why}
        onBack={() => setStep(STEPS.length - 1)}
        router={router}
      />
    );

  const current = STEPS[step];
  return (
    <div className="calm flex h-dvh flex-col bg-page font-body text-ink">
      <div className="mx-auto flex min-h-0 w-full max-w-[560px] flex-1 flex-col">
        <header className="flex items-center gap-3 px-[18px] pb-3 pt-[calc(env(safe-area-inset-top)+20px)] md:pt-7">
          <span className="size-11 shrink-0 overflow-hidden rounded-full">
            <AgentAvatar agent={HOST} halo={false} state={busy ? "thinking" : "idle"} className="size-full" />
          </span>
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="text-[16px] font-bold">{tr("{0} is setting you up", HOST.name)}</span>
            <span className="grid grid-cols-4 gap-1" role="progressbar" aria-label={tr("Step {0} of 4", step + 1)} aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1}>
              {STEPS.map((s, i) => (
                <span key={s} className={cn("h-[5px] rounded-full transition-colors duration-500", i <= step ? "bg-teal" : "bg-ink/10")} />
              ))}
            </span>
          </span>
        </header>

        {/* the conversation so far */}
        <div className="min-h-0 flex-1 overflow-y-auto px-[18px] pb-4 pt-2" aria-live="polite">
          <div className="flex flex-col gap-3">
            {STEPS.slice(0, step + 1).map((s, i) => (
              <div key={s} className="flex flex-col gap-3">
                <motion.p
                  initial={reduce ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="max-w-[86%] self-start text-[16.5px] leading-[1.45]"
                >
                  {question(s)}
                </motion.p>
                {i < step && (
                  <div className="flex items-center gap-1.5 self-end">
                    <button
                      type="button"
                      onClick={() => setStep(i)}
                      className="min-h-11 px-2 text-[13px] font-semibold text-ink-soft hover:text-ink"
                    >{tr("Change")}</button>
                    <span className="rounded-[22px] bg-tint-teal px-[15px] py-2.5 text-[16px]">{answer(s)}</span>
                  </div>
                )}
              </div>
            ))}
            <div ref={end} />
          </div>
        </div>

        {/* the answer, one thing at a time */}
        <div className="shrink-0 rounded-t-[30px] bg-plate px-4 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-4 shadow-[0_-8px_30px_rgb(18_18_18/0.06)] md:mb-6 md:rounded-[30px] md:pb-4 md:shadow-[0_6px_30px_rgb(18_18_18/0.08)] dark:shadow-none dark:ring-1 dark:ring-line">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col gap-3"
            >
              {current === "name" && (
                <>
                  <label htmlFor="ob-name" className="sr-only">{tr("Your name")}</label>
                  <input
                    id="ob-name"
                    value={nickname}
                    maxLength={40}
                    autoFocus
                    autoComplete="nickname"
                    onChange={(e) => setNickname(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && nickname.trim() && void next()}
                    placeholder={tr("Your name")}
                    className={inputClass}
                  />
                </>
              )}
              {current === "place" && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <CityInput
                    id="ob-city"
                    value={city}
                    onChange={setCity}
                    onPick={(place) => {
                      setCity(place.name);
                      setTimezone(place.timezone);
                    }}
                  />
                  <TimezoneSelect value={timezone} onChange={setTimezone} />
                </div>
              )}
              {current === "languages" && (
                <div className="flex max-h-[34dvh] flex-wrap gap-2 overflow-y-auto">
                  {LANGUAGES.map((l) => (
                    <Chip
                      key={l.code}
                      selected={languages.includes(l.code)}
                      onClick={() =>
                        setLanguages((all) =>
                          all.includes(l.code)
                            ? all.length > 1
                              ? all.filter((c) => c !== l.code)
                              : all
                            : [...all, l.code].slice(0, 5),
                        )
                      }
                    >
                      {l.label}
                    </Chip>
                  ))}
                </div>
              )}
              {current === "goal" && (
                <div role="radiogroup" aria-label={tr("What would help most")} className="grid max-h-[40dvh] grid-cols-2 gap-2 overflow-y-auto">
                  {GOALS.map((g, i) => (
                    <button
                      key={g.id}
                      type="button"
                      role="radio"
                      aria-checked={goal === g.id}
                      onClick={() => setGoal(g.id)}
                      className={cn(
                        "min-h-14 rounded-[20px] border-2 px-3 py-2 text-left text-[14.5px] font-semibold leading-tight transition-colors",
                        tintFor(i),
                        goal === g.id ? "border-ink" : "border-transparent",
                      )}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              )}

              {error && (
                <p role="alert" className="rounded-2xl bg-tint-coral px-4 py-2.5 text-[14px]">
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={() => void next()}
                disabled={busy || (current === "name" && !nickname.trim())}
                className="flex h-[54px] items-center justify-center gap-2 rounded-full bg-ink text-[16.5px] font-bold text-page transition-opacity disabled:opacity-40"
              >
                {busy && <Spinner />}
                {current === "goal" ? tr("Meet {0}", meet) : tr("Continue")}
              </button>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/** The agent is ready: the morning call is already on, and the big button says hello. */
function Ready({
  user,
  agent,
  callName,
  why,
  onBack,
  router,
}: {
  user: User;
  agent: UserAgent;
  callName: string;
  why: string;
  onBack: () => void;
  router: ReturnType<typeof useRouter>;
}) {
  const draft = draftFromTemplate(agent.template);
  const [morning, setMorning] = useState(true);
  const [busy, setBusy] = useState<"call" | "later" | "change" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const finish = async (to: "call" | "later" | "change") => {
    setBusy(to);
    setError(null);
    try {
      if (morning)
        await api("/briefing", {
          method: "PUT",
          body: { enabled: true, agent_id: agent.id, time: "07:30", repeat: "weekdays" },
        }).catch(() => undefined); // the call still works without it; they can turn it on under Routines
      await api<User>("/me", { method: "PATCH", body: { onboarded: true } });
      router.push(to === "call" ? `/call/${agent.id}` : to === "change" ? `/app/agents/${agent.id}` : "/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr("Something went wrong. Try again."));
      setBusy(null);
    }
  };

  return (
    <div className="calm flex min-h-dvh flex-col bg-page font-body text-ink">
      <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+20px)] md:pt-7">
        <section className="flex flex-col items-center gap-2.5 rounded-[36px] bg-tint-teal px-[22px] pb-[26px] pt-[30px] text-center">
          <span className="size-[128px] overflow-hidden rounded-full">
            <AgentAvatar agent={personalize(agent)} halo={false} className="size-full" />
          </span>
          <h1 className="mt-2.5 font-display text-[34px] leading-tight font-medium tracking-[-0.035em]">{tr("{0} is ready", agent.name)}</h1>
          <p className="text-[16px] leading-[1.45] text-ink-mid">
            {user.city
              ? tr("{0} knows you're {1}, in {2}, and wants to {3}.", agent.name, callName, user.city, why)
              : tr("{0} knows you're {1}, and wants to {2}.", agent.name, callName, why)}
          </p>
          <div className="mt-1.5 flex flex-wrap justify-center gap-2">
            <HearVoice
              voice={draft.voice}
              name={agent.name}
              label={tr("Hear the voice")}
              className="h-[42px] bg-plate/80 px-4 text-[14.5px]"
            />
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void finish("change")}
              className="h-[42px] rounded-full bg-plate/80 px-4 text-[14.5px] font-semibold"
            >{tr("Change {0}", agent.name)}</button>
            <button type="button" onClick={onBack} className="h-[42px] rounded-full px-3 text-[14.5px] font-semibold text-ink-mid">{tr("Pick another goal")}</button>
          </div>
        </section>

        <label className="calm-card mt-4 flex cursor-pointer items-center gap-3.5 rounded-[24px] p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-tint-amber text-[20px]">
            <Sun weight="fill" />
          </span>
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="text-[15.5px] font-bold">{tr("Morning call, weekdays 7:30")}</span>
            <span className="text-[13.5px] text-ink-soft">{tr("Your day, weather and news")}</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={morning}
            aria-label={tr("Morning call")}
            onClick={() => setMorning((v) => !v)}
            className={cn("relative h-8 w-[52px] shrink-0 rounded-full transition-colors", morning ? "bg-ink" : "bg-ink/15")}
          >
            <span
              className={cn(
                "absolute top-[3px] size-[26px] rounded-full bg-page shadow transition-[left] duration-200",
                morning ? "left-[23px]" : "left-[3px]",
              )}
            />
          </button>
        </label>

        {error && (
          <p role="alert" className="mt-4 rounded-2xl bg-tint-coral px-4 py-2.5 text-[14px]">
            {error}
          </p>
        )}

        <div className="mt-auto flex flex-col items-center gap-2.5 pt-10">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void finish("call")}
            className="group flex flex-col items-center gap-3 text-[15.5px] font-bold"
          >
            <span className="relative grid size-[88px] place-items-center">
              <span aria-hidden className="calm-halo absolute -inset-3 rounded-full bg-teal/30" />
              <span aria-hidden className="calm-halo-2 absolute -inset-[5px] rounded-full bg-teal/45" />
              <span className="relative grid size-[88px] place-items-center rounded-full bg-teal text-[32px] text-[#0E0E10] transition-transform group-active:scale-95">
                {busy === "call" ? <Spinner /> : <Phone weight="fill" />}
              </span>
            </span>{tr("Say hello to {0}", agent.name)}</button>
          <span className="text-[13.5px] text-ink-soft">{tr("{0} free credits · {1} credit a minute", user.credits.total, CREDIT_COSTS.onlineMinute)}</span>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void finish("later")}
            className="flex h-11 items-center text-[15px] font-semibold"
          >
            {busy === "later" && <Spinner className="mr-2" />}{" "}{tr("Not now, look around first")}</button>
        </div>
      </div>
    </div>
  );
}
