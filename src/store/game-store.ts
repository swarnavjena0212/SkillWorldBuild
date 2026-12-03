"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { GameData, PersonaId } from "@/types/state";
import type { AvatarConfig } from "@/types/avatar";
import { STATE_VERSION } from "@/types/state";
import type { ActivityItem, BuildingId, CalamityEvent, CalamityType, ExperienceLevel, NotificationItem } from "@/types/game";
import { createDemoState, createGuestState, createNewPlayer, createPersonaState } from "@/data/mock-user";
import { BADGES, type BadgeDef } from "@/data/badges";
import { BUILDING_MAP } from "@/data/buildings";
import { getProject } from "@/data/mock-projects";
import { TIER_MAP } from "@/data/mock-leagues";
import { sqlModule } from "@/modules/skills/sql";
import { applyCost, buildingStatus } from "@/lib/game-economy";
import { computeChallengeReward, REPAIR_XP, type ChallengeReward } from "@/lib/rewards";
import { defenceStrength, levelFromXp, unlockedPathIds } from "@/lib/progression";
import { CALAMITIES, CONDITION_FLOOR, computeForecast, type Forecast } from "@/lib/calamity";
import { getStandings } from "@/lib/league";
import { evaluateProject, type ProjectEvaluation } from "@/lib/mock-evaluation";
import { dateKey, daysBetween, recentWards, uid, weekStart } from "@/lib/utils";

export interface ChallengeOutcome {
  reward: ChallengeReward;
  levelUp: number | null;
  newBadges: BadgeDef[];
  isDaily: boolean;
}

interface Actions {
  /** Begins a session for an authenticated user, restoring their saved world when one exists. */
  startSession: (user: { id: string; name: string; email: string; mode: "server" | "local" }, saved: GameData | null) => void;
  demoLogin: () => void;
  loadPersona: (id: PersonaId, session?: { userId: string; mode: "server" | "local" }) => void;
  logout: () => void;
  setAvatar: (config: AvatarConfig) => void;
  completeOnboarding: (p: { skills: string[]; experience: ExperienceLevel; dailyMinutes: number; goal: string }) => void;
  ensureDaily: () => void;
  submitChallenge: (challengeId: string, correct: boolean, hintsUsed: number) => ChallengeOutcome;
  upgradeBuilding: (id: BuildingId) => { ok: boolean; newBadges: BadgeDef[] };
  getForecast: (type: CalamityType) => Forecast;
  simulateCalamity: (type: CalamityType) => CalamityEvent;
  repairEvent: (eventId: string) => void;
  saveProjectDraft: (projectId: string, answers: Record<string, string>) => void;
  submitProject: (projectId: string, answers: Record<string, string>) => ProjectEvaluation & { newBadges: BadgeDef[] };
  markAllRead: () => void;
  /** Server-decided notices (e.g. Career Cards) shown in the bell. */
  addNotifications: (items: { title: string; body: string; href: string }[]) => void;
  markRead: (id: string) => void;
  toggleWaitlist: (skillId: string) => void;
  updateProfile: (p: Partial<GameData["profile"]>) => void;
  resetDemo: () => void;
  /** Applies rewards the server already decided and marked claimed (missions, battles, teams, interviews). */
  applyServerRewards: (grants: { id: string; title: string; xp: number; wood?: number; stone?: number; gold?: number; league_points?: number; source_type: string }[]) => void;
}

export type GameStore = GameData & Actions;

const MAX_LOG = 40;

const activity = (a: Omit<ActivityItem, "id" | "at">): ActivityItem => ({ ...a, id: uid(), at: Date.now() });
const notification = (n: Omit<NotificationItem, "id" | "at" | "read">): NotificationItem => ({ ...n, id: uid(), at: Date.now(), read: false });

/** Award any newly earned badges and announce them. */
function withBadges(s: GameData): { state: GameData; newBadges: BadgeDef[] } {
  const newBadges = BADGES.filter((b) => !s.badges.includes(b.id) && b.check(s));
  if (!newBadges.length) return { state: s, newBadges };
  return {
    newBadges,
    state: {
      ...s,
      badges: [...s.badges, ...newBadges.map((b) => b.id)],
      activity: [...newBadges.map((b) => activity({ kind: "achievement", title: `Unlocked badge: ${b.name}`, detail: b.description })), ...s.activity].slice(0, MAX_LOG),
      notifications: [...newBadges.map((b) => notification({ title: `Badge unlocked: ${b.name}`, body: b.description, href: "/profile" })), ...s.notifications],
    },
  };
}

