import type { GameData } from "@/types/state";
import { challengesCompleted, defenceStrength, houseTier } from "@/lib/progression";
import { TIER_MAP } from "./mock-leagues";
import { SQL_PATHS } from "@/modules/skills/sql/challenges";

export type BadgeIcon = "spark" | "flame" | "link" | "sigma" | "home" | "shield" | "trophy" | "crown" | "hammer" | "umbrella" | "target";

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  icon: BadgeIcon;
  color: string;
  check: (s: GameData) => boolean;
}

const pathDone = (s: GameData, id: string) =>
  SQL_PATHS.find((p) => p.id === id)!.challengeIds.every((c) => s.learning.completed.includes(c));

export const BADGES: BadgeDef[] = [
  { id: "first-query", name: "First Query", description: "Solve your first challenge", icon: "spark", color: "#7c3aed", check: (s) => challengesCompleted(s) >= 1 },
  { id: "streak-7", name: "On Fire", description: "Keep a 7-day streak", icon: "flame", color: "#f97316", check: (s) => s.streak.best >= 7 },
  { id: "join-master", name: "Join Master", description: "Complete the Joins path", icon: "link", color: "#0ea5e9", check: (s) => pathDone(s, "joins") },
  { id: "aggregator", name: "Aggregator", description: "Complete the Aggregations path", icon: "sigma", color: "#10b981", check: (s) => pathDone(s, "aggregations") },
  { id: "builder", name: "Home Builder", description: "Reach the Proper House tier", icon: "home", color: "#b7793f", check: (s) => houseTier(s.buildings).level >= 3 },
  { id: "fortified", name: "Fortified", description: "Reach 70% defence strength", icon: "shield", color: "#6366f1", check: (s) => defenceStrength(s.buildings) >= 70 },
  { id: "gold-league", name: "Golden", description: "Reach the Gold league", icon: "trophy", color: "#e0a10f", check: (s) => TIER_MAP[s.league.tier].index >= 2 },
  { id: "league-winner", name: "Champion", description: "Finish a league week in 1st place", icon: "crown", color: "#f4ac1b", check: (s) => s.league.wins >= 1 },
  { id: "retail-analyst", name: "Retail Analyst", description: "Pass the Retail Performance project", icon: "target", color: "#059669", check: (s) => s.projects["retail-performance"]?.status === "completed" },
  { id: "storm-chaser", name: "Weathered", description: "Repair your house after an event", icon: "umbrella", color: "#3b82f6", check: (s) => s.world.events.some((e) => e.repaired) },
  { id: "century", name: "Centurion", description: "Complete 100 challenges", icon: "hammer", color: "#be185d", check: (s) => challengesCompleted(s) >= 100 },
];

export const BADGE_MAP = Object.fromEntries(BADGES.map((b) => [b.id, b]));
