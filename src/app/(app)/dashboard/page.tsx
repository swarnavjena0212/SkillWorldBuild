"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, Flame, Shield, Sparkles, Target, TriangleAlert } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Chip, difficultyTone, Panel, ProgressBar, Ring, SectionTitle } from "@/components/shared/ui";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { Avatar } from "@/components/shared/Avatar";
import { ActivityFeed } from "@/components/shared/ActivityFeed";
import { Countdown, useNow } from "@/components/shared/Countdown";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { IsoWorld } from "@/components/world/IsoWorld";
import { useGameStore } from "@/store/game-store";
import { sqlModule } from "@/modules/skills/sql";
import { accuracy, challengesCompleted, conceptsMastered, defenceStrength, houseTier, levelProgress, skillLevel } from "@/lib/progression";
import { computeChallengeReward } from "@/lib/rewards";
import { getStandings, zoneFor } from "@/lib/league";
import { TIER_MAP } from "@/data/mock-leagues";
import { cn, dateKey, fmt } from "@/lib/utils";

export default function DashboardPage() {
  const s = useGameStore();
  const now = useNow();
  const lp = levelProgress(s.xp);
  const tier = TIER_MAP[s.league.tier];
  const first = s.profile.name.split(" ")[0];
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Welcome back" : "Good evening";

  const daily = s.learning.daily ? sqlModule.getChallenge(s.learning.daily.challengeId) : undefined;
  const dailyDone = !!daily && s.learning.log.some((l) => l.challengeId === daily.id && l.correct && dateKey(new Date(l.at)) === dateKey(new Date(now)));
  const dailyReward = daily
    ? computeChallengeReward({ difficulty: daily.difficulty, correct: true, hintsUsed: 0, alreadyCompleted: s.learning.completed.includes(daily.id), isDaily: true, workshopLevel: s.buildings.workshop, streak: s.streak.current })
    : null;

  const house = houseTier(s.buildings);
  const defence = defenceStrength(s.buildings);
  const recentUpgrades = s.activity.filter((a) => a.kind === "upgrade").slice(0, 2);
  const openDamage = s.world.events.filter((e) => !e.repaired);

  const standings = getStandings({ name: s.profile.name, avatar: s.profile.avatar, points: s.league.points, streak: s.streak.current }, now);
  const me = standings.find((r) => r.isYou)!;
  const zone = zoneFor(me.rank, standings.length, tier);
  const done = challengesCompleted(s);
  const sk = skillLevel(done);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(now - (13 - i) * 86_400_000);
    const k = dateKey(d);
    return { k, xp: s.xpByDay[k] ?? 0, label: d.toLocaleDateString("en-US", { weekday: "narrow" }) };
  });
  const maxXp = Math.max(100, ...days.map((d) => d.xp));

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* A. Welcome */}
      <section className="relative overflow-hidden rounded-[28px] bg-night-900 p-6 text-white shadow-lift lg:col-span-7 sm:p-7">
        <div className="bg-grid absolute inset-0 opacity-50" />
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-violet-600/40 blur-[80px]" />
        <div className="relative flex items-start gap-4">
          <Avatar id={s.profile.avatar} size={64} className="ring-4 ring-white/10" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white/60">{greeting},</p>
            <h2 className="truncate text-3xl font-bold sm:text-4xl">{first}!</h2>
            <p className="mt-1 text-sm text-white/60">{lp.toNext > 0 ? `${fmt(lp.toNext)} XP to level ${lp.level + 1}` : "Max level"}</p>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex items-center gap-3 rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
            <Ring value={lp.pct} size={44} stroke={5} color="#fcc93f" track="rgba(255,255,255,0.12)">
              <span className="font-display text-sm font-bold">{lp.level}</span>
            </Ring>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">Level</p>
              <p className="font-display font-semibold">{lp.level}</p>
            </div>
          </div>
          <div className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">Total XP</p>
            <p className="mt-1 flex items-center gap-1.5 font-display text-xl font-semibold">
              <ResourceIcon kind="xp" size={18} />
              {fmt(s.xp)}
            </p>
          </div>
          <Link href="/leagues" className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10 hover:bg-white/12">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">League</p>
            <p className="mt-1 flex items-center gap-1.5 font-display text-xl font-semibold">
              <LeagueBadge tier={s.league.tier} size={20} /> {tier.name}
            </p>
          </Link>
          <div className="rounded-2xl bg-white/8 p-3 ring-1 ring-white/10">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">Streak</p>
            <p className="mt-1 flex items-center gap-1.5 font-display text-xl font-semibold">
              <Flame className="h-5 w-5 text-orange-400" />
              {s.streak.current} days
            </p>
          </div>
        </div>
        <div className="relative mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-white/5 p-2.5 ring-1 ring-white/10">
          <span className="px-1 text-xs font-bold uppercase tracking-wider text-white/50">Building resources</span>
          {(["wood", "stone", "gold", "gems"] as const).map((k) => (
            <span key={k} className="flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1 text-sm font-bold tabular-nums">
              <ResourceIcon kind={k} size={16} /> {fmt(s.resources[k])}
              <span className="font-semibold capitalize text-white/50">{k}</span>
            </span>
          ))}
        </div>
      </section>

      {/* B. Daily challenge */}
      <section className="relative flex flex-col overflow-hidden rounded-[28px] border-2 border-gold-400 bg-white p-6 shadow-soft lg:col-span-5">
        <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-gold-300/40 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <Chip tone="gold">
            <Sparkles className="h-3 w-3" /> Daily challenge
          </Chip>
          <Chip tone="violet">SQL</Chip>
        </div>
        {daily ? (
          <>
            <h3 className="relative mt-4 text-xl font-semibold leading-snug sm:text-2xl sm:leading-tight">{daily.prompt}</h3>
            <div className="relative mt-4 flex flex-wrap gap-2 text-sm">
              <Chip tone={difficultyTone(daily.difficulty)}>{daily.difficulty}</Chip>
              <Chip>
                <Clock className="h-3 w-3" /> ~{daily.estimatedMinutes} min
              </Chip>
              <Chip>{daily.concept}</Chip>
            </div>
            {dailyReward && (
              <div className="relative mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-surface px-3 py-2.5 text-sm font-bold">
                <span className="text-xs uppercase tracking-wider text-muted">Reward</span>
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

      {/* C. World preview */}
      <section className="overflow-hidden rounded-[28px] border border-line bg-white shadow-soft lg:col-span-7">
        <div className="grid sm:grid-cols-[1.2fr_1fr]">
          <Link href="/world" className="relative block min-h-[240px]" aria-label="Visit My World">
            <IsoWorld buildings={s.buildings} condition={s.world.condition} view="compact" className="absolute inset-0" />
            {openDamage.length > 0 && (
              <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-night-900 shadow">
                <TriangleAlert className="h-3.5 w-3.5" /> Needs repair
              </span>
            )}
          </Link>
          <div className="flex flex-col p-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-600">My World</p>
            <h3 className="text-2xl font-semibold">{house.name}</h3>
            <p className="text-sm text-muted">House level {house.level}</p>
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs font-bold text-muted">
                <span>Building progress</span>
                <span>{house.nextName ? `${house.upgradesToNext} upgrades to ${house.nextName}` : "Maxed"}</span>
              </div>
              <ProgressBar value={house.pct} color="bg-emerald-500" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-surface p-2.5">
                <p className="text-[11px] font-bold uppercase text-muted">Defence</p>
                <p className="flex items-center gap-1 font-display text-lg font-semibold">
                  <Shield className="h-4 w-4 text-sky-500" /> {defence}%
                </p>
              </div>
              <div className="rounded-2xl bg-surface p-2.5">
                <p className="text-[11px] font-bold uppercase text-muted">Condition</p>
                <p className={cn("font-display text-lg font-semibold", s.world.condition < 100 ? "text-amber-600" : "text-emerald-600")}>{s.world.condition}%</p>
              </div>
            </div>
            {recentUpgrades.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {recentUpgrades.map((u) => (
                  <li key={u.id} className="truncate text-muted">
                    <span className="font-bold text-ink">↑</span> {u.title}
                  </li>
                ))}
              </ul>
            )}
            <ButtonLink href="/world" variant="primary" className="mt-auto w-full" icon={<ArrowRight className="h-4 w-4" />}>
              Visit My World
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* D. League */}
      <Panel className="lg:col-span-5">
        <SectionTitle
          kicker="Weekly league"
          title={`${tier.name} League`}
          action={
            <Link href="/leagues" className="text-sm font-bold text-violet-600 hover:underline">
              Leaderboard
            </Link>
          }
        />
        <div className="flex items-center gap-4">
          <LeagueBadge tier={s.league.tier} size={64} />
          <div className="grid flex-1 grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-surface p-2">
              <p className="font-display text-2xl font-bold">#{me.rank}</p>
              <p className="text-[11px] font-bold text-muted">of {standings.length}</p>
            </div>
            <div className="rounded-2xl bg-surface p-2">
              <p className="font-display text-2xl font-bold">{fmt(me.points)}</p>
              <p className="text-[11px] font-bold text-muted">points</p>
            </div>
            <div className="rounded-2xl bg-surface p-2">
              <Countdown className="block font-display text-sm font-bold leading-8" />
              <p className="text-[11px] font-bold text-muted">left</p>
            </div>
          </div>
        </div>
        <p
          className={cn(
            "mt-4 rounded-2xl px-3 py-2 text-sm font-semibold",
            zone === "promotion" ? "bg-emerald-50 text-emerald-700" : zone === "demotion" ? "bg-rose-50 text-rose-700" : "bg-violet-50 text-violet-700",
          )}
        >
          {zone === "promotion"
            ? `▲ You're in the promotion zone! Hold top ${tier.promote} to move up.`
            : zone === "demotion"
              ? "▼ Demotion zone. A couple of challenges will lift you out."
              : `${fmt(standings[Math.max(0, tier.promote - 1)].points - me.points + 1)} points to reach the promotion zone.`}
        </p>
        <ul className="mt-3 space-y-1.5">
          {standings
            .filter((r) => r.rank <= 3 || r.isYou)
            .map((r) => (
              <li key={r.id} className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm", r.isYou && "bg-violet-600 text-white")}>
                <span className="w-6 text-center font-display font-semibold">{r.rank}</span>
                <Avatar id={r.avatar} size={26} />
                <span className="flex-1 truncate font-semibold">{r.isYou ? "You" : r.name}</span>
                <span className="font-bold tabular-nums">{fmt(r.points)}</span>
              </li>
            ))}
        </ul>
      </Panel>

      {/* E. Learning progress */}
      <Panel className="lg:col-span-7">
        <SectionTitle
          kicker="Learning progress"
          title={`SQL · Level ${sk.level} ${sk.label}`}
          action={
            <Link href="/practice" className="text-sm font-bold text-violet-600 hover:underline">
              Practice Arena
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Skill level", `${sk.label}`],
            ["Challenges", fmt(done)],
            ["Accuracy", `${accuracy(s)}%`],
            ["Concepts mastered", `${conceptsMastered(s.learning.completed)}`],
          ].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-surface p-3">
              <p className="text-xs font-bold text-muted">{l}</p>
              <p className="font-display text-2xl font-semibold">{v}</p>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs font-bold text-muted">
            <span>Next skill level</span>
            <span>{sk.nextAt ? `${sk.nextAt - done} challenges to go` : "Top level"}</span>
          </div>
          <ProgressBar value={sk.pct} />
        </div>
        <div className="mt-5">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">XP, last 14 days</p>
          <div className="flex h-28 items-end gap-1.5">
            {days.map((d, i) => (
              <div key={d.k} className="group flex flex-1 flex-col items-center gap-1">
                <div className="relative flex w-full flex-1 items-end">
                  <div
                    className={cn("w-full rounded-lg transition-all", i === days.length - 1 ? "bg-gold-400" : d.xp ? "bg-violet-500/80 group-hover:bg-violet-600" : "bg-surface-2")}
                    style={{ height: `${Math.max(6, (d.xp / maxXp) * 100)}%` }}
                    title={`${d.xp} XP`}
                  />
                </div>
                <span className="text-[10px] font-bold text-muted">{d.label}</span>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      {/* F. Recent activity */}
      <Panel className="lg:col-span-5">
        <SectionTitle kicker="Recent activity" title="Your journey" />
        <ActivityFeed items={s.activity} limit={6} />
      </Panel>
    </div>
  );
}