/** Seeded worlds already "own" their badges, so award them without announcements. */
const withSilentBadges = (s: GameData): GameData => ({ ...s, badges: BADGES.filter((b) => b.check(s)).map((b) => b.id) });

const dataOf = (s: GameStore): GameData => {
  const { version, auth, onboarded, profile, xp, resources, streak, buildings, world, wardDays, learning, league, projects, badges, activity, notifications, waitlist, xpByDay } = s;
  return { version, auth, onboarded, profile, xp, resources, streak, buildings, world, wardDays, learning, league, projects, badges, activity, notifications, waitlist, xpByDay };
};

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      ...createGuestState(),

      startSession: (user, saved) => {
        const auth = { status: "authenticated" as const, isDemo: false, userId: user.id, mode: user.mode };
        if (saved && saved.version === STATE_VERSION) set({ ...saved, auth });
        else set({ ...createNewPlayer(user.name, user.email), auth });
      },

      demoLogin: () => set(withSilentBadges(createDemoState())),

      loadPersona: (id, session) => {
        const state = withSilentBadges(createPersonaState(id));
        set({ ...state, auth: { ...state.auth, userId: session?.userId, mode: session?.mode } });
      },

      setAvatar: (config) => set((s) => ({ profile: { ...s.profile, avatarConfig: config } })),

      logout: () => set((s) => ({ auth: { ...s.auth, status: "guest" } })),

      completeOnboarding: (p) =>
        set((s) => ({
          onboarded: true,
          profile: { ...s.profile, ...p, interests: p.skills },
          activity: [activity({ kind: "achievement", title: "Your world was founded", detail: `${p.experience} · ${p.dailyMinutes} min a day` }), ...s.activity],
        })),

      ensureDaily: () => {
        const s = get();
        const today = dateKey();
        const wk = dateKey(weekStart());
        const patch: Partial<GameData> = {};
        if (s.league.weekKey !== wk) {
          // New league week: archive last week, start fresh. Earned progress is never lost.
          const standings = getStandings({ name: s.profile.name, avatar: s.profile.avatar, points: s.league.points, streak: s.streak.current }, Date.now() - 1);
          const me = standings.find((r) => r.isYou)!;
          patch.league = {
            ...s.league,
            points: 0,
            weekKey: wk,
            history: [{ week: "Last week", tier: s.league.tier, rank: me.rank, points: s.league.points, outcome: "stayed" as const }, ...s.league.history].slice(0, 10),
          };
        }
        if (!s.learning.daily || s.learning.daily.date !== today) {
          const unlocked = unlockedPathIds(sqlModule.paths, s.learning.completed, s.profile.experience);
          const seed = Number(today.replaceAll("-", ""));
          const ch = sqlModule.pickDailyChallenge(s.learning.completed, unlocked, seed);
          patch.learning = { ...s.learning, daily: { date: today, challengeId: ch.id } };
        }
        const kept = recentWards(s.wardDays);
        if (kept.length !== s.wardDays.length) patch.wardDays = kept;
        if (Object.keys(patch).length) set(patch);
      },

      submitChallenge: (challengeId, correct, hintsUsed) => {
        const s = get();
        const ch = sqlModule.getChallenge(challengeId)!;
        const today = dateKey();
        const isDaily = s.learning.daily?.challengeId === challengeId && s.learning.daily.date === today;
        const alreadyCompleted = s.learning.completed.includes(challengeId);
        const reward = computeChallengeReward({
          difficulty: ch.difficulty,
          correct,
          hintsUsed,
          alreadyCompleted,
          isDaily,
          workshopLevel: s.buildings.workshop,
          streak: s.streak.current,
        });

        let streak = s.streak;
        if (correct && !alreadyCompleted && s.streak.lastActive !== today) {
          const gap = s.streak.lastActive ? daysBetween(s.streak.lastActive, today) : 99;
          const current = gap === 1 ? s.streak.current + 1 : 1;
          streak = { current, best: Math.max(s.streak.best, current), lastActive: today };
        }

        const prevLevel = levelFromXp(s.xp);
        const xp = s.xp + reward.xp;
        const newLevel = levelFromXp(xp);

        let next: GameData = {
          ...dataOf(s),
          xp,
          streak,
          resources: applyCost(s.resources, { wood: reward.wood, stone: reward.stone, gold: reward.gold }, 1),
          wardDays: isDaily && correct && !s.wardDays.includes(today) ? [...s.wardDays, today] : s.wardDays,
          learning: {
            ...s.learning,
            attempts: s.learning.attempts + 1,
            correct: s.learning.correct + (correct ? 1 : 0),
            completed: correct && !alreadyCompleted ? [...s.learning.completed, challengeId] : s.learning.completed,
            log: [{ challengeId, correct, at: Date.now(), xp: reward.xp }, ...s.learning.log].slice(0, MAX_LOG),
          },
          league: { ...s.league, points: s.league.points + reward.leaguePoints },
          xpByDay: { ...s.xpByDay, [today]: (s.xpByDay[today] ?? 0) + reward.xp },
          activity: correct
            ? [activity({ kind: "challenge", title: `Solved “${ch.title}”`, detail: `${ch.concept} · ${ch.difficulty}`, reward }), ...s.activity].slice(0, MAX_LOG)
            : s.activity,
        };
        if (newLevel > prevLevel) {
          next.notifications = [notification({ title: `Level ${newLevel} reached!`, body: "New upgrades may now be available in your world.", href: "/world" }), ...next.notifications];
          next.activity = [activity({ kind: "achievement", title: `Reached player level ${newLevel}` }), ...next.activity];
        }
        const { state, newBadges } = withBadges(next);
        next = state;
        set(next);
        return { reward, levelUp: newLevel > prevLevel ? newLevel : null, newBadges, isDaily };
      },

      applyServerRewards: (grants) => {
        if (!grants.length) return;
        const s = get();
        const today = dateKey();
        const total = grants.reduce((a, g) => ({ xp: a.xp + g.xp, wood: a.wood + (g.wood ?? 0), stone: a.stone + (g.stone ?? 0), gold: a.gold + (g.gold ?? 0), lp: a.lp + (g.league_points ?? 0) }), { xp: 0, wood: 0, stone: 0, gold: 0, lp: 0 });
        const prevLevel = levelFromXp(s.xp);
        const xp = s.xp + total.xp;
        const newLevel = levelFromXp(xp);
        const kind = (t: string): ActivityItem["kind"] => (t === "competition" ? "league" : t === "mission" || t === "team" ? "project" : "achievement");
        let next: GameData = {
          ...dataOf(s),
          xp,
          resources: applyCost(s.resources, { wood: total.wood, stone: total.stone, gold: total.gold }, 1),
          league: { ...s.league, points: s.league.points + total.lp },
          xpByDay: { ...s.xpByDay, [today]: (s.xpByDay[today] ?? 0) + total.xp },
          activity: [...grants.map((g) => activity({ kind: kind(g.source_type), title: g.title, reward: { xp: g.xp, wood: g.wood ?? 0, stone: g.stone ?? 0, gold: g.gold ?? 0 } })), ...s.activity].slice(0, MAX_LOG),
          notifications: [...grants.map((g) => notification({ title: g.title, body: `+${g.xp} XP added to your world.`, href: "/world" })), ...s.notifications],
        };
        if (newLevel > prevLevel) next.notifications = [notification({ title: `Level ${newLevel} reached!`, body: "New upgrades may now be available in your world.", href: "/world" }), ...next.notifications];
        next = withBadges(next).state;
        set(next);
      },

      upgradeBuilding: (id) => {
        const s = get();
        const st = buildingStatus(dataOf(s), id);
        if (!st.canUpgrade || !st.next) return { ok: false, newBadges: [] };
        const def = BUILDING_MAP[id];
        const before = defenceStrength(s.buildings);
        const buildings = { ...s.buildings, [id]: st.level + 1 };
        const after = defenceStrength(buildings);
        const { state, newBadges } = withBadges({
          ...dataOf(s),
          buildings,
          resources: applyCost(s.resources, st.next.cost, -1),
          activity: [
            activity({ kind: "upgrade", title: `${st.level === 0 ? "Built" : "Upgraded"} ${def.name}: ${st.next.perk}`, detail: after > before ? `Defence +${after - before}%` : def.role }),
            ...s.activity,
          ].slice(0, MAX_LOG),
        });
        set(state);
        return { ok: true, newBadges };
      },

      getForecast: (type) => {
        const s = get();
        const standings = getStandings({ name: s.profile.name, avatar: s.profile.avatar, points: s.league.points, streak: s.streak.current }, Date.now());
        const me = standings.find((r) => r.isYou)!;
        const counterLevels = CALAMITIES[type].counteredBy.reduce((a, b) => a + s.buildings[b], 0);
        return computeForecast({
          type,
          rank: me.rank,
          cohortSize: standings.length,
          wards: recentWards(s.wardDays).length,
          defence: defenceStrength(s.buildings),
          counterLevels,
        });
      },

      simulateCalamity: (type) => {
        const s = get();
        const f = get().getForecast(type);
        const damage = Math.min(f.damage, Math.max(0, s.world.condition - CONDITION_FLOOR));
        const event: CalamityEvent = { id: uid(), type, intensity: f.intensity, rawDamage: f.rawDamage, mitigation: f.mitigation, damage, at: Date.now(), repaired: damage === 0 };
        const meta = CALAMITIES[type];
        set({
          world: { condition: s.world.condition - damage, events: [event, ...s.world.events].slice(0, 20) },
          activity: [activity({ kind: "calamity", title: `${meta.name} hit your village`, detail: damage ? `${damage}% cosmetic damage, repairable` : "Your defences absorbed everything!" }), ...s.activity].slice(0, MAX_LOG),
          notifications: damage
            ? [notification({ title: `${meta.name} damage`, body: `Your house lost ${damage}% condition. Repair it with a recovery challenge.`, href: "/calamities" }), ...s.notifications]
            : s.notifications,
        });
        return event;
      },

      repairEvent: (eventId) => {
        const s = get();
        const ev = s.world.events.find((e) => e.id === eventId);
        if (!ev || ev.repaired) return;
        const today = dateKey();
        const { state } = withBadges({
          ...dataOf(s),
          xp: s.xp + REPAIR_XP,
          xpByDay: { ...s.xpByDay, [today]: (s.xpByDay[today] ?? 0) + REPAIR_XP },
          world: {
            condition: Math.min(100, s.world.condition + ev.damage),
            events: s.world.events.map((e) => (e.id === eventId ? { ...e, repaired: true } : e)),
          },
          activity: [activity({ kind: "repair", title: `Repaired ${CALAMITIES[ev.type].name.toLowerCase()} damage`, detail: `Condition +${ev.damage}%`, reward: { xp: REPAIR_XP } }), ...s.activity].slice(0, MAX_LOG),
        });
        set(state);
      },

      saveProjectDraft: (projectId, answers) =>
        set((s) => {
          const prev = s.projects[projectId];
          return {
            projects: {
              ...s.projects,
              [projectId]: { ...prev, attempts: prev?.attempts ?? 0, status: prev?.status === "completed" ? "completed" : "in-progress", answers },
            },
          };
        }),

      submitProject: (projectId, answers) => {
        const s = get();
        const project = getProject(projectId)!;
        const result = evaluateProject(project, answers);
        const prev = s.projects[projectId];
        const firstPass = result.passed && prev?.status !== "completed";
        const today = dateKey();
        let next: GameData = {
          ...dataOf(s),
          projects: {
            ...s.projects,
            [projectId]: {
              status: result.passed || prev?.status === "completed" ? "completed" : "in-progress",
              answers,
              score: Math.max(result.score, prev?.score ?? 0),
              criteria: result.criteria,
              taskResults: result.taskResults,
              submittedAt: Date.now(),
              attempts: (prev?.attempts ?? 0) + 1,
            },
          },
        };
        if (firstPass) {
          next = {
            ...next,
            xp: s.xp + project.rewards.xp,
            xpByDay: { ...s.xpByDay, [today]: (s.xpByDay[today] ?? 0) + project.rewards.xp },
            resources: applyCost(s.resources, project.rewards, 1),
            league: { ...s.league, points: s.league.points + 80 },
            activity: [activity({ kind: "project", title: `Completed project: ${project.title}`, detail: `Score ${result.score}/100`, reward: project.rewards }), ...s.activity].slice(0, MAX_LOG),
            notifications: [notification({ title: "Workspace unlocked!", body: "Your project work unlocked a home Workspace in your world.", href: "/world" }), ...s.notifications],
          };
        }
        const { state, newBadges } = withBadges(next);
        set(state);
        return { ...result, newBadges };
      },

      addNotifications: (items) => set((s) => ({ notifications: [...items.map((n) => notification(n)), ...s.notifications].slice(0, 60) })),
      markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
      markRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),

      toggleWaitlist: (skillId) =>
        set((s) => ({ waitlist: s.waitlist.includes(skillId) ? s.waitlist.filter((x) => x !== skillId) : [...s.waitlist, skillId] })),

      updateProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),

      resetDemo: () => set((s) => withSilentBadges(createPersonaState(s.auth.persona ?? "moderate"))),
    }),
    {
      name: "skillsprint-state",
      version: STATE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => dataOf(s),
      // Unknown or older saves fall back to a clean guest state rather than crashing the app.
      migrate: () => createGuestState(),
    },
  ),
);

export const tierName = (s: GameData) => TIER_MAP[s.league.tier].name;
