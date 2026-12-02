"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, Loader2, Lock, Trophy, Users, Zap } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { EmptyState, PageHeader, ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import type { Battle } from "@/lib/eco";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { TIER_MAP } from "@/data/mock-leagues";

interface Listing {
  server_time: string;
  rules: string[];
  active: Battle[];
  upcoming: Battle[];
  completed: Battle[];
}

function when(b: Battle) {
  const s = new Date(b.starts_at);
  const e = new Date(b.ends_at);
  const day = s.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
  return `${day}, ${s.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – ${e.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}

function BattleCard({ b, onRegister }: { b: Battle; onRegister: (b: Battle) => void }) {
  const tone = b.status === "active" ? "emerald" : b.status === "upcoming" ? "sky" : b.status === "announced" ? "amber" : "neutral";
  return (
    <div className="flex flex-col rounded-[24px] border border-line bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip tone={tone}>{b.status === "active" ? "Live now" : b.status === "announced" ? "Announced" : b.status === "upcoming" ? "Upcoming" : "Completed"}</Chip>
        <Chip>{b.category === "sql" ? "SQL" : b.category === "data-analytics" ? "Data Analytics" : b.category === "python" ? "Python" : "AI Engineering"}</Chip>
        <Chip>{b.difficulty}</Chip>
      </div>
      <h3 className="mt-3 font-display text-xl font-semibold">{b.title}</h3>
      <p className="mt-1 text-sm text-muted">{b.description}</p>
      <div className="mt-3 space-y-1 text-sm">
        <p className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-violet-600" /> {when(b)}
        </p>
        <p className="flex items-center gap-2">
          <Users className="h-4 w-4 text-violet-600" /> {b.participants} registered
        </p>
        <p className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-violet-600" /> Entry: {b.entry}
        </p>
        <p className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-gold-500" /> Winner +{b.rewards.winner?.xp ?? 0} XP · top 10% +{b.rewards.top10pct?.xp ?? 0} XP · finishers +{b.rewards.finisher?.xp ?? 0} XP
        </p>
      </div>
      <div className="mt-4 flex gap-2">
        {b.status === "announced" ? (
          <Button size="sm" variant="secondary" disabled>
            Opens with the module
          </Button>
        ) : b.registered ? (
          <>
            <Chip tone="emerald" className="self-center">
              <CheckCircle2 className="h-3.5 w-3.5" /> Registered
            </Chip>
            <Link href={`/battles/${b.id}`} className="ml-auto rounded-xl bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-violet-500">
              {b.status === "active" ? "Enter battle" : b.status === "completed" ? "Results" : "View"}
            </Link>
          </>
        ) : b.status === "completed" ? (
          <Link href={`/battles/${b.id}`} className="rounded-xl border border-line px-3.5 py-2 text-sm font-semibold hover:bg-surface">
            View results
          </Link>
        ) : (
          <Button size="sm" onClick={() => onRegister(b)}>
            Register
          </Button>
        )}
      </div>
    </div>
  );
}

function BattlesInner() {
  const toast = useUi((u) => u.toast);
  const league = useGameStore((s) => s.league.tier);
  const [data, setData] = useState<Listing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () =>
    api<Listing>("/api/battles")
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load battles."));
  useEffect(() => {
    void load();
  }, []);
  async function register(b: Battle) {
    try {
      const r = await api<{ message: string }>(`/api/battles/${b.id}/register`, { body: { league: TIER_MAP[league]?.name ?? null } });
      toast({ tone: "success", title: "Registered", body: r.message });
      void load();
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't register", body: e instanceof ApiError ? e.message : undefined });
    }
  }
  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!data)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading battles…
      </p>
    );
  const section = (title: string, items: Battle[], empty: string) => (
    <section>
      <h3 className="mb-3 font-display text-xl font-semibold">{title}</h3>
      {items.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((b) => (
            <BattleCard key={b.id} b={b} onRegister={register} />
          ))}
        </div>
      ) : (
        <EmptyState title={empty} body="Check back soon: the calendar refreshes daily." />
      )}
    </section>
  );
  return (
    <div className="space-y-6">
      <PageHeader icon={<Zap className="h-7 w-7" />} title="Live Skill Battles" body="Scheduled tournaments with equivalent problem sets for everyone. Scoring and timing happen on the server, and accuracy beats speed." />
      {section("Live now", data.active, "No battle is running right now")}
      {section("Upcoming", data.upcoming, "Nothing scheduled yet")}
      {section("Completed", data.completed, "No completed battles yet")}
      <Panel>
        <p className="font-display text-lg font-semibold">Fair-play rules</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {data.rules.map((r) => (
            <li key={r} className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {r}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

export default function BattlesPage() {
  return <ServerGate feature="Live Battles">{() => <BattlesInner />}</ServerGate>;
}
