"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useInView } from "motion/react";
import { LogoMark } from "@/components/brand/logo";
import { StoreBadges } from "@/components/stores/store-badges";
import type { StoreAvailability } from "@/lib/stores";
import { EASE_OUT, SplitWords, headline } from "./motion";
import { tr } from "@/lib/i18n";

export function Closing({ stores }: { stores: StoreAvailability }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: inView ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 0.7, delay, ease: EASE_OUT },
  });

  return (
    <section ref={ref} className="flex flex-col items-center px-4 py-28 text-center md:py-40">
      <motion.div
        initial={{ opacity: 0, scale: 0.4, rotate: -90 }}
        animate={inView ? { opacity: 1, scale: 1, rotate: 0 } : undefined}
        transition={{ type: "spring", stiffness: 120, damping: 12 }}
      >
        <LogoMark speaking className="size-16 sm:size-20" />
      </motion.div>
      <h2 className="mt-8 font-display text-[clamp(3.5rem,13vw,10rem)] leading-[0.98] font-medium tracking-[-0.05em] text-ink">
        <SplitWords
          show={inView}
          delay={0.15}
          stagger={0.1}
          parts={headline(tr("Let's <i>talk</i>"))}
        />
      </h2>
      <motion.p {...rise(0.45)} className="mt-6 max-w-md text-[15px] leading-relaxed text-ink-soft sm:text-lg">{tr("Pick an agent and tap call. Your first conversation is free.")}</motion.p>
      <motion.div {...rise(0.6)}>
        <Link
          href="/signin"
          className="mt-8 inline-flex rounded-full bg-ink px-7 py-3.5 text-base font-semibold text-page transition-transform duration-300 hover:-translate-y-0.5"
        >{tr("Start free")}</Link>
      </motion.div>
      <motion.div {...rise(0.75)} className="mt-10 flex flex-col items-center gap-3">
        <p className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">{tr("Or get the app")}</p>
        <StoreBadges stores={stores} className="justify-center" />
      </motion.div>
    </section>
  );
}
