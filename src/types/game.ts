import type { AvatarConfig } from "./avatar";

export type ResourceKey = "wood" | "stone" | "gold" | "gems";
export type Resources = Record<ResourceKey, number>;
export type Cost = Partial<Record<ResourceKey, number>>;
export type Reward = Cost & { xp: number };

export type Difficulty = "Easy" | "Medium" | "Hard";
export type ExperienceLevel = "Beginner" | "Intermediate" | "Advanced";

export type LeagueTierId = "bronze" | "silver" | "gold" | "platinum" | "diamond";

export type BuildingId =
  | "foundation"
  | "walls"
  | "roof"
  | "windows"
  | "garden"
  | "fence"
  | "furniture"
  | "workshop";

export type BuildingLevels = Record<BuildingId, number>;

export type CalamityType = "storm" | "earthquake" | "blizzard" | "meteor";

export type AvatarId = "nova" | "pixel" | "sage" | "blaze" | "luna" | "atlas";

/** A gate on building upgrades. Several kinds exist so players can progress by more than one route. */
export type Requirement =
  | { kind: "challenges"; value: number }
  | { kind: "playerLevel"; value: number }
  | { kind: "league"; tier: LeagueTierId }
  | { kind: "projects"; value: number }
  | { kind: "building"; building: BuildingId; value: number };

export interface CalamityEvent {
  id: string;
  type: CalamityType;
  intensity: number; // 1–5
  rawDamage: number;
  mitigation: number; // 0–1, share of damage absorbed by defences
  damage: number; // condition points actually lost (always recoverable)
  at: number;
  repaired: boolean;
}

export type ActivityKind =
  | "challenge"
  | "upgrade"
  | "achievement"
  | "league"
  | "calamity"
  | "repair"
  | "project";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  title: string;
  detail?: string;
  at: number;
  reward?: Partial<Reward>;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  at: number;
  read: boolean;
  href?: string;
}

export interface LeagueHistoryEntry {
  week: string;
  tier: LeagueTierId;
  rank: number;
  points: number;
  outcome: "promoted" | "stayed" | "demoted";
}

export interface ProjectProgress {
  status: "not-started" | "in-progress" | "completed";
  answers: Record<string, string>;
  score?: number;
  criteria?: { id: string; label: string; score: number }[];
  taskResults?: Record<string, { passed: boolean; note: string }>;
  submittedAt?: number;
  attempts: number;
}

export interface PlayerProfile {
  name: string;
  email: string;
  avatar: AvatarId;
  interests: string[];
  skills: string[];
  experience: ExperienceLevel;
  dailyMinutes: number;
  joinedAt: number;
  /** Learning goal chosen in onboarding: improve | career | projects | explore. */
  goal?: string;
  /** Custom avatar. Contains design choices or a generated illustration, never the original photo. */
  avatarConfig?: AvatarConfig;
}

export interface ChallengeLogEntry {
  challengeId: string;
  correct: boolean;
  at: number;
  xp: number;
}
