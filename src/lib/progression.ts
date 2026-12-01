import { BUILDING_MAP, BUILDINGS, HOUSE_TIERS, tierMet } from "@/data/buildings";
import type { BuildingLevels, ExperienceLevel } from "@/types/game";
import type { GameData } from "@/types/state";
import type { LearningPath } from "@/modules/skills/types";
import { SQL_CHALLENGES } from "@/modules/skills/sql/challenges";

/* ---------- Player level ---------- */
// Total XP to reach level L is 50·L·(L−1): 100 for L2, 300 for L3, 600 for L4 …
export const xpForLevel = (level: number) => 50 * level * (level - 1);

export function levelFromXp(xp: number) {
  return Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * xp)) / 2));
}

export function levelProgress(xp: number) {
  const level = levelFromXp(xp);
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  return { level, current: xp - floor, needed: ceil - floor, pct: (xp - floor) / (ceil - floor), toNext: ceil - xp };
}

/* ---------- Learning stats ---------- */
export const challengesCompleted = (s: GameData) => s.learning.historicCompleted + s.learning.completed.length;

export const accuracy = (s: GameData) =>
  s.learning.attempts === 0 ? 0 : Math.round((s.learning.correct / s.learning.attempts) * 100);

const SKILL_LEVELS = [
  { min: 0, label: "Novice" },
  { min: 20, label: "Beginner" },
  { min: 50, label: "Intermediate" },
  { min: 90, label: "Advanced" },
  { min: 140, label: "Expert" },
];

export function skillLevel(completedCount: number) {
  let idx = 0;
  SKILL_LEVELS.forEach((l, i) => {
    if (completedCount >= l.min) idx = i;
  });
  const next = SKILL_LEVELS[idx + 1];
  return {
    level: idx + 1,
    label: SKILL_LEVELS[idx].label,
    pct: next ? (completedCount - SKILL_LEVELS[idx].min) / (next.min - SKILL_LEVELS[idx].min) : 1,
    nextAt: next?.min,
  };
}

export function conceptsMastered(completed: string[]) {
  return new Set(SQL_CHALLENGES.filter((c) => completed.includes(c.id)).map((c) => c.concept)).size;
}

/** Experience level pre-unlocks paths; otherwise a path opens when the previous one is ≥60% done. */
export function unlockedPathIds(paths: LearningPath[], completed: string[], experience: ExperienceLevel) {
  const head = experience === "Advanced" ? 5 : experience === "Intermediate" ? 3 : 1;
  const ids: string[] = [];
  paths.forEach((p, i) => {
    if (i < head) return ids.push(p.id);
    const prev = paths[i - 1];
    const done = prev.challengeIds.filter((id) => completed.includes(id)).length;
    if (ids.includes(prev.id) && done / prev.challengeIds.length >= 0.6) ids.push(p.id);
  });
  return ids;
}

export function pathProgress(path: LearningPath, completed: string[]) {
  const done = path.challengeIds.filter((id) => completed.includes(id)).length;
  return { done, total: path.challengeIds.length, pct: done / path.challengeIds.length };
}

/* ---------- House ---------- */
export const totalBuildingLevels = (b: BuildingLevels) => Object.values(b).reduce((a, n) => a + n, 0);

/** The home level is the highest tier whose requirements (and all earlier ones) are built. */
export function houseTier(b: BuildingLevels) {
  let idx = 0;
  for (let i = 1; i < HOUSE_TIERS.length; i++) {
    if (tierMet(HOUSE_TIERS[i], b)) idx = i;
    else break;
  }
  const next = HOUSE_TIERS[idx + 1];
  const needTotal = next ? next.needs.reduce((a, n) => a + n.level, 0) : 0;
  const haveTotal = next ? next.needs.reduce((a, n) => a + Math.min(b[n.id], n.level), 0) : 0;
  const missing = next ? next.needs.filter((n) => b[n.id] < n.level).map((n) => ({ id: n.id, name: BUILDING_MAP[n.id].name, level: n.level, have: b[n.id] })) : [];
  return {
    level: idx + 1,
    name: HOUSE_TIERS[idx].name,
    blurb: HOUSE_TIERS[idx].blurb,
    nextName: next?.name,
    pct: next ? haveTotal / needTotal : 1,
    upgradesToNext: needTotal - haveTotal,
    missing,
  };
}

export function defenceStrength(b: BuildingLevels) {
  const raw = 10 + BUILDINGS.reduce((sum, def) => sum + def.defencePerLevel * b[def.id], 0);
  return Math.min(100, raw);
}

export const maxBuildingLevels = () => BUILDINGS.reduce((a, d) => a + d.levels.length, 0);
