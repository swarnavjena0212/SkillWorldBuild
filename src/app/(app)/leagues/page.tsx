"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowUp, Crosshair, Lock, Minus, Timer, Users } from "lucide-react";
import { Chip, Panel, SectionTitle } from "@/components/shared/ui";
import { ArenaStage, ArenaTabs, ArenaTitle, cut } from "@/components/arena/Arena";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { Countdown, useNow } from "@/components/shared/Countdown";
import { LeagueBadge } from "@/components/leagues/LeagueBadge";
import { Leaderboard } from "@/components/leagues/Leaderboard";
import { useGameStore } from "@/store/game-store";
import { LEAGUE_TIERS, TIER_MAP } from "@/data/mock-leagues";
import { getStandings, zoneFor } from "@/lib/league";
import { cn, fmt } from "@/lib/utils";

type Tab = "week" | "friends" | "season";
const TABS = [
  ["week", "This week"],
  ["friends", "Friends"],
  ["season", "Season"],
] as const;

export default function LeaguesPage() {
  const s = useGameStore();
  const now = useNow(30_000);
  const [tab, setTab] = useState<Tab>("week");
  const tier = TIER_MAP[s.league.tier];
  const standings = getStandings({ name: s.profile.name, avatar: s.profile.avatar, points: s.league.points, streak: s.streak.current }, now);
  const me = standings.find((r) => r.isYou)!;
  const zone = zoneFor(me.rank, standings.length, tier);
  const bestIdx = Math.max(tier.index, ...s.league.history.map((h) => TIER_MAP[h.tier].index));

  return (
    <div className="space-y-5">
      {/* hero */}
      <section className="relative overflow-hidden rounded-[28px] bg-night-900 p-6 text-white shadow-lift sm:p-8">
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full blur-[90px]" style={{ background: `${tier.color}55` }} />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
          <LeagueBadge tier={tier.id} size={110} className="drop-shadow-[0_10px_30px_rgba(0,0,0,0.4)]" />
          <div className="flex-1">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-white/50">Weekly league</p>
            <h2 className="text-4xl font-bold">{tier.name} League</h2>
            <p className="mt-1 max-w-lg text-white/70">{tier.description}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Chip tone="dark">
                <Users className="h-3 w-3" /> {standings.length} players
              </Chip>
              {tier.promote > 0 && <Chip tone="emerald">Top {tier.promote} promote</Chip>}
              {tier.demote > 0 && <Chip tone="rose">Bottom {tier.demote} demote</Chip>}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 md:w-[360px]">
            <div className="rounded-2xl bg-white/8 p-3 text-center ring-1 ring-white/10">
              <p className="font-display text-3xl font-bold">#{me.rank}</p>
              <p className="text-xs font-bold text-white/50">Rank</p>
            </div>
            <div className="rounded-2xl bg-white/8 p-3 text-center ring-1 ring-white/10">
              <p className="font-display text-3xl font-bold">{fmt(me.points)}</p>
              <p className="text-xs font-bold text-white/50">Points</p>
            </div>
            <div className="rounded-2xl bg-white/8 p-3 text-center ring-1 ring-white/10">
              <Timer className="mx-auto h-5 w-5 text-gold-300" />
              <Countdown className="mt-1 block text-xs font-bold" />
            </div>
          </div>
        </div>
        <p
          className={cn(
            "relative mt-5 rounded-2xl px-4 py-3 text-sm font-semibold",
            zone === "promotion" ? "bg-emerald-400/15 text-emerald-200" : zone === "demotion" ? "bg-rose-400/15 text-rose-200" : "bg-white/8 text-white/80",
          )}
        >
          {zone === "promotion"
            ? `You're on track for ${LEAGUE_TIERS[tier.index + 1]?.name ?? "the crown"}. Keep solving to hold your spot.`
            : zone === "demotion"
              ? "You're in the demotion zone. Two Medium challenges should lift you clear. Leagues never touch your house or XP."
              : tier.promote === 0
                ? me.rank <= 3
                  ? "You're in the top 3 of Diamond, on course for this week's crown."
                  : `You need ${fmt(standings[2].points - me.points + 1)} more points for a top-3 crown spot.`
                : `You need ${fmt(standings[Math.max(0, tier.promote - 1)].points - me.points + 1)} more points for the promotion zone. A Hard challenge is worth 35+.`}
        </p>
      </section>

      {/* tiers */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {LEAGUE_TIERS.map((t) => {
          const current = t.id === tier.id;
          const reached = t.index <= bestIdx;
          return (
            <Link
              key={t.id}
              href={`/leagues/${t.id}`}
              className={cn("group flex items-center gap-3 rounded-3xl border bg-white p-3 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift", current ? "border-2 border-violet-500" : "border-line")}
            >
              <LeagueBadge tier={t.id} size={42} locked={!reached} />
              <div className="min-w-0">
                <p className="font-display font-semibold">{t.name}</p>
                <p className="text-xs font-semibold text-muted">{current ? "You are here" : reached ? "Reached" : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" /> Locked</span>}</p>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        {(() => {
          const header = (
            <div className="mb-4">
              <ArenaTitle title={tab === "week" ? `Top ${standings.length}` : tab === "friends" ? "Friends" : "Season"} sub={`${tier.name} League`} />
              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="leading-tight">
                  <p className="text-[11px] font-semibold text-sky-100/70">Tournament ends in</p>
                  <Countdown className="font-display text-xl font-black italic tabular-nums tracking-wide" />
                </div>
                {tab === "week" && (
                  <button
                    onClick={() => document.getElementById("my-rank")?.scrollIntoView({ behavior: "smooth", block: "center" })}
                    className="inline-flex items-center gap-1.5 bg-teal-300 px-3 py-1.5 text-sm font-black uppercase tracking-wide text-night-950 transition hover:bg-teal-200"
                    style={cut(8)}
                  >
                    <Crosshair className="h-4 w-4" /> Jump to me
                  </button>
                )}
              </div>
              <div className="mt-3">
                <ArenaTabs tabs={TABS} value={tab} onChange={setTab} />
              </div>
            </div>
          );
          return tab === "week" ? (
            <Leaderboard rows={standings} tier={tier} header={header} />
          ) : (
            <ArenaStage className="!p-3 sm:!p-5">
              {header}
              <div className="grid place-items-center py-14 text-center">
                <Users className="h-10 w-10 text-sky-200/60" />
                <p className="mt-3 font-display text-xl font-black uppercase italic">{tab === "friends" ? "Friends leagues are coming soon" : "30-day seasons are coming soon"}</p>
                <p className="mt-1 max-w-sm text-sm text-sky-100/70">
                  {tab === "friends" ? "Invite friends and neighbours to race each other in a private weekly table." : "Seasons will combine your weekly results into a season rank with exclusive cosmetic rewards."}
                </p>
              </div>
            </ArenaStage>
          );
        })()}

        <aside className="space-y-5">
          <Panel>
            <SectionTitle kicker="Weekly rewards" title={`${tier.name} prizes`} />
            <ul className="space-y-2">
              {tier.rewards.map((r) => (
                <li key={r.place} className="flex items-center justify-between rounded-2xl bg-surface px-3 py-2.5">
                  <span className="font-bold">{r.place}</span>
                  <span className="flex items-center gap-3 text-sm font-bold">
                    <span className="flex items-center gap-1">
                      <ResourceIcon kind="xp" size={14} />
                      {r.xp}
                    </span>
                    <span className="flex items-center gap-1">
                      <ResourceIcon kind="gold" size={14} />
                      {r.gold}
                    </span>
                    {r.gems && (
                      <span className="flex items-center gap-1">
                        <ResourceIcon kind="gems" size={14} />
                        {r.gems}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <SectionTitle kicker="Scoring" title="How points work" />
            <ul className="space-y-2 text-sm">
              {[
                ["Easy / Medium / Hard correct", "10 / 20 / 35"],
                ["Streak bonus per challenge", "+1 per day, max +10"],
                ["Completing a project", "+80"],
                ["Wrong answers & replays", "0"],
              ].map(([a, b]) => (
                <li key={a} className="flex justify-between gap-3">
                  <span className="text-muted">{a}</span>
                  <span className="font-bold">{b}</span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <SectionTitle kicker="League history" title="Past weeks" />
            {s.league.history.length === 0 ? (
              <p className="text-sm text-muted">Finish your first week to see your history here.</p>
            ) : (
              <ul className="space-y-2">
                {s.league.history.map((h, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2">
                    <LeagueBadge tier={h.tier} size={26} />
                    <span className="flex-1">
                      <span className="block text-sm font-bold">
                        {TIER_MAP[h.tier].name} · #{h.rank}
                      </span>
                      <span className="text-xs text-muted">
                        {h.week} · {fmt(h.points)} pts
                      </span>
                    </span>
                    <Chip tone={h.outcome === "promoted" ? "emerald" : h.outcome === "demoted" ? "rose" : "neutral"}>
                      {h.outcome === "promoted" ? <ArrowUp className="h-3 w-3" /> : h.outcome === "demoted" ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                      {h.outcome}
                    </Chip>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
