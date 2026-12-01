"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Clock, Flame, Hammer, Shield, Sparkles, Target, TriangleAlert } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Chip, difficultyTone, Panel, ProgressBar, SectionTitle } from "@/components/shared/ui";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { Avatar } from "@/components/shared/Avatar";
import { ActivityFeed } from "@/components/shared/ActivityFeed";
import { Countdown, useNow } from "@/components/shared/Countdown";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { IsoWorld } from "@/components/world/IsoWorld";
import { RingStat } from "@/components/dashboard/RingStat";
import { XpChart } from "@/components/dashboard/XpChart";
import { PathCarousel } from "@/components/dashboard/PathCarousel";
import { useGameStore } from "@/store/game-store";
import { sqlModule } from "@/modules/skills/sql";
import { SQL_CHALLENGES } from "@/modules/skills/sql/challenges";
import { accuracy, challengesCompleted, conceptsMastered, defenceStrength, houseTier, levelProgress, skillLevel, unlockedPathIds } from "@/lib/progression";
import { computeChallengeReward } from "@/lib/rewards";
import { getStandings, zoneFor } from "@/lib/league";
import { TIER_MAP } from "@/data/mock-leagues";
import { cn, dateKey, fmt } from "@/lib/utils";

const TOTAL_CONCEPTS = new Set(SQL_CHALLENGES.map((c) => c.concept)).size;

