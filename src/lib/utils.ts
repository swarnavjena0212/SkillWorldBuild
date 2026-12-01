import { clsx, type ClassValue } from "clsx";

export function cn(...classes: ClassValue[]) {
  return clsx(classes);
}

export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** Local-calendar date key (YYYY-MM-DD). Streaks and dailies use the player's own day, not UTC. */
export function dateKey(d: Date = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysBetween(a: string, b: string) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const ms = Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad);
  return Math.round(ms / 86_400_000);
}

/** Monday 00:00 local time of the week containing `d`. */
export function weekStart(d: Date = new Date()) {
  const s = new Date(d);
  const day = (s.getDay() + 6) % 7; // Monday = 0
  s.setHours(0, 0, 0, 0);
  s.setDate(s.getDate() - day);
  return s;
}

export function timeAgo(ts: number, now: number = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d}d ago`;
}

/** Deterministic PRNG so decorative layouts render identically on server and client. */
export function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Wards are earned per daily challenge and last 7 days on a rolling basis. */
export function recentWards(days: string[], now: number = Date.now()) {
  const today = dateKey(new Date(now));
  return days.filter((d) => {
    const age = daysBetween(d, today);
    return age >= 0 && age < 7;
  });
}

/** The last 7 calendar days, oldest first, ending today. */
export function last7Days(now: number = Date.now()) {
  return Array.from({ length: 7 }, (_, i) => dateKey(new Date(now - (6 - i) * 86_400_000)));
}
