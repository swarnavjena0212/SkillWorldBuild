"use client";

import type { ReactNode } from "react";
import { Flame } from "lucide-react";
import { Avatar } from "@/components/shared/Avatar";
import { PlayerAvatar } from "@/components/avatar/PlayerAvatar";
import { ArenaStage, RankRow, ZoneLine } from "@/components/arena/Arena";
import type { LeagueTier } from "@/data/mock-leagues";
import { zoneFor, type StandingRow } from "@/lib/league";
import { fmt } from "@/lib/utils";

/**
 * Arena-style league table: slanted rank slabs, trophies for the podium, promotion and demotion
 * lines, and your own row pinned on top so you never have to hunt for it.
 */
export function Leaderboard({ rows, tier, header, pinMe = true }: { rows: StandingRow[]; tier: LeagueTier; header?: ReactNode; pinMe?: boolean }) {
  const me = rows.find((r) => r.isYou);
  const sub = (r: StandingRow) => (
    <span className="inline-flex items-center gap-1">
      <Flame className="h-3 w-3 text-orange-300" /> {r.streak}-day streak
    </span>
  );
  const face = (r: StandingRow) => (r.isYou ? <PlayerAvatar size={38} /> : <Avatar id={r.avatar} size={38} />);
  return (
    <ArenaStage className="!p-3 sm:!p-5">
      {header}
      {pinMe && me && (
        <div className="mb-4">
          <RankRow pinned you rank={me.rank} name={me.name} sub={sub(me)} avatar={face(me)} score={fmt(me.points)} />
        </div>
      )}
      <ol className="space-y-1.5">
        {rows.map((r) => {
          const zone = zoneFor(r.rank, rows.length, tier);
          const promoEnds = tier.promote > 0 && r.rank === tier.promote + 1;
          const demoStarts = tier.demote > 0 && r.rank === rows.length - tier.demote + 1;
          return (
            <li key={r.id}>
              {promoEnds && <ZoneLine tone="emerald" label="Promotion zone ends" />}
              {demoStarts && <ZoneLine tone="rose" label="Demotion zone" />}
              <RankRow id={r.isYou ? "my-rank" : undefined} rank={r.rank} name={r.name} sub={sub(r)} avatar={face(r)} score={fmt(r.points)} you={r.isYou} zone={zone === "safe" ? null : zone} />
            </li>
          );
        })}
      </ol>
    </ArenaStage>
  );
}
