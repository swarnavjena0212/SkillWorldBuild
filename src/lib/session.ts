"use client";

import { api } from "@/lib/api";
import { getAuth } from "@/lib/auth";
import type { AuthUser } from "@/lib/auth/types";
import { useGameStore } from "@/store/game-store";
import { createPersonaState, PERSONAS } from "@/data/mock-user";
import { sqlModule } from "@/modules/skills/sql";
import { STATE_VERSION, type GameData, type PersonaId } from "@/types/state";
import type { AvatarConfig } from "@/types/avatar";
import type { ExperienceLevel } from "@/types/game";
import { fetchServerWorld, resetSync, saveWorld } from "@/lib/game-sync";

/* ---------------- per-user local saves (game progress stays in the browser in this prototype) ---------------- */

const SAVES_KEY = "skillsprint-saves";

function readSaves(): Record<string, GameData> {
  try {
    return JSON.parse(localStorage.getItem(SAVES_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function stashCurrentSave() {
  const s = useGameStore.getState();
  if (s.auth.status !== "authenticated" || s.auth.isDemo || !s.auth.userId) return;
  const { version, auth, onboarded, profile, xp, resources, streak, buildings, world, wardDays, learning, league, projects, badges, activity, notifications, waitlist, xpByDay } = s;
  const saves = readSaves();
  saves[s.auth.userId] = { version, auth, onboarded, profile, xp, resources, streak, buildings, world, wardDays, learning, league, projects, badges, activity, notifications, waitlist, xpByDay };
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(saves));
  } catch {
    /* storage full or blocked: progress for this user won't be restored next time */
  }
}

/* ---------------- server profile ---------------- */

interface ServerProfile {
  avatar: AvatarConfig | null;
  skills: string[];
  experience: ExperienceLevel | null;
  goal: string | null;
  daily_minutes: number | null;
  onboarding_step: "avatar" | "preferences" | "done";
  tracking_paused: boolean;
}

export function isServerMode() {
  return useGameStore.getState().auth.mode === "server";
}

/** Saves profile fields to the backend when it's available. Local mode keeps them in the browser only. */
export async function saveProfile(patch: Record<string, unknown>) {
  if (!isServerMode()) return;
  await api("/api/profile", { method: "PUT", body: patch }).catch(() => undefined);
}

/* ---------------- sign in / out ---------------- */

export async function beginSession(user: AuthUser, mode: "server" | "local") {
  const saved = readSaves()[user.id] ?? null;
  const store = useGameStore.getState();
  store.startSession({ id: user.id, name: user.displayName, email: user.email, mode }, saved);

  if (mode === "server") {
    // The database copy of the world wins over this browser's copy, so progress follows the player.
    resetSync();
    const world = await fetchServerWorld();
    if (world && world.version === STATE_VERSION) store.startSession({ id: user.id, name: user.displayName, email: user.email, mode }, { ...world, auth: useGameStore.getState().auth });
    const profile = await api<ServerProfile>("/api/profile").catch(() => null);
    if (profile) {
      if (profile.avatar && !useGameStore.getState().profile.avatarConfig) store.setAvatar(profile.avatar);
      if (profile.onboarding_step === "done" && !useGameStore.getState().onboarded && profile.experience) {
        store.completeOnboarding({ skills: profile.skills, experience: profile.experience, dailyMinutes: profile.daily_minutes ?? 10, goal: profile.goal ?? "improve" });
      }
    }
    // Backfill history recorded before this account had server-side events (no-op otherwise).
    if (saved) await api("/api/learning/sync", { body: historyEvents(useGameStore.getState()) }).catch(() => undefined);
  }
}

export function nextRouteAfterAuth(): string {
  const s = useGameStore.getState();
  if (!s.auth.isDemo && !s.profile.avatarConfig) return "/avatar";
  if (!s.onboarded) return "/onboarding";
  return "/dashboard";
}

export async function signOut() {
  stashCurrentSave();
  await saveWorld(); // make sure the latest progress is in the database before the session ends
  const auth = await getAuth();
  await auth.logout();
  useGameStore.getState().logout();
}

/* ---------------- learning events ---------------- */

type EventOut = { type: string; payload: Record<string, unknown>; occurred_at?: string };

function send(events: EventOut[]) {
  if (!isServerMode() || !events.length) return;
  void api("/api/learning/events", { body: events }).catch(() => undefined);
}

export function trackChallengeAttempt(challengeId: string, correct: boolean, failedChecks: string[], hintsUsed: number) {
  const c = sqlModule.getChallenge(challengeId);
  if (!c) return;
  send([{ type: "challenge_attempt", payload: { challengeId, title: c.title, skill: "sql", pathId: c.pathId, concept: c.concept, difficulty: c.difficulty, correct, failedChecks, hintsUsed } }]);
}

export function trackChallengeSkipped(challengeId: string) {
  const c = sqlModule.getChallenge(challengeId);
  if (c) send([{ type: "challenge_skipped", payload: { challengeId, title: c.title, skill: "sql", pathId: c.pathId, concept: c.concept } }]);
}

export function trackProjectSubmission(projectId: string, title: string, score: number, passed: boolean) {
  send([{ type: "project_submission", payload: { projectId, title, score, passed } }]);
}

function attemptEvent(cid: string, correct: boolean, at: number, failed: string[] = []): EventOut {
  const c = sqlModule.getChallenge(cid)!;
  return { type: "challenge_attempt", payload: { challengeId: cid, title: c.title, skill: "sql", pathId: c.pathId, concept: c.concept, difficulty: c.difficulty, correct, failedChecks: failed, hintsUsed: 0 }, occurred_at: new Date(at).toISOString() };
}

/** Summarises a locally stored world as events, for one-time backfill. */
function historyEvents(s: GameData): EventOut[] {
  const events: EventOut[] = [{ type: "history_summary", payload: { historicCompleted: s.learning.historicCompleted } }];
  s.learning.completed.forEach((cid, i) => events.push(attemptEvent(cid, true, Date.now() - (s.learning.completed.length - i) * 86_400_000)));
  for (const [pid, p] of Object.entries(s.projects)) {
    if (p.submittedAt) events.push({ type: "project_submission", payload: { projectId: pid, title: pid, score: p.score ?? 0, passed: p.status === "completed" }, occurred_at: new Date(p.submittedAt).toISOString() });
  }
  return events;
}

const DAY = 86_400_000;

/** Realistic learning histories for the demo players, including the mistakes each one tends to make. */
const PERSONA_MISTAKES: Record<PersonaId, { cid: string; failed: string[]; times: number; solvedAfter: boolean }[]> = {
  consistent: [
    { cid: "wf1", failed: ["Ranks highest spend first"], times: 1, solvedAfter: true },
    { cid: "s2", failed: ["Uses order_items"], times: 1, solvedAfter: true },
  ],
  moderate: [
    { cid: "a1", failed: ["Groups by city"], times: 2, solvedAfter: true },
    { cid: "j3", failed: ["Keeps unmatched rows", "Uses LEFT JOIN"], times: 3, solvedAfter: false },
    { cid: "a2", failed: ["Returns only five rows"], times: 1, solvedAfter: false },
  ],
  inconsistent: [
    { cid: "f3", failed: ["Aliases name → customer_name"], times: 2, solvedAfter: false },
    { cid: "w2", failed: ["Sorts largest first"], times: 2, solvedAfter: false },
    { cid: "w3", failed: ["Combines conditions with AND", "Keeps price under 20000"], times: 3, solvedAfter: false },
  ],
};

export function personaEvents(id: PersonaId, now = Date.now()): EventOut[] {
  const s = createPersonaState(id, now);
  const events: EventOut[] = [{ type: "history_summary", payload: { historicCompleted: s.learning.historicCompleted } }];
  // When they practised: every day, most days, or in rare bursts.
  const days = id === "consistent" ? [...Array(14).keys()].map((d) => d + 1) : id === "moderate" ? [1, 2, 3, 5, 6, 8, 9, 10, 12, 13] : [9, 10, 20];
  let slot = 0;
  const nextTime = () => now - days[slot++ % days.length] * DAY - (slot % 3) * 3_600_000;
  for (const cid of s.learning.completed) events.push(attemptEvent(cid, true, nextTime()));
  for (const m of PERSONA_MISTAKES[id]) {
    for (let i = 0; i < m.times; i++) events.push(attemptEvent(m.cid, false, nextTime(), m.failed));
    if (m.solvedAfter && !s.learning.completed.includes(m.cid)) events.push(attemptEvent(m.cid, true, nextTime()));
  }
  for (const [pid, p] of Object.entries(s.projects)) {
    events.push({ type: "project_submission", payload: { projectId: pid, title: "Retail Business Performance Analysis", score: p.score ?? 0, passed: p.status === "completed" }, occurred_at: new Date(now - 20 * DAY).toISOString() });
  }
  return events;
}

export async function playAsPersona(id: PersonaId) {
  const meta = PERSONAS.find((p) => p.id === id)!;
  const auth = await getAuth();
  stashCurrentSave();
  const s = createPersonaState(id);
  const user = await auth.demo({
    persona: id,
    displayName: meta.name,
    profile: { skills: ["sql"], experience: s.profile.experience, goal: "career", daily_minutes: s.profile.dailyMinutes },
    events: personaEvents(id),
  });
  useGameStore.getState().loadPersona(id, { userId: user.id, mode: auth.mode });
}
