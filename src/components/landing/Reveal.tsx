"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import type { ReactNode } from "react";

/** Fades and lifts content in the first time it scrolls into view. */
export function Reveal({ children, delay = 0, y = 28, className, ...rest }: { children: ReactNode; delay?: number; y?: number; className?: string } & HTMLMotionProps<"div">) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Small pill label above a section heading. */
export function Eyebrow({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <span
      className={
        dark
          ? "inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70"
          : "inline-flex items-center rounded-full border border-violet-200 bg-violet-50 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-700"
      }
    >
      {children}
    </span>
  );
}

export function SectionHeader({ eyebrow, title, sub, dark }: { eyebrow: string; title: ReactNode; sub?: string; dark?: boolean }) {
  return (
    <Reveal className="mx-auto max-w-3xl text-center">
      <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
      <h2 className={`mt-4 text-4xl font-bold tracking-[-0.03em] sm:text-6xl ${dark ? "text-white" : "text-ink"}`}>{title}</h2>
      {sub && <p className={`mx-auto mt-4 max-w-xl text-lg ${dark ? "text-white/60" : "text-muted"}`}>{sub}</p>}
    </Reveal>
  );
}
