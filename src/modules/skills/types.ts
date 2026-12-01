import type { Difficulty, Reward } from "@/types/game";

/**
 * The contract every discipline implements. The game engine (store, economy, world)
 * only talks to skills through this interface, so adding Python or Excel later means
 * writing a new module — not touching XP, resources, leagues or the house.
 */
export type SkillId =
  | "sql"
  | "python"
  | "dsa"
  | "ai-engineering"
  | "llms"
  | "rag"
  | "apis"
  | "business-strategy"
  | "product-management"
  | "marketing"
  | "finance"
  | "business-analytics"
  | "excel"
  | "power-bi"
  | "statistics"
  | "data-analytics"
  | "automation";

export type SkillCategory = "Technology" | "Business" | "Data & Productivity";

export interface SkillMeta {
  id: SkillId;
  name: string;
  category: SkillCategory;
  status: "active" | "coming-soon";
  phase: number;
  tagline: string;
  color: string;
}

export interface LearningPath {
  id: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  challengeIds: string[];
}

export interface Challenge {
  id: string;
  skillId: SkillId;
  pathId: string;
  title: string;
  prompt: string;
  difficulty: Difficulty;
  estimatedMinutes: number;
  concept: string;
  hints: string[];
  starter: string;
  solution: string;
  explanation: string;
}

export interface EvaluationCheck {
  id: string;
  label: string;
  passed: boolean;
  feedback: string;
}

export interface EvaluationResult {
  correct: boolean;
  score: number; // 0–1
  summary: string;
  checks: EvaluationCheck[];
  explanation: string;
  preview?: { columns: string[]; rows: (string | number)[][] };
}

export interface RecoveryQuestion {
  id: string;
  question: string;
  code?: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface SkillModule<C extends Challenge = Challenge> {
  meta: SkillMeta;
  paths: LearningPath[];
  listChallenges(): C[];
  getChallenge(id: string): C | undefined;
  /** Picks today's challenge. Deterministic for a given seed so it stays stable across reloads. */
  pickDailyChallenge(completed: string[], unlockedPathIds: string[], seed: number): C;
  /** Swap this mock for a real sandbox runner later — the result shape stays the same. */
  evaluate(challenge: C, submission: string): Promise<EvaluationResult>;
  recoveryQuestions: RecoveryQuestion[];
}

/* ---------- Projects: one framework shared by every discipline ---------- */

export interface PatternCheck {
  id: string;
  label: string;
  pattern: RegExp;
  feedback: string;
}

export interface ProjectTask {
  id: string;
  title: string;
  description: string;
  kind: "query" | "written";
  placeholder: string;
  checks?: PatternCheck[];
  minLength?: number;
  keywords?: string[];
}

export interface ProjectCriterion {
  id: "correctness" | "depth" | "communication" | "quality";
  label: string;
  weight: number;
  description: string;
}

export interface ProjectDef {
  id: string;
  skillId: SkillId;
  title: string;
  tagline: string;
  summary: string;
  difficulty: Difficulty;
  skills: string[];
  estimatedHours: number;
  status: "available" | "coming-soon";
  criteria: ProjectCriterion[];
  dataset?: {
    name: string;
    description: string;
    tables: { name: string; rows: number; columns: string[] }[];
  };
  tasks: ProjectTask[];
  rewards: Reward;
  passMark: number;
  theme: { from: string; to: string };
}
