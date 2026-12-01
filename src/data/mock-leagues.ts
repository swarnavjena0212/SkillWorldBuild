import type { AvatarId, LeagueTierId } from "@/types/game";

export interface LeagueTier {
  id: LeagueTierId;
  name: string;
  index: number;
  color: string;
  glow: string;
  description: string;
  promote: number; // top N move up
  demote: number; // bottom N move down
  rewards: { place: string; xp: number; gold: number; gems?: number }[];
}

export const LEAGUE_TIERS: LeagueTier[] = [
  {
    id: "bronze", name: "Bronze", index: 0, color: "#c47a43", glow: "#f2b07a",
    description: "Where every journey begins. Build habits and learn the ropes.",
    promote: 7, demote: 0,
    rewards: [{ place: "1st", xp: 150, gold: 20 }, { place: "2nd–3rd", xp: 100, gold: 12 }, { place: "Top 7", xp: 60, gold: 6 }],
  },
  {
    id: "silver", name: "Silver", index: 1, color: "#8b97ad", glow: "#d5deeb",
    description: "Consistent learners. Joins and aggregations start to matter.",
    promote: 6, demote: 4,
    rewards: [{ place: "1st", xp: 200, gold: 30 }, { place: "2nd–3rd", xp: 140, gold: 18 }, { place: "Top 6", xp: 80, gold: 10 }],
  },
  {
    id: "gold", name: "Gold", index: 2, color: "#e0a10f", glow: "#ffe08a",
    description: "Serious practitioners. Harder challenges score much higher here.",
    promote: 5, demote: 5,
    rewards: [{ place: "1st", xp: 260, gold: 45, gems: 5 }, { place: "2nd–3rd", xp: 180, gold: 28 }, { place: "Top 5", xp: 110, gold: 15 }],
  },
  {
    id: "platinum", name: "Platinum", index: 3, color: "#22b8a6", glow: "#9ff0e3",
    description: "Advanced problem solvers. Timed assessments unlock here.",
    promote: 4, demote: 5,
    rewards: [{ place: "1st", xp: 340, gold: 70, gems: 10 }, { place: "2nd–3rd", xp: 240, gold: 40, gems: 4 }, { place: "Top 4", xp: 150, gold: 25 }],
  },
  {
    id: "diamond", name: "Diamond", index: 4, color: "#7c5cff", glow: "#c9b8ff",
    description: "The top 1%. Weekly crowns and season-long glory.",
    promote: 0, demote: 5,
    rewards: [{ place: "1st", xp: 500, gold: 120, gems: 20 }, { place: "2nd–3rd", xp: 340, gold: 70, gems: 10 }, { place: "Top 10", xp: 200, gold: 40 }],
  },
];

export const TIER_MAP = Object.fromEntries(LEAGUE_TIERS.map((t) => [t.id, t])) as Record<LeagueTierId, LeagueTier>;

export interface Rival {
  id: string;
  name: string;
  avatar: AvatarId;
  base: number; // points at the start of the week
  pace: number; // points gained across a full week
  streak: number;
}

/** Fictional cohort for the player's current weekly league. Swap with a live API later. */
export const RIVALS: Rival[] = [
  { id: "r01", name: "Riya Kapoor", avatar: "luna", base: 1620, pace: 420, streak: 31 },
  { id: "r02", name: "Mateo Silva", avatar: "blaze", base: 1540, pace: 380, streak: 18 },
  { id: "r03", name: "Hana Sato", avatar: "sage", base: 1460, pace: 360, streak: 22 },
  { id: "r04", name: "Kwame Mensah", avatar: "atlas", base: 1300, pace: 340, streak: 9 },
  { id: "r05", name: "Ishaan Verma", avatar: "pixel", base: 1180, pace: 360, streak: 14 },
  { id: "r06", name: "Sofia Rossi", avatar: "nova", base: 1150, pace: 300, streak: 6 },
  { id: "r07", name: "Arjun Mehta", avatar: "atlas", base: 1100, pace: 260, streak: 11 },
  { id: "r08", name: "Zara Ahmed", avatar: "luna", base: 1020, pace: 280, streak: 4 },
  { id: "r09", name: "Lucas Moreau", avatar: "blaze", base: 960, pace: 240, streak: 7 },
  { id: "r10", name: "Ananya Iyer", avatar: "sage", base: 900, pace: 220, streak: 19 },
  { id: "r11", name: "Diego Ramos", avatar: "pixel", base: 820, pace: 210, streak: 3 },
  { id: "r12", name: "Mei Lin", avatar: "nova", base: 760, pace: 200, streak: 12 },
  { id: "r13", name: "Noah Becker", avatar: "atlas", base: 700, pace: 160, streak: 2 },
  { id: "r14", name: "Fatima Khan", avatar: "luna", base: 640, pace: 150, streak: 5 },
  { id: "r15", name: "Rohan Das", avatar: "blaze", base: 560, pace: 140, streak: 1 },
  { id: "r16", name: "Elif Yilmaz", avatar: "sage", base: 480, pace: 120, streak: 8 },
  { id: "r17", name: "Sam Okafor", avatar: "pixel", base: 420, pace: 90, streak: 0 },
  { id: "r18", name: "Kavya Reddy", avatar: "nova", base: 330, pace: 80, streak: 2 },
  { id: "r19", name: "Leo Novak", avatar: "atlas", base: 250, pace: 60, streak: 0 },
];
