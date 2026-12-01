import type { GameData } from "@/types/state";
import { STATE_VERSION } from "@/types/state";
import type { BuildingLevels, PlayerProfile } from "@/types/game";
import { dateKey, seeded, weekStart } from "@/lib/utils";
import { weekBounds } from "@/lib/league";

const DAY = 86_400_000;
const EMPTY_BUILDINGS: BuildingLevels = { foundation: 0, walls: 0, roof: 0, windows: 0, garden: 0, fence: 0, tower: 0, workshop: 0 };

const baseProfile = (now: number): PlayerProfile => ({
  name: "",
  email: "",
  avatar: "nova",
  interests: [],
  skills: ["sql"],
  experience: "Beginner",
  dailyMinutes: 10,
  joinedAt: now,
});

/** Logged-out shell. Also the default before localStorage has been read. */
export function createGuestState(now = Date.now()): GameData {
  return {
    version: STATE_VERSION,
    auth: { status: "guest", isDemo: false },
    onboarded: false,
    profile: baseProfile(now),
    xp: 0,
    resources: { wood: 120, stone: 80, gold: 45, gems: 0 },
    streak: { current: 0, best: 0, lastActive: null },
    buildings: { ...EMPTY_BUILDINGS },
    world: { condition: 100, events: [] },
    wardDays: [],
    learning: { completed: [], historicCompleted: 0, attempts: 0, correct: 0, log: [], daily: null },
    league: { tier: "bronze", points: 0, weekKey: dateKey(weekStart(new Date(now))), history: [], wins: 0 },
    projects: {},
    badges: [],
    activity: [],
    notifications: [],
    waitlist: [],
    xpByDay: {},
  };
}

/** A brand-new learner: starter resources so the first build is possible on day one. */
export function createNewPlayer(name: string, email: string, now = Date.now()): GameData {
  const s = createGuestState(now);
  return {
    ...s,
    auth: { status: "authenticated", isDemo: false },
    profile: { ...s.profile, name, email },
    activity: [{ id: "a-join", kind: "achievement", title: "Joined SkillSprint", detail: "Starter pack: 120 wood, 80 stone, 45 gold", at: now }],
    notifications: [
      { id: "n-welcome", title: "Welcome to SkillSprint!", body: "Solve your first SQL challenge to start building.", at: now, read: false, href: "/practice" },
    ],
  };
}

/** "Alex" — a mid-journey player so every screen has something real to show. */
export function createDemoState(now = Date.now()): GameData {
  const s = createGuestState(now);
  const ws = weekStart(new Date(now));
  const today = dateKey(new Date(now));
  const yesterday = dateKey(new Date(now - DAY));

  // Wards: every day so far this week except one missed day.
  const wardDays: string[] = [];
  for (let d = new Date(ws); dateKey(d) < today; d = new Date(d.getTime() + DAY)) wardDays.push(dateKey(d));
  if (wardDays.length > 2) wardDays.splice(1, 1);

  const rand = seeded(42);
  const xpByDay: Record<string, number> = {};
  for (let i = 13; i >= 1; i--) xpByDay[dateKey(new Date(now - i * DAY))] = i === 6 ? 0 : Math.round(40 + rand() * 160);

  const { elapsed } = weekBounds(now);

  return {
    ...s,
    auth: { status: "authenticated", isDemo: true },
    onboarded: true,
    profile: {
      name: "Alex Morgan",
      email: "alex@skillsprint.demo",
      avatar: "nova",
      interests: ["programming", "data-analytics", "business-strategy"],
      skills: ["sql"],
      experience: "Intermediate",
      dailyMinutes: 15,
      joinedAt: now - 58 * DAY,
    },
    xp: 5820,
    resources: { wood: 120, stone: 80, gold: 45, gems: 12 },
    streak: { current: 12, best: 21, lastActive: yesterday },
    buildings: { foundation: 2, walls: 2, roof: 1, windows: 1, garden: 1, fence: 1, tower: 0, workshop: 0 },
    world: {
      condition: 88,
      events: [
        { id: "e-storm", type: "storm", intensity: 3, rawDamage: 20, mitigation: 0.4, damage: 12, at: now - 1.4 * DAY, repaired: false },
        { id: "e-blizzard", type: "blizzard", intensity: 2, rawDamage: 12, mitigation: 0.5, damage: 6, at: now - 8.6 * DAY, repaired: true },
      ],
    },
    wardDays,
    learning: {
      completed: ["f1", "f2", "f3", "w1", "w2", "w3", "j1", "j2", "a1"],
      historicCompleted: 66,
      attempts: 91,
      correct: 75,
      log: [
        { challengeId: "a1", correct: true, at: now - 0.9 * DAY, xp: 70 },
        { challengeId: "j2", correct: true, at: now - 1.8 * DAY, xp: 87 },
        { challengeId: "j1", correct: true, at: now - 2.7 * DAY, xp: 70 },
      ],
      daily: null,
    },
    league: {
      tier: "gold",
      points: Math.round(760 + 560 * elapsed),
      weekKey: dateKey(ws),
      wins: 1,
      history: [
        { week: "Last week", tier: "gold", rank: 6, points: 1410, outcome: "stayed" },
        { week: "2 weeks ago", tier: "silver", rank: 2, points: 1690, outcome: "promoted" },
        { week: "3 weeks ago", tier: "silver", rank: 9, points: 980, outcome: "stayed" },
        { week: "4 weeks ago", tier: "bronze", rank: 1, points: 1820, outcome: "promoted" },
        { week: "5 weeks ago", tier: "bronze", rank: 7, points: 760, outcome: "stayed" },
        { week: "6 weeks ago", tier: "bronze", rank: 14, points: 420, outcome: "stayed" },
      ],
    },
    activity: [
      { id: "d1", kind: "challenge", title: "Solved “Customers per city”", detail: "Aggregations · Medium", at: now - 0.9 * DAY, reward: { xp: 70, wood: 20, stone: 10 } },
      { id: "d2", kind: "upgrade", title: "Built a Picket fence", detail: "Defence +8%", at: now - 1.2 * DAY },
      { id: "d3", kind: "calamity", title: "A storm hit your village", detail: "12% cosmetic damage, repairable", at: now - 1.4 * DAY },
      { id: "d4", kind: "challenge", title: "Solved “What's in the basket?”", detail: "Joins · Medium", at: now - 1.8 * DAY, reward: { xp: 87, wood: 20, stone: 10 } },
      { id: "d5", kind: "league", title: "Finished #6 in Gold league", detail: "Held your place", at: now - 3.1 * DAY, reward: { xp: 110, gold: 15 } },
      { id: "d6", kind: "achievement", title: "Unlocked badge: On Fire", detail: "7-day streak", at: now - 6 * DAY },
    ],
    notifications: [
      { id: "n1", title: "Storm damage needs repair", body: "Complete a recovery challenge to restore your house.", at: now - 1.4 * DAY, read: false, href: "/calamities" },
      { id: "n2", title: "So close to promotion", body: "You're just outside the Gold promotion zone this week.", at: now - 0.3 * DAY, read: false, href: "/leagues" },
      { id: "n3", title: "New daily challenge", body: "Find the top five customers by total purchase amount.", at: now - 0.1 * DAY, read: true, href: "/practice" },
    ],
    xpByDay,
  };
}
