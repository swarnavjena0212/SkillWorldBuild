import type { GameData, PersonaId } from "@/types/state";
import { STATE_VERSION } from "@/types/state";
import type { AvatarId, BuildingLevels, CalamityEvent, LeagueHistoryEntry, LeagueTierId, PlayerProfile } from "@/types/game";
import { dateKey, seeded, weekStart } from "@/lib/utils";
import { weekBounds } from "@/lib/league";

const DAY = 86_400_000;
const EMPTY_BUILDINGS: BuildingLevels = { foundation: 0, walls: 0, roof: 0, windows: 0, garden: 0, fence: 0, furniture: 0, workshop: 0 };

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
    notifications: [{ id: "n-welcome", title: "Welcome to SkillSprint!", body: "Solve your first SQL challenge to start building.", at: now, read: false, href: "/practice" }],
  };
}

/* ------------------------------------------------------------------ */
/*  Demo personas: same rules, different habits, visibly different    */
/*  outcomes in rank, house level and event damage.                   */
/* ------------------------------------------------------------------ */

export interface PersonaMeta {
  id: PersonaId;
  name: string;
  avatar: AvatarId;
  habit: string;
  summary: string;
  tone: "emerald" | "amber" | "rose";
}

export const PERSONAS: PersonaMeta[] = [
  { id: "consistent", name: "Meera Iyer", avatar: "sage", habit: "Practises every single day", summary: "48-day streak, #1 in Diamond, a fully built family home and almost no event damage.", tone: "emerald" },
  { id: "moderate", name: "Alex Morgan", avatar: "nova", habit: "Practises most days", summary: "12-day streak with a missed day, mid-table in Gold, a brick house with some storm damage to repair.", tone: "amber" },
  { id: "inconsistent", name: "Jordan Lee", avatar: "blaze", habit: "Rarely practises", summary: "No streak, bottom of Bronze, still in a wooden hut, and two unrepaired events have left it at 64% condition.", tone: "rose" },
];

interface PersonaSpec {
  profile: Omit<PlayerProfile, "joinedAt" | "interests" | "skills"> & { joinedDaysAgo: number };
  xp: number;
  resources: GameData["resources"];
  streak: { current: number; best: number; lastActiveDaysAgo: number };
  buildings: BuildingLevels;
  events: Omit<CalamityEvent, "id" | "at">[];
  eventDays: number[];
  wards: "all" | "missedOne" | "one";
  completed: string[];
  historic: number;
  attempts: number;
  correct: number;
  tier: LeagueTierId;
  points: (elapsed: number) => number;
  wins: number;
  history: LeagueHistoryEntry[];
  xpPattern: (i: number, r: () => number) => number;
  projectScore?: number;
  activity: { kind: GameData["activity"][number]["kind"]; title: string; detail?: string; daysAgo: number; reward?: GameData["activity"][number]["reward"] }[];
  notifications: { title: string; body: string; href: string; daysAgo: number; read?: boolean }[];
}

