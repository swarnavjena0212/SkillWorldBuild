"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Flame, HeartPulse, Shield, Target, TriangleAlert } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { Avatar } from "@/components/shared/Avatar";
import { Button, ButtonLink } from "@/components/shared/Button";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { IsoWorld } from "@/components/world/IsoWorld";
import { useHydrated } from "@/store/use-hydrated";
import { useUi } from "@/store/ui-store";
import { createPersonaState, PERSONAS } from "@/data/mock-user";
import { TIER_MAP } from "@/data/mock-leagues";
import { getStandings } from "@/lib/league";
import { accuracy, challengesCompleted, defenceStrength, houseTier } from "@/lib/progression";
import { CALAMITIES, computeForecast, weeklyEventType } from "@/lib/calamity";
import { WEEK_MS, weekBounds } from "@/lib/league";
import { cn, recentWards } from "@/lib/utils";
import { playAsPersona } from "@/lib/session";
import { useNow } from "@/components/shared/Countdown";
import type { PersonaId } from "@/types/state";
import { backendHealth, type Health } from "@/lib/api";
import { FeatureLauncher } from "@/components/demo/FeatureLauncher";
import { SystemStatus } from "@/components/demo/SystemStatus";
import { DemoScript } from "@/components/demo/DemoScript";

const TONE = {
  emerald: { chip: "bg-night-900/85 text-emerald-300 ring-emerald-400/50", bar: "from-emerald-400 to-emerald-600" },
  amber: { chip: "bg-night-900/85 text-amber-300 ring-amber-400/50", bar: "from-amber-400 to-orange-500" },
  rose: { chip: "bg-night-900/85 text-rose-300 ring-rose-400/50", bar: "from-rose-400 to-rose-600" },
};

function usePersonaSnapshots(ready: boolean, now: number) {
  return useMemo(() => {
    if (!ready) return null;
    const type = weeklyEventType(Math.floor(weekBounds(now).start / WEEK_MS));
    return PERSONAS.map((meta) => {
      const s = createPersonaState(meta.id, now);
      const rows = getStandings({ name: s.profile.name, avatar: s.profile.avatar, points: s.league.points, streak: s.streak.current }, now);
      const me = rows.find((r) => r.isYou)!;
      const defence = defenceStrength(s.buildings);
      const forecast = computeForecast({
        type,
        rank: me.rank,
        cohortSize: rows.length,
        wards: recentWards(s.wardDays, now).length,
        defence,
        counterLevels: CALAMITIES[type].counteredBy.reduce((a, b) => a + s.buildings[b], 0),
      });
      return { meta, s, rank: me.rank, total: rows.length, defence, forecast, house: houseTier(s.buildings), open: s.world.events.filter((e) => !e.repaired).length };
    });
  }, [ready, now]);
}

function PersonaGrid() {
  const router = useRouter();
  const toast = useUi((u) => u.toast);
  const now = useNow(60_000);
  const snaps = usePersonaSnapshots(true, now);
  const [loading, setLoading] = useState<PersonaId | null>(null);

  async function play(id: PersonaId, name: string) {
    setLoading(id);
    try {
      await playAsPersona(id);
      toast({ tone: "reward", title: `Playing as ${name}`, body: "Switch players any time from the profile menu." });
      router.push("/dashboard");
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't load that demo player", body: e instanceof Error ? e.message : undefined });
      setLoading(null);
    }
  }

  return (
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {PERSONAS.map((meta, i) => {
            const snap = snaps?.[i];
            const tone = TONE[meta.tone];
            return (
              <motion.article
                key={meta.id}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.1, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.04] transition hover:-translate-y-1 hover:border-white/20"
              >
                <div className="relative h-52 bg-[#79c784]">
                  {snap && <IsoWorld buildings={snap.s.buildings} condition={snap.s.world.condition} view="focus" className="absolute inset-0" />}
                  <span className={cn("absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold ring-1 backdrop-blur", tone.chip)}>{meta.habit}</span>
                  {snap && snap.open > 0 && (
                    <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-night-900">
                      <TriangleAlert className="h-3.5 w-3.5" /> {snap.open} repairs
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-3">
                    <Avatar id={meta.avatar} size={48} />
                    <div className="min-w-0">
                      <h2 className="text-xl font-semibold">{meta.name}</h2>
                      <p className="text-sm text-white/55">{snap ? `${snap.house.name} · House level ${snap.house.level}` : "…"}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-white/65">{meta.summary}</p>

                  {snap && (
                    <>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <div className="rounded-2xl bg-white/5 p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-white/45">League rank</p>
                          <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-semibold">
                            <LeagueBadge tier={snap.s.league.tier} size={18} />#{snap.rank} <span className="text-sm text-white/50">/ {snap.total}</span>
                          </p>
                          <p className="text-xs text-white/50">{TIER_MAP[snap.s.league.tier].name}</p>
                        </div>
                        <div className="rounded-2xl bg-white/5 p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-white/45">Streak</p>
                          <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-semibold">
                            <Flame className="h-4 w-4 text-orange-400" /> {snap.s.streak.current} days
                          </p>
                          <p className="text-xs text-white/50">{recentWards(snap.s.wardDays, now).length} wards in last 7 days</p>
                        </div>
                        <div className="rounded-2xl bg-white/5 p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-white/45">Learning</p>
                          <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-semibold">
                            <Target className="h-4 w-4 text-violet-300" /> {challengesCompleted(snap.s)}
                          </p>
                          <p className="text-xs text-white/50">{accuracy(snap.s)}% accuracy</p>
                        </div>
                        <div className="rounded-2xl bg-white/5 p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-white/45">House</p>
                          <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-semibold">
                            <HeartPulse className={cn("h-4 w-4", snap.s.world.condition < 80 ? "text-rose-400" : "text-emerald-400")} /> {snap.s.world.condition}%
                          </p>
                          <p className="flex items-center gap-1 text-xs text-white/50">
                            <Shield className="h-3 w-3" /> {snap.defence}% defence
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 rounded-2xl bg-white/5 p-3">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-white/75">This week&apos;s {CALAMITIES[snap.forecast.type].name.toLowerCase()}</span>
                          <span className="font-bold">−{snap.forecast.damage}% expected</span>
                        </div>
                        <div className="mt-2 flex gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <span key={n} className={cn("h-2 flex-1 rounded-full", n <= snap.forecast.intensity ? `bg-gradient-to-r ${tone.bar}` : "bg-white/10")} />
                          ))}
                        </div>
                        <p className="mt-1.5 text-xs text-white/50">
                          Intensity {snap.forecast.intensity}/5 · defences absorb {Math.round(snap.forecast.mitigation * 100)}%
                        </p>
                      </div>
                    </>
                  )}

                  <Button variant={meta.tone === "emerald" ? "emerald" : meta.tone === "amber" ? "gold" : "primary"} className="mt-5 w-full rounded-full" onClick={() => play(meta.id, meta.name.split(" ")[0])} disabled={!!loading}>
                    {loading === meta.id ? "Loading…" : <>Play as {meta.name.split(" ")[0]} <ArrowRight className="h-4 w-4" /></>}
                  </Button>
                </div>
              </motion.article>
            );
          })}
        </div>
  );
}

