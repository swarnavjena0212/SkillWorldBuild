"use client";

/** Thin client for the SkillSprint backend (same origin via Next.js rewrites; cookie-based session). */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function messageFrom(detail: unknown, status: number): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, "");
  if (status === 0) return "Can't reach the SkillSprint service.";
  if (status >= 500) return "Something went wrong on our side. Please try again.";
  return "Request failed.";
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
      credentials: "same-origin",
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      signal: opts.signal,
    });
  } catch {
    throw new ApiError(0, messageFrom(null, 0));
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, messageFrom(data?.detail, res.status));
  return data as T;
}

export interface Health {
  status: string;
  llm: string;
  embeddings: string;
  database: string;
  avatar_generation: string;
  voice?: string;
}

let healthPromise: Promise<Health | null> | null = null;

/** Is the backend reachable? Cached per page load. */
export function backendHealth(force = false): Promise<Health | null> {
  if (!healthPromise || force) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    healthPromise = api<Health>("/api/health", { signal: ctrl.signal })
      .then((h) => (h?.status === "ok" ? h : null))
      .catch(() => null)
      .finally(() => clearTimeout(t));
  }
  return healthPromise;
}
