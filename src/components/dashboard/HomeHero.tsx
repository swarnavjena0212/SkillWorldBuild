"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check, Hammer, Lock, Shield, Sparkles, TriangleAlert, Wrench } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { IsoWorld } from "@/components/world/IsoWorld";
import { CostList } from "@/components/world/CostList";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { HOUSE_TIERS } from "@/data/buildings";
import { buildingStatus, describeRequirement } from "@/lib/game-economy";
import { defenceStrength, houseTier } from "@/lib/progression";
import { BUILDINGS } from "@/data/buildings";
import { cn } from "@/lib/utils";

const TIER_EMOJI = ["⛺", "🛖", "🏠", "🏡", "🏘️"];

/** The dashboard centrepiece: your home, how far it has come, and the next thing to build. */
export function HomeHero() {
  const s = useGameStore();
  const toast = useUi((u) => u.toast);
  const house = houseTier(s.buildings);
  const defence = defenceStrength(s.buildings);
  const damaged = s.world.events.filter((e) => !e.repaired);

  // Suggest the next step towards the next home level, else any upgrade you can afford now.
  const nextId = house.missing[0]?.id ?? BUILDINGS.find((b) => buildingStatus(s, b.id).canUpgrade)?.id;
  const next = nextId ? buildingStatus(s, nextId) : null;

  function build() {
    if (!next) return;
    const res = s.upgradeBuilding(next.def.id);
    if (res.ok) toast({ tone: "reward", title: `${next.def.name}: ${next.next!.perk}`, body: "Your home just changed." });
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-[32px] bg-[#79c784] shadow-[0_30px_70px_-30px_rgba(23,26,61,0.55)] ring-1 ring-black/5"
    >
      <Link href="/world" aria-label="Open My World" className="block">
        <IsoWorld buildings={s.buildings} condition={s.world.condition} view="focus" className="h-[340px] sm:h-[420px]" />
      </Link>

      {/* soft vignette for legibility */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-night-950/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-night-950/80 via-night-950/40 to-transparent" />

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 sm:p-6">
        <div className="text-white">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">My home</p>
          <h2 className="mt-1 text-3xl font-bold tracking-[-0.02em] drop-shadow sm:text-4xl">
            {TIER_EMOJI[house.level - 1]} {house.name}
          </h2>
          <p className="text-sm font-semibold text-white/80">
            Level {house.level} of 5 · {house.blurb}
          </p>
        </div>
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <span className="flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-sm font-bold text-ink shadow">
            <Shield className="h-4 w-4 text-sky-500" /> {defence}% defence
          </span>
          {damaged.length ? (
            <Link href="/calamities" className="flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-sm font-bold text-night-900 shadow hover:bg-amber-300">
              <TriangleAlert className="h-4 w-4" /> {s.world.condition}% · repair
            </Link>
          ) : (
            <span className="rounded-full bg-emerald-500 px-3 py-1 text-sm font-bold text-white shadow">100% condition</span>
          )}
        </div>
      </div>

      {/* bottom: level track + next build */}
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
          <ol className="flex items-center gap-1.5" aria-label="Home levels">
            {HOUSE_TIERS.map((t, i) => {
              const reached = t.level <= house.level;
              const current = t.level === house.level;
              return (
                <li key={t.level} className="flex flex-1 flex-col items-center gap-1">
                  <span
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-full text-base ring-2 transition sm:h-10 sm:w-10",
                      current ? "scale-110 bg-gold-400 ring-white" : reached ? "bg-white ring-white/60" : "bg-white/15 ring-white/20 grayscale",
                    )}
                    title={t.name}
                  >
                    {TIER_EMOJI[i]}
                  </span>
                  <span className={cn("hidden text-center text-[10px] font-bold leading-tight sm:block", current ? "text-gold-300" : reached ? "text-white" : "text-white/50")}>{t.name}</span>
                  {i < HOUSE_TIERS.length - 1 && <span className="sr-only">then</span>}
                </li>
              );
            })}
          </ol>

          <div className="rounded-2xl bg-white/95 p-3 text-ink shadow-lift backdrop-blur lg:w-[330px]">
            {next ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-violet-600">{house.nextName ? `Next: ${house.nextName}` : "Keep improving"}</p>
                  {house.nextName && <span className="text-xs font-bold text-muted">{Math.round(house.pct * 100)}%</span>}
                </div>
                <p className="mt-0.5 font-semibold">
                  {next.def.name}: {next.next?.perk ?? "Maxed"}
                </p>
                {house.nextName && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <motion.div className="h-full rounded-full bg-emerald-500" initial={{ width: 0 }} animate={{ width: `${house.pct * 100}%` }} transition={{ duration: 0.9 }} />
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between gap-2">
                  {next.next && (next.unlocked ? <CostList cost={next.next.cost} have={s.resources} size="sm" /> : <span className="flex items-center gap-1 text-xs font-semibold text-amber-700"><Lock className="h-3.5 w-3.5" />{describeRequirement(next.next.requirement!)}</span>)}
                  {next.canUpgrade ? (
                    <Button size="sm" variant="gold" onClick={build} icon={<Hammer className="h-4 w-4" />}>
                      Build
                    </Button>
                  ) : (
                    <ButtonLink href={next.unlocked ? "/practice" : "/world"} size="sm" variant="secondary" icon={<Sparkles className="h-4 w-4" />}>
                      {next.unlocked ? "Earn" : "View"}
                    </ButtonLink>
                  )}
                </div>
              </>
            ) : (
              <p className="flex items-center gap-2 font-semibold text-emerald-700">
                <Check className="h-5 w-5" /> Every room built. A true family home.
              </p>
            )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <ButtonLink href="/world" variant="primary" size="sm" className="rounded-full" icon={<ArrowRight className="h-4 w-4" />}>
            Enter My World
          </ButtonLink>
          {damaged.length > 0 && (
            <ButtonLink href="/calamities" variant="dark" size="sm" className="rounded-full" icon={<Wrench className="h-4 w-4" />}>
              Repair {damaged.length} {damaged.length === 1 ? "event" : "events"}
            </ButtonLink>
          )}
        </div>
      </div>
    </motion.section>
  );
}