const SPECS: Record<PersonaId, PersonaSpec> = {
  consistent: {
    profile: { name: "Meera Iyer", email: "meera@skillsprint.demo", avatar: "sage", experience: "Advanced", dailyMinutes: 30, joinedDaysAgo: 120 },
    xp: 18450,
    resources: { wood: 340, stone: 260, gold: 210, gems: 40 },
    streak: { current: 48, best: 48, lastActiveDaysAgo: 1 },
    buildings: { foundation: 3, walls: 3, roof: 3, windows: 2, furniture: 3, garden: 3, fence: 2, workshop: 1 },
    events: [
      { type: "storm", intensity: 1, rawDamage: 11, mitigation: 0.85, damage: 2, repaired: true },
      { type: "meteor", intensity: 1, rawDamage: 13, mitigation: 0.85, damage: 0, repaired: true },
    ],
    eventDays: [2.4, 9.3],
    wards: "all",
    completed: ["f1", "f2", "f3", "w1", "w2", "w3", "j1", "j2", "j3", "a1", "a2", "a3", "s1", "s2", "wf1", "wf2"],
    historic: 214,
    attempts: 248,
    correct: 231,
    tier: "diamond",
    points: (e) => Math.round(1400 + 1100 * e),
    wins: 6,
    history: [
      { week: "Last week", tier: "diamond", rank: 1, points: 2480, outcome: "stayed" },
      { week: "2 weeks ago", tier: "platinum", rank: 1, points: 2310, outcome: "promoted" },
      { week: "3 weeks ago", tier: "gold", rank: 2, points: 2105, outcome: "promoted" },
      { week: "4 weeks ago", tier: "silver", rank: 1, points: 1980, outcome: "promoted" },
      { week: "5 weeks ago", tier: "bronze", rank: 1, points: 1760, outcome: "promoted" },
    ],
    xpPattern: (_i, r) => Math.round(150 + r() * 90),
    projectScore: 94,
    activity: [
      { kind: "challenge", title: "Solved “Running revenue”", detail: "Window Functions · Hard", daysAgo: 0.8, reward: { xp: 137, wood: 25, stone: 20, gold: 5 } },
      { kind: "league", title: "Won the Diamond league week", detail: "1st of 20", daysAgo: 1.1, reward: { xp: 500, gold: 120, gems: 20 } },
      { kind: "upgrade", title: "Upgraded Furniture: Patio table and umbrella", detail: "Comfort", daysAgo: 2 },
      { kind: "calamity", title: "A storm passed over", detail: "Defences absorbed 85%. Only 2% damage", daysAgo: 2.4 },
      { kind: "repair", title: "Repaired storm damage", detail: "Condition +2%", daysAgo: 2.3, reward: { xp: 15 } },
      { kind: "project", title: "Completed project: Retail Business Performance Analysis", detail: "Score 94/100", daysAgo: 20, reward: { xp: 250, gold: 60, stone: 40 } },
    ],
    notifications: [
      { title: "You're #1 in Diamond", body: "Keep your streak going to defend the crown.", href: "/leagues", daysAgo: 0.2 },
      { title: "Calm week ahead", body: "Your defences and 6 wards keep this week's event mild.", href: "/calamities", daysAgo: 0.5, read: true },
    ],
  },
  moderate: {
    profile: { name: "Alex Morgan", email: "alex@skillsprint.demo", avatar: "nova", experience: "Intermediate", dailyMinutes: 15, joinedDaysAgo: 58 },
    xp: 5820,
    resources: { wood: 120, stone: 80, gold: 45, gems: 12 },
    streak: { current: 12, best: 21, lastActiveDaysAgo: 1 },
    buildings: { foundation: 2, walls: 2, roof: 1, windows: 1, furniture: 1, garden: 1, fence: 1, workshop: 0 },
    events: [
      { type: "storm", intensity: 3, rawDamage: 20, mitigation: 0.4, damage: 12, repaired: false },
      { type: "blizzard", intensity: 2, rawDamage: 12, mitigation: 0.5, damage: 6, repaired: true },
    ],
    eventDays: [1.4, 8.6],
    wards: "missedOne",
    completed: ["f1", "f2", "f3", "w1", "w2", "w3", "j1", "j2", "a1"],
    historic: 66,
    attempts: 91,
    correct: 75,
    tier: "gold",
    points: (e) => Math.round(760 + 560 * e),
    wins: 1,
    history: [
      { week: "Last week", tier: "gold", rank: 6, points: 1410, outcome: "stayed" },
      { week: "2 weeks ago", tier: "silver", rank: 2, points: 1690, outcome: "promoted" },
      { week: "3 weeks ago", tier: "silver", rank: 9, points: 980, outcome: "stayed" },
      { week: "4 weeks ago", tier: "bronze", rank: 1, points: 1820, outcome: "promoted" },
      { week: "5 weeks ago", tier: "bronze", rank: 7, points: 760, outcome: "stayed" },
      { week: "6 weeks ago", tier: "bronze", rank: 14, points: 420, outcome: "stayed" },
    ],
    xpPattern: (i, r) => (i === 6 ? 0 : Math.round(40 + r() * 160)),
    activity: [
      { kind: "challenge", title: "Solved “Customers per city”", detail: "Aggregations · Medium", daysAgo: 0.9, reward: { xp: 70, wood: 20, stone: 10 } },
      { kind: "upgrade", title: "Built a Picket fence", detail: "Defence +8%", daysAgo: 1.2 },
      { kind: "calamity", title: "A storm hit your village", detail: "12% cosmetic damage, repairable", daysAgo: 1.4 },
      { kind: "challenge", title: "Solved “What's in the basket?”", detail: "Joins · Medium", daysAgo: 1.8, reward: { xp: 87, wood: 20, stone: 10 } },
      { kind: "league", title: "Finished #6 in Gold league", detail: "Held your place", daysAgo: 3.1, reward: { xp: 110, gold: 15 } },
      { kind: "achievement", title: "Unlocked badge: On Fire", detail: "7-day streak", daysAgo: 6 },
    ],
    notifications: [
      { title: "Storm damage needs repair", body: "Complete a recovery challenge to restore your house.", href: "/calamities", daysAgo: 1.4 },
      { title: "So close to promotion", body: "You're just outside the Gold promotion zone this week.", href: "/leagues", daysAgo: 0.3 },
      { title: "New daily challenge", body: "Find the top five customers by total purchase amount.", href: "/practice", daysAgo: 0.1, read: true },
    ],
  },
  inconsistent: {
    profile: { name: "Jordan Lee", email: "jordan@skillsprint.demo", avatar: "blaze", experience: "Beginner", dailyMinutes: 10, joinedDaysAgo: 45 },
    xp: 640,
    resources: { wood: 35, stone: 10, gold: 5, gems: 0 },
    streak: { current: 0, best: 3, lastActiveDaysAgo: 9 },
    buildings: { foundation: 1, walls: 1, roof: 1, windows: 0, furniture: 0, garden: 0, fence: 0, workshop: 0 },
    events: [
      { type: "earthquake", intensity: 5, rawDamage: 27, mitigation: 0.19, damage: 22, repaired: false },
      { type: "blizzard", intensity: 4, rawDamage: 18, mitigation: 0.22, damage: 14, repaired: false },
      { type: "storm", intensity: 4, rawDamage: 20, mitigation: 0.2, damage: 16, repaired: true },
    ],
    eventDays: [0.6, 7.5, 14.4],
    wards: "one",
    completed: ["f1", "f2", "w1"],
    historic: 5,
    attempts: 21,
    correct: 8,
    tier: "bronze",
    points: (e) => Math.round(40 + 60 * e),
    wins: 0,
    history: [
      { week: "Last week", tier: "bronze", rank: 17, points: 120, outcome: "stayed" },
      { week: "2 weeks ago", tier: "bronze", rank: 12, points: 340, outcome: "stayed" },
      { week: "3 weeks ago", tier: "silver", rank: 18, points: 90, outcome: "demoted" },
      { week: "4 weeks ago", tier: "silver", rank: 11, points: 610, outcome: "stayed" },
    ],
    xpPattern: (i) => (i === 3 ? 85 : i === 10 ? 40 : 0),
    activity: [
      { kind: "calamity", title: "An earthquake shook your hut", detail: "22% cosmetic damage, repairable", daysAgo: 0.6 },
      { kind: "calamity", title: "A blizzard buried your hut", detail: "14% cosmetic damage, repairable", daysAgo: 7.5 },
      { kind: "challenge", title: "Solved “Mumbai shoppers”", detail: "Filtering · Easy", daysAgo: 9, reward: { xp: 40, wood: 15 } },
      { kind: "league", title: "Finished #17 in Bronze league", detail: "Few challenges completed", daysAgo: 3.1 },
      { kind: "repair", title: "Repaired storm damage", detail: "Condition +16%", daysAgo: 13, reward: { xp: 15 } },
    ],
    notifications: [
      { title: "2 repairs are waiting", body: "Your hut is at 64%. Each recovery challenge takes under a minute.", href: "/calamities", daysAgo: 0.6 },
      { title: "Your streak reset", body: "One challenge today starts a new streak and earns a protective ward.", href: "/practice", daysAgo: 2 },
      { title: "This week's event looks fierce", body: "Bottom of the table and no wards. A few daily challenges would soften it.", href: "/calamities", daysAgo: 0.3 },
    ],
  },
};