function useHealth() {
  const [health, setHealth] = useState<Health | null | undefined>(undefined);
  useEffect(() => {
    void backendHealth().then(setHealth);
  }, []);
  return health;
}

function Portal() {
  const health = useHealth();
  const backendLive = health === undefined ? null : !!health;
  const voiceLive = health === undefined ? null : health?.voice === "gnani";
  return (
    <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_340px]">
      <FeatureLauncher backendLive={backendLive} voiceLive={voiceLive} />
      <aside className="space-y-5">
        <SystemStatus />
        <DemoScript />
      </aside>
    </div>
  );
}

export default function DemoPage() {
  const hydrated = useHydrated();

  return (
    <div className="min-h-screen overflow-x-clip bg-night-950 text-white">
      <div className="bg-grid pointer-events-none fixed inset-0 opacity-30" />
      <div className="pointer-events-none fixed -left-40 top-20 h-[420px] w-[420px] rounded-full bg-violet-600/25 blur-[140px]" />

      <header className="relative mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo dark />
        <div className="flex gap-2">
          <ButtonLink href="/signup" variant="dark" size="sm" className="hidden rounded-full sm:inline-flex">
            Create a real account
          </ButtonLink>
          <ButtonLink href="/" variant="dark" size="sm" className="rounded-full">
            Back to site
          </ButtonLink>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mx-auto max-w-3xl pt-8 text-center">
          <span className="inline-flex rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">Demo portal</span>
          <h1 className="mt-4 text-4xl font-bold tracking-[-0.03em] sm:text-6xl">Try all of SkillSprint. No sign-up.</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-white/60">Pick a demo learner and jump straight into any feature: the home, the SQL arena, leagues, the AI mentor by text or voice, and the avatar studio.</p>
        </motion.div>

        {hydrated ? <Portal /> : <div className="mt-12 h-[520px] animate-pulse rounded-[28px] bg-white/[0.03]" />}

        <section id="compare" className="mt-20 scroll-mt-6">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">Compare the players</span>
            <h2 className="mt-4 text-3xl font-bold tracking-[-0.03em] sm:text-5xl">Same rules. Different habits.</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-white/60">Three learners, one week. See how practising every day, most days, or rarely changes their rank, their home and how hard this week&apos;s event hits.</p>
          </div>
          {hydrated ? <PersonaGrid /> : <div className="mt-12 h-[640px] animate-pulse rounded-[28px] bg-white/[0.03]" />}
          <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-white/45">
            Even the least consistent player never loses what they built: damage is cosmetic, stops at 40% condition, and a one-minute recovery challenge repairs it.
          </p>
        </section>

        <p className="mx-auto mt-12 max-w-2xl text-center text-xs text-white/40">
          Demo players are sample learners with generated history. Each one is a separate account on this server, and anything you do while playing them can be reset from the profile menu.
        </p>
      </main>
    </div>
  );
}
