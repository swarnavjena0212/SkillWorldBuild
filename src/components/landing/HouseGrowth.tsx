"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { IsoWorld } from "@/components/world/IsoWorld";
import { HOUSE_TIERS } from "@/data/buildings";
import { GROWTH_STAGES } from "@/data/growth";
import { cn } from "@/lib/utils";


/** Hero visual: a home that improves level by level, the way it does as you learn. */
export function HouseGrowth() {
  const [stage, setStage] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setStage((s) => (s + 1) % GROWTH_STAGES.length), 2600);
    return () => clearInterval(t);
  }, [paused]);

  const tier = HOUSE_TIERS[stage];
  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="relative overflow-hidden rounded-[32px] bg-[#79c784] shadow-[0_40px_80px_-35px_rgba(23,26,61,0.45)] ring-1 ring-black/5">
        <IsoWorld buildings={GROWTH_STAGES[stage]} view="focus" className="aspect-[4/3]" />
        <AnimatePresence mode="wait">
          <motion.div
            key={stage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute left-4 top-4 rounded-2xl bg-white/95 px-4 py-2.5 shadow-soft"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700">Level {tier.level}</p>
            <p className="font-display text-lg font-semibold text-ink">{tier.name}</p>
            <p className="text-xs text-muted">{tier.blurb}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-4 flex items-center gap-2" role="tablist" aria-label="Home levels">
        {HOUSE_TIERS.map((t, i) => (
          <button key={t.level} role="tab" aria-selected={stage === i} onClick={() => setStage(i)} className="group flex-1" aria-label={t.name}>
            <span className={cn("block h-1.5 rounded-full transition-colors", i <= stage ? "bg-violet-600" : "bg-line group-hover:bg-violet-200")} />
            <span className={cn("mt-1.5 hidden text-[11px] font-semibold sm:block", i === stage ? "text-ink" : "text-muted")}>{t.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
