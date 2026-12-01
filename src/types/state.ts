import type {
  ActivityItem,
  BuildingLevels,
  CalamityEvent,
  ChallengeLogEntry,
  LeagueHistoryEntry,
  LeagueTierId,
  NotificationItem,
  PlayerProfile,
  ProjectProgress,
  Resources,
} from "./game";

/** Everything persisted for one player. Bump STATE_VERSION when this shape changes. */
export interface GameData {
  version: number;
  auth: { status: "guest" | "authenticated"; isDemo: boolean; persona?: PersonaId; userId?: string; mode?: "server" | "local" };
  onboarded: boolean;
  profile: PlayerProfile;
  xp: number;
  resources: Resources;
  streak: { current: number; best: number; lastActive: string | null };
  buildings: BuildingLevels;
  world: { condition: number; events: CalamityEvent[] };
  /** Days this week on which a daily challenge was completed. Each one is a protective ward. */
  wardDays: string[];
  learning: {
    completed: string[];
    historicCompleted: number;
    attempts: number;
    correct: number;
    log: ChallengeLogEntry[];
    daily: { date: string; challengeId: string } | null;
  };
  league: { tier: LeagueTierId; points: number; weekKey: string; history: LeagueHistoryEntry[]; wins: number };
  projects: Record<string, ProjectProgress>;
  badges: string[];
  activity: ActivityItem[];
  notifications: NotificationItem[];
  waitlist: string[];
  xpByDay: Record<string, number>;
}

export const STATE_VERSION = 2;

export type PersonaId = "consistent" | "moderate" | "inconsistent";
