import type { BuildingId, CalamityType } from "@/types/game";
import { clamp } from "./utils";

export interface CalamityMeta {
  id: CalamityType;
  name: string;
  verb: string;
  description: string;
  baseDamage: number;
  counteredBy: BuildingId[];
  theme: { sky: string; ground: string; accent: string; text: string };
}

export const CALAMITIES: Record<CalamityType, CalamityMeta> = {
  storm: {
    id: "storm", name: "Storm", verb: "A storm swept through the village",
    description: "Wind and rain batter roofs and windows.",
    baseDamage: 14, counteredBy: ["roof", "windows", "fence"],
    theme: { sky: "#3b4a6b", ground: "#1e293b", accent: "#60a5fa", text: "#dbeafe" },
  },
  earthquake: {
    id: "earthquake", name: "Earthquake", verb: "The ground shook beneath the village",
    description: "Tremors crack weak foundations and walls.",
    baseDamage: 16, counteredBy: ["foundation", "walls"],
    theme: { sky: "#6b4a32", ground: "#3f2a1d", accent: "#f59e0b", text: "#fde7c8" },
  },
  blizzard: {
    id: "blizzard", name: "Blizzard", verb: "A blizzard buried the village in snow",
    description: "Heavy snow loads roofs and freezes walls.",
    baseDamage: 12, counteredBy: ["roof", "walls"],
    theme: { sky: "#9fb9d6", ground: "#e2ecf7", accent: "#38bdf8", text: "#0c2a4a" },
  },
  meteor: {
    id: "meteor", name: "Meteor Shower", verb: "Meteors streaked across the sky",
    description: "Falling debris scorches gardens and fences.",
    baseDamage: 18, counteredBy: ["tower", "fence"],
    theme: { sky: "#2a1745", ground: "#120a24", accent: "#fb923c", text: "#fde4cf" },
  },
};

export const CALAMITY_ORDER: CalamityType[] = ["storm", "earthquake", "blizzard", "meteor"];

/** The weekly event rotates so every defence matters over a month. */
export function weeklyEventType(weekIndex: number): CalamityType {
  return CALAMITY_ORDER[((weekIndex % 4) + 4) % 4];
}

export interface ForecastInput {
  type: CalamityType;
  rank: number;
  cohortSize: number;
  wards: number; // daily challenges completed this week (0–7)
  defence: number; // 0–100
  counterLevels: number; // summed levels of buildings that counter this event
}

export interface Forecast {
  type: CalamityType;
  intensity: number;
  rawDamage: number;
  mitigation: number;
  damage: number;
  factors: { label: string; effect: string; tone: "good" | "bad" | "neutral" }[];
}

/** Condition never drops below this. Damage is cosmetic and always repairable. */
export const CONDITION_FLOOR = 40;

/**
 * How strong is this week's event, and how much do defences absorb?
 * Only deterministic rules decide game outcomes. Nothing here is random or AI-driven.
 */
export function computeForecast(i: ForecastInput): Forecast {
  const percentile = i.rank / i.cohortSize; // 0.05 = top of table
  const factors: Forecast["factors"] = [];

  // Intensity is 1 (calm) to 5 (fierce). League standing sets the baseline.
  let intensity = percentile <= 0.25 ? 1 : percentile <= 0.5 ? 2 : percentile <= 0.75 ? 3 : 4;
  factors.push({
    label: `League position #${i.rank} of ${i.cohortSize}`,
    effect: `Intensity ${intensity}`,
    tone: intensity <= 2 ? "good" : "bad",
  });
  // Fewer than 3 daily challenges this week means less protection was earned.
  if (i.wards < 3) {
    intensity += 1;
    factors.push({ label: `Only ${i.wards} daily challenge${i.wards === 1 ? "" : "s"} this week`, effect: "+1 intensity", tone: "bad" });
  }
  intensity = clamp(intensity, 1, 5);

  // TODO(human): Design the raw damage curve (damage before defences, in condition %).
  // Available: CALAMITIES[i.type].baseDamage (12–18), intensity (1–5), i.rank, i.cohortSize, i.wards.
  // The placeholder below is linear in intensity; replace it with your own balancing.
  const rawDamage = Math.round(CALAMITIES[i.type].baseDamage * (0.6 + 0.25 * intensity));

  const defenceShare = (i.defence / 100) * 0.6;
  const counterShare = Math.min(0.15, i.counterLevels * 0.03);
  const wardShare = Math.min(0.15, i.wards * 0.025);
  const mitigation = Math.min(0.85, defenceShare + counterShare + wardShare);
  factors.push({ label: `Defence strength ${i.defence}%`, effect: `−${Math.round(defenceShare * 100)}% damage`, tone: "good" });
  if (counterShare) factors.push({ label: "Buildings that counter this event", effect: `−${Math.round(counterShare * 100)}% damage`, tone: "good" });
  if (wardShare) factors.push({ label: `${i.wards} protective ward${i.wards === 1 ? "" : "s"}`, effect: `−${Math.round(wardShare * 100)}% damage`, tone: "good" });

  return { type: i.type, intensity, rawDamage, mitigation, damage: Math.round(rawDamage * (1 - mitigation)), factors };
}
