import type { BuildingId, BuildingLevels, Cost, Requirement } from "@/types/game";

export interface BuildingLevelDef {
  cost: Cost;
  requirement?: Requirement;
  perk: string;
}

export interface BuildingDef {
  id: BuildingId;
  name: string;
  description: string;
  role: "Structure" | "Defence" | "Comfort" | "Outdoor" | "Workspace";
  defencePerLevel: number;
  levels: BuildingLevelDef[];
}

/** Realistic home upgrades: each level is something a real house could plausibly gain. */
export const BUILDINGS: BuildingDef[] = [
  {
    id: "foundation",
    name: "Foundation",
    description: "A solid base keeps the house level and safe in earthquakes.",
    role: "Structure",
    defencePerLevel: 5,
    levels: [
      { cost: { wood: 30 }, perk: "Levelled earth base" },
      { cost: { wood: 40, stone: 40 }, requirement: { kind: "challenges", value: 10 }, perk: "Concrete slab" },
      { cost: { stone: 90, gold: 20 }, requirement: { kind: "playerLevel", value: 12 }, perk: "Raised stone plinth" },
    ],
  },
  {
    id: "walls",
    name: "Walls",
    description: "From a timber hut to brick, then a second storey.",
    role: "Structure",
    defencePerLevel: 10,
    levels: [
      { cost: { wood: 60 }, requirement: { kind: "challenges", value: 5 }, perk: "Wooden hut walls" },
      { cost: { wood: 80, stone: 60 }, requirement: { kind: "challenges", value: 15 }, perk: "Brick walls" },
      { cost: { stone: 140, gold: 45 }, requirement: { kind: "challenges", value: 60 }, perk: "Second storey" },
    ],
  },
  {
    id: "roof",
    name: "Roof",
    description: "Keeps out rain, snow and falling debris.",
    role: "Structure",
    defencePerLevel: 8,
    levels: [
      { cost: { wood: 40 }, requirement: { kind: "building", building: "walls", value: 1 }, perk: "Wooden shingle roof" },
      { cost: { wood: 60, stone: 40 }, requirement: { kind: "challenges", value: 20 }, perk: "Clay tile roof" },
      { cost: { stone: 80, gold: 35 }, requirement: { kind: "playerLevel", value: 10 }, perk: "Slate roof with chimney" },
    ],
  },
  {
    id: "windows",
    name: "Windows",
    description: "Proper glass, then warm lights and window boxes.",
    role: "Comfort",
    defencePerLevel: 2,
    levels: [
      { cost: { wood: 25 }, requirement: { kind: "building", building: "walls", value: 1 }, perk: "Glass windows" },
      { cost: { wood: 40, stone: 20 }, requirement: { kind: "challenges", value: 25 }, perk: "Lit windows with flower boxes" },
    ],
  },
  {
    id: "furniture",
    name: "Furniture",
    description: "Somewhere to sit outside, from a simple bench to a full patio.",
    role: "Comfort",
    defencePerLevel: 0,
    levels: [
      { cost: { wood: 30 }, requirement: { kind: "building", building: "walls", value: 1 }, perk: "Wooden bench" },
      { cost: { wood: 50, stone: 20 }, requirement: { kind: "challenges", value: 30 }, perk: "Front porch with chairs" },
      { cost: { wood: 60, gold: 30 }, requirement: { kind: "league", tier: "silver" }, perk: "Patio table and umbrella" },
    ],
  },
  {
    id: "garden",
    name: "Garden",
    description: "Flowers first, then hedges and trees, then a vegetable patch.",
    role: "Outdoor",
    defencePerLevel: 1,
    levels: [
      { cost: { wood: 20 }, perk: "Flower beds" },
      { cost: { wood: 30, stone: 10 }, requirement: { kind: "challenges", value: 12 }, perk: "Hedges and young trees" },
      { cost: { stone: 40, gold: 15 }, requirement: { kind: "playerLevel", value: 8 }, perk: "Vegetable patch" },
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
      { cost: { stone: 70, wood: 20 }, requirement: { kind: "challenges", value: 40 }, perk: "Low brick wall" },
    ],
  },
  {
    id: "workshop",
    name: "Workspace",
    description: "A small home office, unlocked by project work. Boosts wood from every challenge.",
    role: "Workspace",
    defencePerLevel: 0,
    levels: [
      { cost: { wood: 70, gold: 30 }, requirement: { kind: "projects", value: 1 }, perk: "Garden study shed (+10% wood)" },
      { cost: { stone: 90, gold: 50 }, requirement: { kind: "projects", value: 2 }, perk: "Insulated office (+20% wood)" },
    ],
  },
];

export const BUILDING_MAP = Object.fromEntries(BUILDINGS.map((b) => [b.id, b])) as Record<BuildingId, BuildingDef>;

export interface HouseTierDef {
  level: number;
  name: string;
  blurb: string;
  /** Every requirement must be met to reach this tier. */
  needs: { id: BuildingId; level: number }[];
}

/**
 * Five home levels, each tied to what is actually built, so the name always matches the picture.
 */
export const HOUSE_TIERS: HouseTierDef[] = [
  { level: 1, name: "Basic Shelter", blurb: "A tent and a campfire", needs: [] },
  { level: 2, name: "Wooden Hut", blurb: "Four walls and a roof", needs: [{ id: "walls", level: 1 }, { id: "roof", level: 1 }] },
  {
    level: 3,
    name: "Brick House",
    blurb: "Brick walls, glass windows and a garden",
    needs: [{ id: "walls", level: 2 }, { id: "windows", level: 1 }, { id: "garden", level: 1 }],
  },
  {
    level: 4,
    name: "Two-Storey House",
    blurb: "A second floor and a tiled roof",
    needs: [{ id: "walls", level: 3 }, { id: "roof", level: 2 }, { id: "foundation", level: 2 }],
  },
  {
    level: 5,
    name: "Family Home",
    blurb: "Spacious, with a patio, workspace and full garden",
    needs: [{ id: "walls", level: 3 }, { id: "roof", level: 3 }, { id: "furniture", level: 2 }, { id: "garden", level: 2 }, { id: "workshop", level: 1 }],
  },
];

export const tierMet = (t: HouseTierDef, b: BuildingLevels) => t.needs.every((n) => b[n.id] >= n.level);
