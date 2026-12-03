/** Types for the Career Cards API. Eligibility and unlocks are decided on the server only. */

export type Tier = "silver" | "gold" | "platinum" | "diamond";
export type Category = "skill" | "opportunity" | "excellence";

export interface Requirement {
  metric: string;
  op: ">=" | "==" | "includes_all";
  value: number | string[];
  label: string;
  met: boolean;
  current: number | string[] | null;
  progress: string;
  available: boolean;
  source?: string;
}

export interface CareerCardData {
  id: string;
  title: string;
  description: string;
  category: Category;
  tier: Tier;
  skill_category: string;
  design: { motif?: string };
  unlock_mode: "auto" | "claim";
  validity_days: number | null;
  reward: { xp?: number; wood?: number; stone?: number; gold?: number; league_points?: number; badge?: string } | null;
  issuer: string;
  requirements: Requirement[];
  met: number;
  total: number;
  blocked_by: string[];
  status: "locked" | "claimable" | "unlocked" | "expired" | "revoked";
  reference?: string;
  is_public?: boolean;
  seen?: boolean;
  unlocked_at?: string | null;
  expires_at?: string | null;
  evidence?: { label: string; value: string; source: string }[];
}

export interface CareerOverview {
  summary: { unlocked: number; total: number; highest_tier: Tier | null; claimable: number };
  owned: CareerCardData[];
  available: CareerCardData[];
  granted: { id: string; title: string; xp: number }[];
  disclaimer: string;
  role: "learner" | "employer" | "admin";
}

export interface Employer {
  id: string;
  name: string;
  verified: boolean;
  is_demo: boolean;
  description: string;
}

export interface Eligibility {
  eligible: boolean;
  cards: { id: string; title: string; tier: Tier; held: boolean }[];
  rules: Requirement[];
  missing: string[];
}

export interface OpportunityData {
  id: string;
  title: string;
  description: string;
  type: string;
  role: string;
  skill_category: string;
  location: string;
  work_mode: string;
  duration: string;
  experience_level: string;
  compensation: string | null;
  positions: number | null;
  required_skills: string[];
  deadline: string | null;
  window: "open" | "closing_soon" | "closed";
  status: string;
  is_demo: boolean;
  mission_id: string | null;
  employer: Employer | null;
  eligibility: Eligibility;
  reasons: string[];
  application: { id: string; status: string } | null;
}

export interface Snapshot {
  display_name: string;
  opportunity?: string;
  card?: { title: string; tier: Tier; category?: Category; skill_category?: string; motif?: string; reference: string; verify_path: string; issued: string | null; evidence: { label: string; value: string; source: string }[] };
  skillproof?: { handle: string; path: string };
  missions?: { title: string; score: number }[];
  interviews?: { category: string; best_score: number }[];
  battles?: { solved: number; wins: number };
}

export interface ApplicationData {
  id: string;
  opportunity: Omit<OpportunityData, "eligibility" | "reasons" | "application"> | null;
  status: string;
  status_label: string;
  share: Record<string, boolean>;
  snapshot: Snapshot;
  consent_at: string | null;
  submitted_at: string | null;
  can_withdraw: boolean;
  history: { status: string; label: string; by: string; note: string; at: string }[];
}

export interface ChallengeData {
  id: string;
  title: string;
  brief: string;
  mission_id: string;
  status: string;
  is_demo: boolean;
  employer: Employer | null;
  best_score?: number | null;
  submission?: { score: number; employer_status: string; at: string } | null;
}

export interface OpportunityDetail extends Omit<OpportunityData, "application"> {
  application: ApplicationData | null;
  challenge: ChallengeData | null;
  share_options: string[];
  disclaimer: string;
}

export const TIER_LABEL: Record<Tier, string> = { silver: "Silver", gold: "Gold", platinum: "Platinum", diamond: "Diamond" };
export const TIER_RANK: Record<Tier, number> = { silver: 1, gold: 2, platinum: 3, diamond: 4 };
export const CATEGORY_LABEL: Record<Category, string> = { skill: "Skill card", opportunity: "Opportunity card", excellence: "Excellence card" };
export const TYPE_LABEL: Record<string, string> = { internship: "Internship", full_time: "Full-time role", interview: "Interview", mentorship: "Mentorship", project: "Industry project", challenge: "Sponsored challenge" };
export const SHARE_LABEL: Record<string, { label: string; body: string }> = {
  card: { label: "Career Card", body: "The card, its verification link and the evidence behind it." },
  skillproof: { label: "SkillProof link", body: "Only if your SkillProof profile is public." },
  missions: { label: "Passed missions", body: "Titles and scores of missions you passed." },
  interviews: { label: "Mock interview scores", body: "Your best score in each interview category." },
  battles: { label: "Live Battle results", body: "Problems solved and wins." },
};

export const fmtDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
