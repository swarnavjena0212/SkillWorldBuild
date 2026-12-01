import { TIER_MAP } from "@/data/mock-leagues";
import type { LeagueTierId } from "@/types/game";
import { cn } from "@/lib/utils";

/** Shield emblem per league tier; gem count grows with tier. */
export function LeagueBadge({ tier, size = 48, locked, className }: { tier: LeagueTierId; size?: number; locked?: boolean; className?: string }) {
  const t = TIER_MAP[tier];
  const fill = locked ? "#cfd5e4" : t.color;
  const glow = locked ? "#e7ebf4" : t.glow;
  const gems = t.index + 1;
  return (
    <svg viewBox="0 0 48 56" width={size} height={(size * 56) / 48} className={cn("shrink-0", className)} role="img" aria-label={`${t.name} league`}>
      <path d="M24 2l20 7v17c0 14-9 23-20 28C13 49 4 40 4 26V9z" fill={fill} />
      <path d="M24 2l20 7v17c0 14-9 23-20 28z" fill="#000" opacity={0.14} />
      <path d="M24 8l14 5v13c0 10-6 17-14 21-8-4-14-11-14-21V13z" fill={glow} opacity={0.5} />
      <path d="M17 24l7-8 7 8-7 12z" fill="#fff" opacity={locked ? 0.6 : 0.95} />
      <path d="M17 24h14l-7 12z" fill={fill} opacity={0.35} />
      {Array.from({ length: gems }, (_, i) => (
        <circle key={i} cx={24 + (i - (gems - 1) / 2) * 6} cy={44} r={1.9} fill="#fff" opacity={locked ? 0.5 : 0.9} />
      ))}
    </svg>
  );
}
