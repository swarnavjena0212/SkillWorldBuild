"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Info, Loader2 } from "lucide-react";
import { Panel } from "@/components/shared/ui";
import { backendHealth, type Health } from "@/lib/api";
import { useGameStore } from "@/store/game-store";

/**
 * Features whose data and scoring live on the server (missions, battles, teams, interviews,
 * SkillProof, roadmap) render through this gate, which explains clearly when the backend is
 * unavailable instead of showing a broken page.
 */
export function ServerGate({ feature, children }: { feature: string; children: (health: Health) => ReactNode }) {
  const mode = useGameStore((s) => s.auth.mode);
  const [health, setHealth] = useState<Health | null | undefined>(undefined);
  useEffect(() => {
    void backendHealth().then(setHealth);
  }, []);
  if (health === undefined)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading {feature}…
      </p>
    );
  if (!health || mode !== "server")
    return (
      <Panel className="mx-auto max-w-2xl text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-700">
          <Info className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold">{!health ? `${feature} needs the SkillSprint server` : "Sign in with the server to continue"}</h2>
        <p className="mt-2 text-muted">
          {!health
            ? "Scoring, progress and fairness checks run on the backend so results can't be changed in the browser. Start it with:"
            : "You signed in while the server was offline. Log out and back in, or pick a demo player, now that it's running."}
        </p>
        {!health && <pre className="mx-auto mt-4 w-fit rounded-xl bg-night-950 px-4 py-3 text-left font-mono text-sm text-white/90">npm run api</pre>}
        <Link href={health ? "/demo" : "/dashboard"} className="mt-5 inline-block text-sm font-bold text-violet-700 hover:underline">
          {health ? "Open the demo portal" : "Back to dashboard"}
        </Link>
      </Panel>
    );
  return <>{children(health)}</>;
}

export function PageHeader({ icon, title, body, aside }: { icon: ReactNode; title: string; body: string; aside?: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-[28px] bg-night-900 p-6 text-white shadow-lift sm:flex-row sm:items-center sm:p-7">
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-500/25 text-violet-200">{icon}</span>
      <div className="flex-1">
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
        <p className="mt-1 max-w-2xl text-white/70">{body}</p>
      </div>
      {aside}
    </section>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-[24px] border border-dashed border-line bg-white/60 p-8 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{body}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ScoreBar({ label, value, hint }: { label: string; value: number | null; hint?: string }) {
  const v = value ?? 0;
  const color = v >= 75 ? "bg-emerald-500" : v >= 50 ? "bg-amber-400" : "bg-rose-400";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="font-display font-semibold tabular-nums">{value === null ? "–" : `${v}`}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-surface-2">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${v}%` }} />
      </div>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