export function createPersonaState(id: PersonaId, now = Date.now()): GameData {
  const p = SPECS[id];
  const s = createGuestState(now);
  const ws = weekStart(new Date(now));

  // Wards cover the last 7 days: every day, all but two, or a single day.
  const past = [1, 2, 3, 4, 5, 6].map((n) => dateKey(new Date(now - n * DAY)));
  const wardDays = p.wards === "all" ? past : p.wards === "one" ? past.slice(5) : past.filter((_, i) => i !== 1 && i !== 4);

  const rand = seeded(id.length * 13 + 7);
  const xpByDay: Record<string, number> = {};
  for (let i = 13; i >= 1; i--) xpByDay[dateKey(new Date(now - i * DAY))] = p.xpPattern(13 - i, rand);

  const events: CalamityEvent[] = p.events.map((e, i) => ({ ...e, id: `e-${id}-${i}`, at: now - p.eventDays[i] * DAY }));
  const condition = 100 - events.filter((e) => !e.repaired).reduce((a, e) => a + e.damage, 0);
  const { elapsed } = weekBounds(now);

  return {
    ...s,
    auth: { status: "authenticated", isDemo: true, persona: id },
    onboarded: true,
    profile: {
      name: p.profile.name,
      email: p.profile.email,
      avatar: p.profile.avatar,
      experience: p.profile.experience,
      dailyMinutes: p.profile.dailyMinutes,
      interests: ["programming", "data-analytics", "business-strategy"],
      skills: ["sql"],
      joinedAt: now - p.profile.joinedDaysAgo * DAY,
    },
    xp: p.xp,
    resources: p.resources,
    streak: { current: p.streak.current, best: p.streak.best, lastActive: dateKey(new Date(now - p.streak.lastActiveDaysAgo * DAY)) },
    buildings: p.buildings,
    world: { condition, events },
    wardDays,
    learning: {
      completed: p.completed,
      historicCompleted: p.historic,
      attempts: p.attempts,
      correct: p.correct,
      log: p.completed
        .slice(-3)
        .reverse()
        .map((c, i) => ({ challengeId: c, correct: true, at: now - (p.streak.lastActiveDaysAgo + i * 0.9) * DAY, xp: 70 })),
      daily: null,
    },
    league: { tier: p.tier, points: p.points(elapsed), weekKey: dateKey(ws), wins: p.wins, history: p.history },
    projects: p.projectScore
      ? {
          "retail-performance": {
            status: "completed",
            answers: {},
            score: p.projectScore,
            attempts: 1,
            submittedAt: now - 20 * DAY,
            criteria: [
              { id: "correctness", label: "Query correctness", score: 96 },
              { id: "depth", label: "Analytical depth", score: 100 },
              { id: "communication", label: "Insight communication", score: 88 },
              { id: "quality", label: "Code quality", score: 85 },
            ],
          },
        }
      : {},
    activity: p.activity.map((a, i) => ({ id: `act-${id}-${i}`, kind: a.kind, title: a.title, detail: a.detail, at: now - a.daysAgo * DAY, reward: a.reward })).sort((a, b) => b.at - a.at),
    notifications: p.notifications.map((n, i) => ({ id: `n-${id}-${i}`, title: n.title, body: n.body, href: n.href, at: now - n.daysAgo * DAY, read: !!n.read })),
    xpByDay,
  };
}

/** The default "Play the demo" player. */
export const createDemoState = (now = Date.now()) => createPersonaState("moderate", now);
