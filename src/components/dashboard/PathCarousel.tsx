"use client";

import Link from "next/link";
import { useRef } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Lock, Play } from "lucide-react";
import { Chip, difficultyTone } from "@/components/shared/ui";
import { sqlModule } from "@/modules/skills/sql";
import { pathProgress } from "@/lib/progression";
import { cn } from "@/lib/utils";

const COVERS = [
  "from-violet-500 to-indigo-600",
  "from-sky-500 to-cyan-500",
  "from-emerald-500 to-teal-600",
  "from-amber-400 to-orange-500",
  "from-rose-500 to-pink-600",
  "from-indigo-600 to-violet-800",
  "from-slate-700 to-night-800",
];
const GLYPHS = ["SELECT", "WHERE", "JOIN", "SUM()", "( … )", "OVER()", "WITH"];

/** "Continue learning" row: each SQL path as a course card, scrollable with arrows. */
export function PathCarousel({ completed, unlocked }: { completed: string[]; unlocked: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * 280, behavior: "smooth" });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display text-xl font-semibold">Continue learning</h3>
        <div className="flex gap-1.5">
          <button onClick={() => scroll(-1)} className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-muted hover:text-ink" aria-label="Scroll left">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button onClick={() => scroll(1)} className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-muted hover:text-ink" aria-label="Scroll right">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div ref={ref} className="scrollbar-none -mx-2 flex snap-x snap-mandatory scroll-px-2 gap-4 overflow-x-auto px-2 pb-3 pt-1">
        {sqlModule.paths.map((p, i) => {
          const pr = pathProgress(p, completed);
          const open = unlocked.includes(p.id);
          const next = p.challengeIds.find((id) => !completed.includes(id)) ?? p.challengeIds[0];
          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05, duration: 0.4 }}
              className="w-[230px] shrink-0 snap-start overflow-hidden rounded-3xl border border-line bg-white shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
            >
              <div className={cn("relative h-28 bg-gradient-to-br p-4 text-white", COVERS[i])}>
                <div className="bg-grid absolute inset-0 opacity-40" />
                <span className="relative font-mono text-[11px] font-bold uppercase tracking-wider text-white/70">Path {i + 1}</span>
                <p className="relative mt-2 font-mono text-2xl font-bold">{GLYPHS[i]}</p>
                {!open && (
                  <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/25">
                    <Lock className="h-4 w-4" />
                  </span>
                )}
              </div>
              <div className="p-4">
                <Chip tone={difficultyTone(p.difficulty)}>{p.difficulty}</Chip>
                <p className="mt-2 font-display text-base font-semibold leading-snug">{p.title}</p>
                <p className="text-xs text-muted">{p.description}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-violet-600" style={{ width: `${pr.pct * 100}%` }} />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-muted">
                    {pr.done}/{pr.total} done
                  </span>
                  {open ? (
                    <Link href={`/practice/${next}`} className="grid h-8 w-8 place-items-center rounded-full bg-violet-600 text-white shadow-[0_3px_0_0_#4c1d95] hover:bg-violet-500" aria-label={`Continue ${p.title}`}>
                      <Play className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <span className="text-[11px] font-semibold text-muted">Locked</span>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
