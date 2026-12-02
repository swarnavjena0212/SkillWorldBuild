"use client";

/** Types for the skill-ecosystem API (missions, roadmap, SkillProof, interviews, battles, teams, twin). */

import type { AvatarConfig } from "@/types/avatar";

export interface QueryResult {
  columns: string[];
  rows: (string | number | null)[][];
  row_count: number;
  truncated: boolean;
  elapsed_ms: number;
  warnings: string[];
}

export interface Rewards {
  xp: number;
  wood?: number;
  stone?: number;
  gold?: number;
  league_points?: number;
}

export interface MissionCard {
  mission_id: string;
  source: "catalog" | "ai" | "template";
  title: string;
  skill_category: string;
  difficulty: string;
  estimated_minutes: number;
  role: string;
  scenario: string;
  required_concepts: string[];
  rewards: Rewards;
  task_count: number;
  progress: { state: "new" | "in_progress" | "attempted" | "completed"; best_score: number | null; tasks_solved: number };
}

export interface MissionTask {
  id: string;
  prompt: string;
  expected_columns: string[];
  concepts: string[];
  hint_count: number;
}

export interface MissionFull extends Omit<MissionCard, "task_count" | "progress"> {
  company: string;
  business_context: string;
  objectives: string[];
  dataset_reference: string;
  expected_deliverables: string[];
  evaluation_criteria: { id: string; label: string; weight: number; objective: boolean }[];
  tasks: MissionTask[];
  next_mission: string | null;
}

export interface MissionReport {
  title: string;
  overall: number;
  passed: boolean;
  scores: Record<string, number>;
  weights: Record<string, number>;
  tasks: { id: string; prompt: string; correct: boolean; message: string; warnings: string[] }[];
  strengths: string[];
  mistakes: string[];
  missing_insights: string[];
  improvements: string[];
  summary: string;
  feedback_mode: "ai" | "rubric";
  recommended_next: { mission_id: string; title: string } | null;
  reward: (Rewards & { id: string }) | null;
  reward_note: string;
  created_at?: string;
}

export interface RoadmapItem {
  kind: "path" | "mission" | "interview" | "external" | "remedial";
  label: string;
  href: string | null;
  progress: number;
  done: boolean;
  available: boolean;
  hours: number;
  evidence: string;
  demonstrated?: boolean;
}

export interface RoadmapStage {
  index: number;
  title: string;
  skills: string[];
  status: "completed" | "current" | "upcoming" | "locked" | "coming_soon";
  progress: number;
  hours_remaining: number;
  items: RoadmapItem[];
}

export interface Roadmap {
  goal: { id: string; label: string; experience: string } | null;
  stages?: RoadmapStage[];
  next_action?: { label: string; href: string | null; reason: string; stage: string } | null;
  adjustments?: { id: string; change: string; reason: string; at: string }[];
  summary?: { stages_completed: number; stages_total: number; live_stages: number; hours_remaining: number };
}

export type Tier = "none" | "practised" | "demonstrated" | "project_proven";

export interface SkillLevel {
  id: string;
  name: string;
  available: boolean;
  level: number;
  tier: Tier;
  evidence: string[];
}

export interface ProofProject {
  id: string;
  kind: "mission" | "team";
  title: string;
  business_problem: string;
  skills_used: string[];
  description: string;
  contribution: string;
  evaluation: string;
  completed_at: string;
}

export interface Passport {
  skills: SkillLevel[];
  projects: ProofProject[];
  missions: { id: string; title: string; score: number; passed: boolean; at: string }[];
  challenges: { solved: number; verified: number; accuracy_pct: number; paths_completed: number; milestones: string[] };
  interviews: { category: string; difficulty: string; overall: number; at: string }[];
  battles: { title: string; rank: number; score: number; solved: number; participants: number }[];
  disclaimer: string;
}

export interface PublicProof extends Partial<Passport> {
  handle: string;
  display_name: string;
  avatar: AvatarConfig | null;
  headline: string;
  bio: string;
  selected_skills: string[];
  disclaimer: string;
  card?: { face: import("@/components/eco/SkillProofCard").CardFace; theme: import("@/components/eco/SkillProofCard").CardTheme; finish: import("@/components/eco/SkillProofCard").CardFinish; disclaimer: string };
}

export interface Battle {
  id: string;
  title: string;
  category: string;
  difficulty: string;
  starts_at: string;
  ends_at: string;
  status: "upcoming" | "active" | "completed" | "announced";
  participants: number;
  registered: boolean;
  entry: string;
  description: string;
  rewards: Record<string, Rewards & { badge?: string }>;
}

export interface Recommendation {
  id: string;
  kind: string;
  title: string;
  reason: string;
  action_label: string;
  action_href: string;
  available: boolean;
}

export const TIER_LABEL: Record<Tier, string> = {
  none: "Not started",
  practised: "Practised",
  demonstrated: "Demonstrated",
  project_proven: "Project-proven",
};

export const TIER_HELP: Record<Tier, string> = {
  none: "No activity yet.",
  practised: "Attempted relevant activities.",
  demonstrated: "Passed defined SkillSprint assessments.",
  project_proven: "Completed an evaluated practical project.",
};

/** Tell the app shell to pull newly granted server rewards into the player's world. */
export function announceRewards() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("ss:rewards"));
}
