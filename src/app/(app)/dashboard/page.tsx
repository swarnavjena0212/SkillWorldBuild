"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Clock, Flame, Hammer, Shield, Sparkles, Target } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Chip, difficultyTone, Panel, SectionTitle } from "@/components/shared/ui";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { Avatar } from "@/components/shared/Avatar";
import { ActivityFeed } from "@/components/shared/ActivityFeed";
import { Countdown, useNow } from "@/components/shared/Countdown";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { RingStat } from "@/components/dashboard/RingStat";
import { XpChart } from "@/components/dashboard/XpChart";
import { PathCarousel } from "@/components/dashboard/PathCarousel";
import { HomeHero } from "@/components/dashboard/HomeHero";
import { NextSteps } from "@/components/dashboard/NextSteps";
import { PlayerAvatar } from "@/components/avatar/PlayerAvatar";
import { useGameStore } from "@/store/game-store";
import { sqlModule } from "@/modules/skills/sql";
import { SQL_CHALLENGES } from "@/modules/skills/sql/challenges";
import { accuracy, challengesCompleted, conceptsMastered, levelProgress, skillLevel, unlockedPathIds } from "@/lib/progression";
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

  const unlocked = unlockedPathIds(sqlModule.paths, s.learning.completed, s.profile.experience);

  const standings = getStandings({ name: s.profile.name, avatar: s.profile.avatar, points: s.league.points, streak: s.streak.current }, now);
  const me = standings.find((r) => r.isYou)!;
  const zone = zoneFor(me.rank, standings.length, tier);
  const done = challengesCompleted(s);
  const projectDone = s.projects["retail-performance"]?.status === "completed";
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
        {/* Greeting */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-center gap-3">
            <PlayerAvatar size={52} className="ring-4 ring-white shadow-soft" />
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-violet-600">{greeting}</p>
              <h2 className="text-2xl font-bold tracking-[-0.02em] sm:text-3xl">Welcome back, {first}!</h2>
              <p className="text-sm text-muted">{lp.toNext > 0 ? `${fmt(lp.toNext)} XP to level ${lp.level + 1}. ` : ""}{dailyDone ? "Today's challenge is done." : "Today's challenge is waiting."}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-bold shadow-soft">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-violet-600 text-[11px] text-white">{lp.level}</span> {fmt(s.xp)} XP
            </span>
            <Link href="/leagues" className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-bold shadow-soft hover:bg-surface">
              <LeagueBadge tier={s.league.tier} size={16} /> {tier.name}
            </Link>
            <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-bold shadow-soft">
              <Flame className="h-4 w-4 text-orange-500" /> {s.streak.current} days
            </span>
          </div>
        </motion.div>

        <HomeHero />

        <NextSteps />

        <PathCarousel completed={s.learning.completed} unlocked={unlocked} />

        <div>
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
                : tier.promote === 0
                  ? me.rank <= 3
                    ? `👑 Top of Diamond. Hold the top 3 for the weekly crown.`
                    : `${fmt(standings[2].points - me.points + 1)} pts to a Diamond crown spot.`
                  : `${fmt(standings[Math.max(0, tier.promote - 1)].points - me.points + 1)} pts to the promotion zone.`}
          </p>
          <ul className="mt-3 space-y-1.5">
            {standings
              .filter((r) => r.rank <= 3 || r.isYou)
              .map((r) => (
                <li key={r.id} className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm", r.isYou && "bg-violet-600 text-white")}>
                  <span className="w-6 text-center font-display font-semibold">{r.rank}</span>
                  {r.isYou ? <PlayerAvatar size={24} /> : <Avatar id={r.avatar} size={24} />}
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
          <p className="font-display text-xl font-bold text-ink">{projectDone ? "More projects are coming" : "Build proof, unlock more"}</p>
          <p className="mt-1 max-w-[220px] text-sm text-muted">
            {projectDone ? "Python, Excel and Strategy projects open next season. Get notified and keep your portfolio growing." : "Pass the Retail Analysis project to earn 60 gold and unlock a home Workspace."}
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-4 py-2 text-sm font-semibold text-white">
            Open projects <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      </aside>
    </div>
  );
}
