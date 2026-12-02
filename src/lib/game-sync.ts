"use client";

import { api, ApiError } from "@/lib/api";
import { useGameStore } from "@/store/game-store";
import type { GameData } from "@/types/state";

/**
 * Keeps the player's world in the database (not only in browser storage).
 *
 * - On sign-in, the server copy wins, so progress follows the player across devices.
 * - While playing, changes are saved shortly afterwards with the revision they were based on. If
 *   another tab or device saved newer progress first, the server refuses (409) and we load its copy
 *   instead of overwriting it.
 * - The last synced revision is remembered per account in this browser, so a page reload continues
 *   from where it was rather than mistaking its own fresh progress for a stale copy.
 * Demo players are skipped: their worlds are regenerated each time.
 */

const KEYS = ["version", "onboarded", "profile", "xp", "resources", "streak", "buildings", "world", "wardDays", "learning", "league", "projects", "badges", "activity", "notifications", "waitlist", "xpByDay"] as const;
const REV_KEY = "skillsprint-world-rev";

let revision = 0;
let ready = false; // no saves until we know which revision this browser's world is based on

function userId() {
  return useGameStore.getState().auth.userId ?? "";
}

function storedRevision(): number | null {
  try {
    const all = JSON.parse(localStorage.getItem(REV_KEY) ?? "{}") as Record<string, number>;
    return typeof all[userId()] === "number" ? all[userId()] : null;
  } catch {
    return null;
  }
}

function setRevision(r: number) {
  revision = r;
  try {
    const all = JSON.parse(localStorage.getItem(REV_KEY) ?? "{}") as Record<string, number>;
    all[userId()] = r;
    localStorage.setItem(REV_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable: the next save may report a conflict and reload the server copy */
  }
}

export function snapshot(): Omit<GameData, "auth"> {
  const s = useGameStore.getState();
  return Object.fromEntries(KEYS.map((k) => [k, s[k]])) as Omit<GameData, "auth">;
}

function eligible() {
  const a = useGameStore.getState().auth;
  return a.status === "authenticated" && a.mode === "server" && !a.isDemo;
}

interface ServerWorld {
  state: Omit<GameData, "auth"> | null;
  revision: number;
}

/** Sign-in: returns the saved world for this account (or null) and adopts its revision. */
export async function fetchServerWorld(): Promise<Omit<GameData, "auth"> | null> {
  const w = await api<ServerWorld>("/api/game/state").catch(() => null);
  if (!w) return null;
  setRevision(w.revision);
  ready = true;
  return w.state;
}

/**
 * Page load while already signed in: keep this browser's world unless another device saved a newer
 * one since we last synced (or we have no record of syncing), in which case the server copy wins.
 */
export async function resumeSync(): Promise<"kept" | "loaded" | "skipped"> {
  if (!eligible()) return "skipped";
  const w = await api<ServerWorld>("/api/game/state").catch(() => null);
  if (!w) return "skipped";
  const mine = storedRevision();
  if (w.state && (mine === null || w.revision > mine)) {
    useGameStore.setState({ ...w.state });
    setRevision(w.revision);
    ready = true;
    return "loaded";
  }
  setRevision(w.revision);
  ready = true;
  return "kept";
}

export async function saveWorld(): Promise<"saved" | "conflict" | "skipped" | "error"> {
  if (!eligible() || !ready) return "skipped";
  try {
    const w = await api<ServerWorld>("/api/game/state", { method: "PUT", body: { state: snapshot(), base_revision: revision } });
    setRevision(w.revision);
    return "saved";
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      const latest = await api<ServerWorld>("/api/game/state").catch(() => null);
      if (latest?.state) {
        useGameStore.setState({ ...latest.state });
        setRevision(latest.revision);
      }
      return "conflict";
    }
    return "error";
  }
}

export function resetSync() {
  revision = 0;
  ready = false;
}
