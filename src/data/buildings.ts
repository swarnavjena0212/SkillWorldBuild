import type { BuildingId, Cost, Requirement } from "@/types/game";

export interface BuildingLevelDef {
  cost: Cost;
  requirement?: Requirement;
  perk: string;
}

export interface BuildingDef {
  id: BuildingId;
  name: string;
  description: string;
  role: "Structure" | "Defence" | "Decor" | "Production";
  defencePerLevel: number;
  levels: BuildingLevelDef[];
}

export const BUILDINGS: BuildingDef[] = [
  {
    id: "foundation",
    name: "Foundation",
    description: "Everything stands on it. Steadies the house against earthquakes.",
    role: "Structure",
    defencePerLevel: 5,
    levels: [
      { cost: { wood: 30 }, perk: "Packed-earth base" },
      { cost: { wood: 40, stone: 40 }, requirement: { kind: "challenges", value: 10 }, perk: "Raised stone platform" },
      { cost: { stone: 90, gold: 20 }, requirement: { kind: "playerLevel", value: 12 }, perk: "Reinforced bedrock" },
    ],
  },
  {
    id: "walls",
    name: "Walls",
    description: "Turns a shelter into a home. Each tier is tougher and taller.",
    role: "Structure",
    defencePerLevel: 10,
    levels: [
      { cost: { wood: 60 }, requirement: { kind: "challenges", value: 5 }, perk: "Timber walls" },
      { cost: { wood: 80, stone: 60 }, requirement: { kind: "challenges", value: 15 }, perk: "Stone walls" },
      { cost: { stone: 120, gold: 40 }, requirement: { kind: "league", tier: "platinum" }, perk: "Royal limestone" },
    ],
  },
  {
    id: "roof",
    name: "Roof",
    description: "Keeps storms and snow out. Upgrades add weight and height.",
    role: "Structure",
    defencePerLevel: 8,
    levels: [
      { cost: { wood: 40 }, requirement: { kind: "building", building: "walls", value: 1 }, perk: "Thatched roof" },
      { cost: { wood: 60, stone: 40 }, requirement: { kind: "challenges", value: 20 }, perk: "Clay tiles" },
      { cost: { stone: 80, gold: 35 }, requirement: { kind: "playerLevel", value: 10 }, perk: "Slate roof + chimney" },
    ],
  },
  {
    id: "windows",
    name: "Windows",
    description: "Let the light in. Lit windows show your world is alive.",
    role: "Decor",
    defencePerLevel: 2,
    levels: [
      { cost: { wood: 25 }, requirement: { kind: "building", building: "walls", value: 1 }, perk: "Glass windows" },
      { cost: { wood: 40, stone: 20 }, requirement: { kind: "challenges", value: 25 }, perk: "Lantern-lit windows" },
    ],
  },
  {
    id: "garden",
    name: "Garden",
    description: "Flowers, hedges and a pond. Pure joy, small storm buffer.",
    role: "Decor",
    defencePerLevel: 1,
    levels: [
      { cost: { wood: 20 }, perk: "Flower beds" },
      { cost: { wood: 30, stone: 10 }, requirement: { kind: "challenges", value: 12 }, perk: "Hedges and saplings" },
      { cost: { stone: 40, gold: 15 }, requirement: { kind: "playerLevel", value: 8 }, perk: "Koi pond" },
    ],
  },
  {
    id: "fence",
    name: "Fence",
    description: "Marks your land and breaks the wind.",
    role: "Defence",
    defencePerLevel: 8,
    levels: [
      { cost: { wood: 35 }, perk: "Picket fence" },
      { cost: { stone: 70, wood: 20 }, requirement: { kind: "challenges", value: 40 }, perk: "Low stone wall" },
    ],
  },
  {
    id: "tower",
    name: "Watchtower",
    description: "Spots incoming events early and shields against meteors.",
    role: "Defence",
    defencePerLevel: 12,
    levels: [
      { cost: { wood: 80, stone: 60 }, requirement: { kind: "league", tier: "silver" }, perk: "Lookout post" },
      { cost: { stone: 110, gold: 30 }, requirement: { kind: "league", tier: "gold" }, perk: "Stone tower" },
      { cost: { stone: 160, gold: 60 }, requirement: { kind: "league", tier: "platinum" }, perk: "Beacon tower" },
    ],
  },
  {
    id: "workshop",
    name: "Workshop",
    description: "Unlocked by real project work. Boosts wood from every challenge.",
    role: "Production",
    defencePerLevel: 0,
    levels: [
      { cost: { wood: 70, gold: 30 }, requirement: { kind: "projects", value: 1 }, perk: "+10% wood from challenges" },
      { cost: { stone: 90, gold: 50 }, requirement: { kind: "projects", value: 2 }, perk: "+20% wood from challenges" },
    ],
  },
];

export const BUILDING_MAP = Object.fromEntries(BUILDINGS.map((b) => [b.id, b])) as Record<BuildingId, BuildingDef>;

/** House tiers are earned by total building progress, so learners can grow by many routes. */
export const HOUSE_TIERS = [
  { min: 0, name: "Basic Shelter" },
  { min: 3, name: "Cottage" },
  { min: 7, name: "Proper House" },
  { min: 11, name: "Manor" },
  { min: 15, name: "Mansion" },
  { min: 19, name: "Kingdom Keep" },
];
