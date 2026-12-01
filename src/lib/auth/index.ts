"use client";

import { backendHealth } from "@/lib/api";
import { localAuth } from "./local-auth";
import { serverAuth } from "./server-auth";
import type { AuthService } from "./types";

export type { AuthService, AuthUser } from "./types";

/** Picks the real backend when it's reachable, otherwise the clearly-labelled local dev fallback. */
export async function getAuth(): Promise<AuthService> {
  return (await backendHealth()) ? serverAuth : localAuth;
}

const SCORE_LABELS = ["Too weak", "Weak", "Fair", "Good", "Strong"] as const;

/** Password strength 0–4 for the signup meter. Server-side rules are enforced separately. */
export function passwordStrength(pw: string): { score: number; label: (typeof SCORE_LABELS)[number]; hints: string[] } {
  const hints: string[] = [];
  let score = 0;
  if (pw.length >= 8) score++;
  else hints.push("Use at least 8 characters");
  if (pw.length >= 12) score++;
  if (/[a-z]/i.test(pw) && /\d/.test(pw)) score++;
  else hints.push("Mix letters and numbers");
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 0.5;
  if (/[^A-Za-z0-9]/.test(pw)) score += 0.5;
  else if (pw.length >= 8) hints.push("Add a symbol for extra strength");
  if (/^(password|qwerty|12345678|letmein)/i.test(pw)) score = 0;
  const s = Math.min(4, Math.floor(score));
  return { score: s, label: SCORE_LABELS[s], hints };
}
