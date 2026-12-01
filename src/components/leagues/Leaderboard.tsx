"use client";

import { ChevronDown, ChevronUp, Flame } from "lucide-react";
import { Avatar } from "@/components/shared/Avatar";
import { PlayerAvatar } from "@/components/avatar/PlayerAvatar";
import type { LeagueTier } from "@/data/mock-leagues";
import { zoneFor, type StandingRow } from "@/lib/league";
import { cn, fmt } from "@/lib/utils";

export function Leaderboard({ rows, tier, highlightYou = true }: { rows: StandingRow[]; tier: LeagueTier; highlightYou?: boolean }) {
  return (
    <ol className="space-y-1.5">
      {rows.map((r) => {
        const zone = zoneFor(r.rank, rows.length, tier);
        const showPromoLine = tier.promote > 0 && r.rank === tier.promote + 1;
        const showDemoLine = tier.demote > 0 && r.rank === rows.length - tier.demote + 1;
        return (
          <li key={r.id} id={r.isYou ? "my-rank" : undefined} className="scroll-mt-28">
            {showPromoLine && <p className="my-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-600"><span className="h-px flex-1 bg-emerald-300" />Promotion zone ends<span className="h-px flex-1 bg-emerald-300" /></p>}
            {showDemoLine && <p className="my-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-rose-500"><span className="h-px flex-1 bg-rose-200" />Demotion zone<span className="h-px flex-1 bg-rose-200" /></p>}
            <div
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3 py-2.5 transition",
                r.isYou && highlightYou ? "bg-violet-600 text-white shadow-glow" : zone === "promotion" ? "bg-emerald-50/70" : zone === "demotion" ? "bg-rose-50/70" : "bg-surface/60 hover:bg-surface",
              )}
            >
              <span
                className={cn(
                  "grid h-8 w-8 shrink-0 place-items-center rounded-xl font-display text-sm font-bold",
                  r.rank === 1 ? "bg-gold-400 text-night-900" : r.rank === 2 ? "bg-slate-300 text-night-900" : r.rank === 3 ? "bg-amber-600 text-white" : r.isYou ? "bg-white/20" : "bg-white text-muted",
                )}
              >
                {r.rank}
              </span>
              {r.isYou ? <PlayerAvatar size={34} /> : <Avatar id={r.avatar} size={34} />}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{r.isYou ? `${r.name} (you)` : r.name}</span>
                <span className={cn("flex items-center gap-1 text-xs", r.isYou ? "text-white/70" : "text-muted")}>
                  <Flame className="h-3 w-3 text-orange-400" /> {r.streak}-day streak
                </span>
              </span>
              {zone === "promotion" && <ChevronUp className={cn("h-4 w-4", r.isYou ? "text-emerald-200" : "text-emerald-500")} aria-label="Promotion" />}
              {zone === "demotion" && <ChevronDown className={cn("h-4 w-4", r.isYou ? "text-rose-200" : "text-rose-500")} aria-label="Demotion" />}
              <span className="w-16 text-right font-display text-lg font-semibold tabular-nums">{fmt(r.points)}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
