import { RIVALS, TIER_MAP, type LeagueTier } from "@/data/mock-leagues";
import type { AvatarId, LeagueTierId } from "@/types/game";
import { weekStart } from "./utils";

export interface StandingRow {
  id: string;
  name: string;
  avatar: AvatarId;
  points: number;
  streak: number;
  rank: number;
  isYou: boolean;
}

export const WEEK_MS = 7 * 24 * 3600 * 1000;

export function weekBounds(now: number) {
  const start = weekStart(new Date(now)).getTime();
  return { start, end: start + WEEK_MS, elapsed: (now - start) / WEEK_MS };
}

/**
 * Builds the weekly table. Rivals progress smoothly through the week so the
 * board feels alive; a live leaderboard API would return the same row shape.
 */
export function getStandings(
  you: { name: string; avatar: AvatarId; points: number; streak: number },
  now: number,
): StandingRow[] {
  const { elapsed } = weekBounds(now);
  const rows = RIVALS.map((r) => ({
    id: r.id,
    name: r.name,
    avatar: r.avatar,
    points: Math.round(r.base * 0.55 + r.pace * elapsed + r.base * 0.45 * elapsed),
    streak: r.streak,
    isYou: false,
  }));
  rows.push({ id: "you", name: you.name, avatar: you.avatar, points: you.points, streak: you.streak, isYou: true });
  rows.sort((a, b) => b.points - a.points || (a.isYou ? -1 : 1));
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

export type Zone = "promotion" | "safe" | "demotion";

export function zoneFor(rank: number, total: number, tier: LeagueTier): Zone {
  if (tier.promote && rank <= tier.promote) return "promotion";
  if (tier.demote && rank > total - tier.demote) return "demotion";
  return "safe";
}

export const tierOf = (id: LeagueTierId) => TIER_MAP[id];

export function formatCountdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${String(sec).padStart(2, "0")}s`;
}
