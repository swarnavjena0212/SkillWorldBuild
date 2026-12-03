"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Chip, Panel, SectionTitle } from "@/components/shared/ui";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { LeagueBadge } from "./LeagueBadge";
import { Leaderboard } from "./Leaderboard";
import { ArenaTitle } from "@/components/arena/Arena";
import { useNow } from "@/components/shared/Countdown";
import { useGameStore } from "@/store/game-store";
import { LEAGUE_TIERS, RIVALS, TIER_MAP } from "@/data/mock-leagues";
import type { LeagueTierId } from "@/types/game";
import { getStandings, type StandingRow } from "@/lib/league";
import { fmt, seeded } from "@/lib/utils";

/** A representative cohort for tiers the player isn't in, scaled to that tier's typical scores. */
function sampleCohort(tierIdx: number): StandingRow[] {
  const rand = seeded(tierIdx * 31 + 5);
  const scale = 0.6 + tierIdx * 0.35;
  return RIVALS.slice(0, 10)
    .map((r) => ({ id: r.id, name: r.name, avatar: r.avatar, streak: Math.round(r.streak * scale), points: Math.round((r.base + r.pace) * scale * (0.85 + rand() * 0.3)), isYou: false, rank: 0 }))
    .sort((a, b) => b.points - a.points)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

export function LeagueDetail({ tierId }: { tierId: LeagueTierId }) {
  const s = useGameStore();
  const now = useNow(30_000);
  const t = TIER_MAP[tierId];
  const current = s.league.tier === tierId;
  const myIdx = TIER_MAP[s.league.tier].index;
  const best = s.league.history.filter((h) => h.tier === tierId).sort((a, b) => a.rank - b.rank)[0];
  const status = current ? "current" : t.index < myIdx || best ? "cleared" : "locked";
  const rows = current ? getStandings({ name: s.profile.name, avatar: s.profile.avatar, points: s.league.points, streak: s.streak.current }, now) : sampleCohort(t.index);
  const prev = LEAGUE_TIERS[t.index - 1];

  return (
    <div className="space-y-5">
      <Link href="/leagues" className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All leagues
      </Link>
      <section className="relative overflow-hidden rounded-[28px] p-6 text-white shadow-lift sm:p-8" style={{ background: `linear-gradient(135deg, #0f1238 30%, ${t.color})` }}>
        <div className="bg-grid absolute inset-0 opacity-30" />
        <div className="relative flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <LeagueBadge tier={tierId} size={120} locked={status === "locked"} />
          <div className="flex-1">
            <Chip tone="dark">{status === "current" ? "Your current league" : status === "cleared" ? "Reached" : "Locked"}</Chip>
            <h2 className="mt-2 text-4xl font-bold sm:text-5xl">{t.name} League</h2>
            <p className="mt-2 max-w-xl text-white/80">{t.description}</p>
          </div>
          {status === "current" && (
            <ButtonLink href="/leagues" variant="gold">
              Live leaderboard
            </ButtonLink>
          )}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel>
          <SectionTitle kicker="Rules" title="Promotion criteria" />
          <ul className="space-y-3 text-sm">
            <li className="flex gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
              {t.promote ? `Finish in the top ${t.promote} of 20 to move up to ${LEAGUE_TIERS[t.index + 1].name}.` : "Diamond is the top tier. Finish top 3 for the weekly crown."}
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-rose-400" />
              {t.demote ? `The bottom ${t.demote} return to ${prev?.name}. Your house, XP and badges are never affected.` : "No demotion in Bronze. Learn at your own pace."}
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-violet-500" />
              Weeks reset every Monday at 00:00 local time.
            </li>
          </ul>
          {status === "locked" && prev && (
            <p className="mt-4 flex items-center gap-2 rounded-2xl bg-surface p-3 text-sm font-semibold text-muted">
              <Lock className="h-4 w-4" /> Get promoted from {prev.name} to enter.
            </p>
          )}
          {best && (
            <p className="mt-4 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
              Your best finish here: #{best.rank} with {fmt(best.points)} points ({best.week.toLowerCase()}).
            </p>
          )}
        </Panel>
        <Panel>
          <SectionTitle kicker="Rewards" title="Weekly prizes" />
          <ul className="space-y-2">
            {t.rewards.map((r) => (
              <li key={r.place} className="flex items-center justify-between rounded-2xl bg-surface px-3 py-2.5 text-sm">
                <span className="font-bold">{r.place}</span>
                <span className="flex gap-3 font-bold">
                  <span className="flex items-center gap-1">
                    <ResourceIcon kind="xp" size={14} /> {r.xp}
                  </span>
                  <span className="flex items-center gap-1">
                    <ResourceIcon kind="gold" size={14} /> {r.gold}
                  </span>
                  {r.gems && (
                    <span className="flex items-center gap-1">
                      <ResourceIcon kind="gems" size={14} /> {r.gems}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Gems are cosmetic-only. Nothing in SkillSprint can buy rank.</p>
        </Panel>
        <Panel>
          <SectionTitle kicker="Typical week" title="What it takes" />
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between">
              <span className="text-muted">Promotion line</span>
              <span className="font-bold">~{fmt(rows[Math.max(0, (t.promote || 3) - 1)].points)} pts</span>
            </li>
            <li className="flex justify-between">
              <span className="text-muted">Top score</span>
              <span className="font-bold">{fmt(rows[0].points)} pts</span>
            </li>
            <li className="flex justify-between">
              <span className="text-muted">Typical streak at the top</span>
              <span className="font-bold">{rows[0].streak} days</span>
            </li>
          </ul>
        </Panel>
      </div>

      <Leaderboard rows={rows} tier={t} header={<ArenaTitle className="mb-4" title={current ? "Your leaderboard" : `${t.name} top 10`} sub={current ? "Live this week" : "Sample cohort: a typical week in this tier"} />} />

    </div>
  );
}
