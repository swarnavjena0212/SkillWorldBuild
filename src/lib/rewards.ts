import type { Difficulty, Reward } from "@/types/game";

const BASE: Record<Difficulty, Reward & { league: number }> = {
  Easy: { xp: 40, wood: 15, stone: 0, gold: 0, league: 10 },
  Medium: { xp: 70, wood: 20, stone: 10, gold: 0, league: 20 },
  Hard: { xp: 110, wood: 25, stone: 20, gold: 5, league: 35 },
};

export interface ChallengeRewardInput {
  difficulty: Difficulty;
  correct: boolean;
  hintsUsed: number;
  alreadyCompleted: boolean;
  isDaily: boolean;
  workshopLevel: number;
  streak: number;
}

export interface ChallengeReward extends Reward {
  leaguePoints: number;
  notes: string[];
}

/**
 * Rewards follow genuine learning: correctness and difficulty pay; repeats and wrong
 * answers don't, so spamming submissions can never climb the leaderboard.
 */
export function computeChallengeReward(i: ChallengeRewardInput): ChallengeReward {
  if (!i.correct) {
    return { xp: 0, wood: 0, stone: 0, gold: 0, leaguePoints: 0, notes: ["No penalty for wrong answers. Try again!"] };
  }
  if (i.alreadyCompleted) {
    return { xp: 10, wood: 0, stone: 0, gold: 0, leaguePoints: 0, notes: ["Practice replay: small XP, no resources or league points."] };
  }
  const b = BASE[i.difficulty];
  const notes: string[] = [];
  const hintFactor = Math.max(0.6, 1 - 0.15 * i.hintsUsed);
  if (i.hintsUsed) notes.push(`Hints used: −${Math.round((1 - hintFactor) * 100)}% XP`);
  const dailyFactor = i.isDaily ? 1.25 : 1;
  if (i.isDaily) notes.push("Daily challenge bonus: +25% XP and a protective ward");
  const woodFactor = 1 + 0.1 * i.workshopLevel;
  if (i.workshopLevel) notes.push(`Workspace bonus: +${i.workshopLevel * 10}% wood`);
  const streakBonus = Math.min(i.streak, 10);
  if (streakBonus) notes.push(`Streak bonus: +${streakBonus} league points`);

  return {
    xp: Math.round(b.xp * hintFactor * dailyFactor),
    wood: Math.round((b.wood ?? 0) * woodFactor),
    stone: b.stone ?? 0,
    gold: b.gold ?? 0,
    leaguePoints: Math.round(b.league * hintFactor) + streakBonus,
    notes,
  };
}

export const REPAIR_XP = 15;
