import { BUILDING_MAP } from "@/data/buildings";
import { LEAGUE_TIERS, TIER_MAP } from "@/data/mock-leagues";
import type { BuildingId, Cost, Requirement, ResourceKey, Resources } from "@/types/game";
import type { GameData } from "@/types/state";
import { challengesCompleted, levelFromXp } from "./progression";

export const RESOURCE_META: Record<ResourceKey, { label: string; color: string; source: string }> = {
  wood: { label: "Wood", color: "#b7793f", source: "Earned from every daily challenge" },
  stone: { label: "Stone", color: "#8f9ab0", source: "Earned from Medium and Hard challenges" },
  gold: { label: "Gold", color: "#f4ac1b", source: "Earned from projects and league finishes" },
  gems: { label: "Gems", color: "#a855f7", source: "Cosmetic-only currency (coming soon)" },
};

export function canAfford(res: Resources, cost: Cost) {
  return (Object.keys(cost) as ResourceKey[]).every((k) => res[k] >= (cost[k] ?? 0));
}

export function applyCost(res: Resources, cost: Cost, sign: 1 | -1): Resources {
  const next = { ...res };
  (Object.keys(cost) as ResourceKey[]).forEach((k) => {
    next[k] = Math.max(0, next[k] + sign * (cost[k] ?? 0));
  });
  return next;
}

export function requirementMet(req: Requirement | undefined, s: GameData) {
  if (!req) return true;
  switch (req.kind) {
    case "challenges":
      return challengesCompleted(s) >= req.value;
    case "playerLevel":
      return levelFromXp(s.xp) >= req.value;
    case "league": {
      const reached = Math.max(TIER_MAP[s.league.tier].index, ...s.league.history.map((h) => TIER_MAP[h.tier].index));
      return reached >= TIER_MAP[req.tier].index;
    }
    case "projects":
      return Object.values(s.projects).filter((p) => p.status === "completed").length >= req.value;
    case "building":
      return s.buildings[req.building] >= req.value;
  }
}

export function describeRequirement(req: Requirement) {
  switch (req.kind) {
    case "challenges":
      return `Complete ${req.value} challenges`;
    case "playerLevel":
      return `Reach player level ${req.value}`;
    case "league":
      return `Reach ${LEAGUE_TIERS.find((t) => t.id === req.tier)!.name} league`;
    case "projects":
      return req.value === 1 ? "Complete a practical project" : `Complete ${req.value} projects`;
    case "building":
      return `Build ${BUILDING_MAP[req.building].name} first`;
  }
}

export function buildingStatus(s: GameData, id: BuildingId) {
  const def = BUILDING_MAP[id];
  const level = s.buildings[id];
  const next = def.levels[level];
  const maxed = !next;
  const unlocked = maxed || requirementMet(next.requirement, s);
  const affordable = maxed || canAfford(s.resources, next.cost);
  return { def, level, maxLevel: def.levels.length, next, maxed, unlocked, affordable, canUpgrade: !maxed && unlocked && affordable };
}