export default function DashboardPage() {
  const s = useGameStore();
  const now = useNow();
  const lp = levelProgress(s.xp);
  const tier = TIER_MAP[s.league.tier];
  const first = s.profile.name.split(" ")[0];
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const daily = s.learning.daily ? sqlModule.getChallenge(s.learning.daily.challengeId) : undefined;
  const dailyDone = !!daily && s.learning.log.some((l) => l.challengeId === daily.id && l.correct && dateKey(new Date(l.at)) === dateKey(new Date(now)));
  const dailyReward = daily
    ? computeChallengeReward({ difficulty: daily.difficulty, correct: true, hintsUsed: 0, alreadyCompleted: s.learning.completed.includes(daily.id), isDaily: true, workshopLevel: s.buildings.workshop, streak: s.streak.current })
    : null;

  const house = houseTier(s.buildings);
  const defence = defenceStrength(s.buildings);
  const openDamage = s.world.events.filter((e) => !e.repaired);
  const unlocked = unlockedPathIds(sqlModule.paths, s.learning.completed, s.profile.experience);

  const standings = getStandings({ name: s.profile.name, avatar: s.profile.avatar, points: s.league.points, streak: s.streak.current }, now);
  const me = standings.find((r) => r.isYou)!;
  const zone = zoneFor(me.rank, standings.length, tier);
  const done = challengesCompleted(s);
  const sk = skillLevel(done);

  const days = (n: number) =>
    Array.from({ length: n }, (_, i) => {
      const d = new Date(now - (n - 1 - i) * 86_400_000);
      return { label: d.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 3).toLowerCase(), value: s.xpByDay[dateKey(d)] ?? 0 };
    });

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      {/* ================= LEFT ================= */}
      <div className="min-w-0 space-y-5">
        {/* Greeting banner */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-violet-600 via-violet-700 to-night-800 p-6 text-white shadow-lift sm:p-8"
        >
          <div className="bg-grid absolute inset-0 opacity-30" />
          <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-fuchsia-400/30 blur-[70px]" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">{greeting}</p>
              <h2 className="mt-1 text-3xl font-bold tracking-[-0.02em] sm:text-4xl">Welcome back, {first}!</h2>
              <p className="mt-2 max-w-md text-white/75">
                {lp.toNext > 0 ? <>You&apos;re <b className="text-white">{fmt(lp.toNext)} XP</b> from level {lp.level + 1}. </> : null}
                {dailyDone ? "Today's challenge is done. Nice work!" : "Today's challenge is waiting."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-bold backdrop-blur">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-gold-400 text-[11px] text-night-900">{lp.level}</span> Level {lp.level}
                </span>
                <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-bold backdrop-blur">
                  <ResourceIcon kind="xp" size={14} /> {fmt(s.xp)} XP
                </span>
                <Link href="/leagues" className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-bold backdrop-blur hover:bg-white/25">
                  <LeagueBadge tier={s.league.tier} size={14} /> {tier.name}
                </Link>
                <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-bold backdrop-blur">
                  <Flame className="h-4 w-4 text-orange-300" /> {s.streak.current} days
                </span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {daily && !dailyDone && (
                  <ButtonLink href={`/practice/${daily.id}`} variant="gold" className="rounded-full" icon={<Target className="h-4 w-4" />}>
                    Resume daily challenge
                  </ButtonLink>
                )}
                <ButtonLink href="/world" variant="dark" className="rounded-full">
                  Visit My World <ArrowRight className="h-4 w-4" />
                </ButtonLink>
              </div>
            </div>
            {/* illustration */}
            <div className="relative mx-auto h-44 w-52 shrink-0 sm:mx-0">
              <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} className="absolute left-1/2 top-2 -translate-x-1/2">
                <Avatar id={s.profile.avatar} size={132} className="shadow-[0_20px_50px_-10px_rgba(0,0,0,0.5)] ring-4 ring-white/20" />
              </motion.div>
              {(
                [
                  ["wood", "left-0 top-6", 0],
                  ["stone", "right-0 top-12", 0.6],
                  ["gold", "bottom-2 left-6", 1.2],
                ] as const
              ).map(([k, pos, d]) => (
                <motion.span
                  key={k}
                  animate={{ y: [0, -6, 0] }}
                  transition={{ duration: 3, repeat: Infinity, delay: d, ease: "easeInOut" }}
                  className={`absolute ${pos} flex items-center gap-1 rounded-2xl bg-white px-2.5 py-1.5 text-sm font-bold text-ink shadow-lift`}
                >
                  <ResourceIcon kind={k} size={16} /> {fmt(s.resources[k])}
                </motion.span>
              ))}
            </div>
          </div>
        </motion.section>

        <PathCarousel completed={s.learning.completed} unlocked={unlocked} />

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Daily challenge */}
          <section className="relative flex flex-col overflow-hidden rounded-[28px] border-2 border-gold-400 bg-white p-6 shadow-soft">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-gold-300/40 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <Chip tone="gold">
                <Sparkles className="h-3 w-3" /> Daily challenge
              </Chip>
              <Chip tone="violet">SQL</Chip>
            </div>
            {daily ? (
              <>
                <h3 className="relative mt-4 text-xl font-semibold leading-snug">{daily.prompt}</h3>
                <div className="relative mt-3 flex flex-wrap gap-2 text-sm">
                  <Chip tone={difficultyTone(daily.difficulty)}>{daily.difficulty}</Chip>
                  <Chip>
                    <Clock className="h-3 w-3" /> ~{daily.estimatedMinutes} min
                  </Chip>
                  <Chip>{daily.concept}</Chip>
                </div>
                {dailyReward && (
                  <div className="relative mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-surface px-3 py-2.5 text-sm font-bold">
                    <span className="flex items-center gap-1">
                      <ResourceIcon kind="xp" size={15} /> {dailyReward.xp} XP
                    </span>
                    {!!dailyReward.wood && (
                      <span className="flex items-center gap-1">
                        <ResourceIcon kind="wood" size={15} /> {dailyReward.wood}
                      </span>
                    )}
                    {!!dailyReward.stone && (
                      <span className="flex items-center gap-1">
                        <ResourceIcon kind="stone" size={15} /> {dailyReward.stone}
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-sky-600">
                      <Shield className="h-4 w-4" /> +1 ward
                    </span>
                  </div>
                )}
                <div className="relative mt-auto pt-5">
                  {dailyDone ? (
                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-3">
                      <span className="flex items-center gap-2 font-bold text-emerald-700">
                        <CheckCircle2 className="h-5 w-5" /> Done for today!
                      </span>
                      <ButtonLink href="/practice" variant="secondary" size="sm">
                        Keep practising
                      </ButtonLink>
                    </div>
                  ) : (
                    <ButtonLink href={`/practice/${daily.id}`} variant="gold" size="lg" className="w-full" icon={<Target className="h-5 w-5" />}>
                      Start Challenge
                    </ButtonLink>
                  )}
                </div>
              </>
            ) : (
              <p className="mt-4 text-muted">Preparing today&apos;s challenge…</p>
            )}
          </section>

          {/* World preview */}
          <section className="flex flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-soft">
            <Link href="/world" className="relative block h-44" aria-label="Visit My World">
              <IsoWorld buildings={s.buildings} condition={s.world.condition} view="compact" className="absolute inset-0 transition duration-500 hover:scale-[1.03]" />
              {openDamage.length > 0 && (
                <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-night-900 shadow">
                  <TriangleAlert className="h-3.5 w-3.5" /> Needs repair
                </span>
              )}
            </Link>
            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-600">My World · Lv {house.level}</p>
                  <h3 className="text-xl font-semibold">{house.name}</h3>
                </div>
                <div className="text-right text-sm font-bold">
                  <p className="flex items-center justify-end gap-1">
                    <Shield className="h-4 w-4 text-sky-500" /> {defence}%
                  </p>
                  <p className={cn(s.world.condition < 100 ? "text-amber-600" : "text-emerald-600")}>{s.world.condition}% condition</p>
                </div>
              </div>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-xs font-bold text-muted">
                  <span>Building progress</span>
                  <span>{house.nextName ? `${house.upgradesToNext} upgrades to ${house.nextName}` : "Maxed"}</span>
                </div>
                <ProgressBar value={house.pct} color="bg-emerald-500" />
              </div>
              <ButtonLink href="/world" variant="primary" className="mt-4 w-full" icon={<Hammer className="h-4 w-4" />}>
                Build & upgrade
              </ButtonLink>
            </div>
          </section>
        </div>

        <Panel>
          <SectionTitle kicker="Recent activity" title="Your journey" />
          <ActivityFeed items={s.activity} limit={6} />
        </Panel>
      </div>

      {/* ================= RIGHT ================= */}
      <aside className="min-w-0 space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <RingStat tone="violet" value={done} max={sk.nextAt ?? done} display={done} sub={sk.nextAt ? `/${sk.nextAt}` : undefined} label="Challenges completed" />
          <RingStat tone="emerald" value={accuracy(s)} max={100} display={`${accuracy(s)}%`} label="Accuracy" delay={0.06} />
          <RingStat tone="sky" value={conceptsMastered(s.learning.completed)} max={TOTAL_CONCEPTS} display={conceptsMastered(s.learning.completed)} sub={`/${TOTAL_CONCEPTS}`} label="Concepts mastered" delay={0.12} />
          <RingStat tone="gold" value={s.streak.current} max={Math.max(7, s.streak.best)} display={s.streak.current} sub="days" label="Daily streak" delay={0.18} />
        </div>

        <Panel className="p-5 sm:p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-600">Your statistics</p>
              <h3 className="font-display text-xl font-semibold">
                SQL · Level {sk.level} {sk.label}
              </h3>
            </div>
          </div>
          <XpChart series={{ "7 days": days(7), "14 days": days(14) }} />
        </Panel>

        {/* League */}
        <Panel className="p-5 sm:p-5">
          <div className="flex items-center gap-3">
            <LeagueBadge tier={s.league.tier} size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-600">Weekly league</p>
              <p className="font-display text-lg font-semibold">
                #{me.rank} of {standings.length} · {fmt(me.points)} pts
              </p>
            </div>
            <Link href="/leagues" className="text-sm font-bold text-violet-600 hover:underline">
              Board
            </Link>
          </div>
          <p className="mt-2 text-xs font-semibold text-muted">
            <Countdown className="font-bold text-ink" /> left this week
          </p>
          <p
            className={cn(
              "mt-3 rounded-2xl px-3 py-2 text-sm font-semibold",
              zone === "promotion" ? "bg-emerald-50 text-emerald-700" : zone === "demotion" ? "bg-rose-50 text-rose-700" : "bg-violet-50 text-violet-700",
            )}
          >
            {zone === "promotion"
              ? `▲ Promotion zone! Hold top ${tier.promote}.`
              : zone === "demotion"
                ? "▼ Demotion zone. A couple of challenges will lift you out."
                : `${fmt(standings[Math.max(0, tier.promote - 1)].points - me.points + 1)} pts to the promotion zone.`}
          </p>
          <ul className="mt-3 space-y-1.5">
            {standings
              .filter((r) => r.rank <= 3 || r.isYou)
              .map((r) => (
                <li key={r.id} className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm", r.isYou && "bg-violet-600 text-white")}>
                  <span className="w-6 text-center font-display font-semibold">{r.rank}</span>
                  <Avatar id={r.avatar} size={24} />
                  <span className="flex-1 truncate font-semibold">{r.isYou ? "You" : r.name}</span>
                  <span className="font-bold tabular-nums">{fmt(r.points)}</span>
                </li>
              ))}
          </ul>
        </Panel>

        {/* Promo */}
        <Link href="/projects" className="group relative block overflow-hidden rounded-[28px] bg-gradient-to-br from-violet-100 to-fuchsia-50 p-6 ring-1 ring-violet-200 transition hover:-translate-y-0.5 hover:shadow-lift">
          <div className="absolute -bottom-6 -right-4 grid h-28 w-28 rotate-12 place-items-center rounded-[28px] bg-gradient-to-br from-violet-500 to-violet-700 text-white shadow-lift transition duration-500 group-hover:rotate-6">
            <Hammer className="h-12 w-12" />
          </div>
          <p className="font-display text-xl font-bold text-ink">Build proof, unlock more</p>
          <p className="mt-1 max-w-[220px] text-sm text-muted">Pass the Retail Analysis project to earn 60 gold and unlock the Workshop in your world.</p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white">
            Open projects <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      </aside>
    </div>
  );
}
