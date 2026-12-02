"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Loader2, PlayCircle, Sparkles, Target, Wand2 } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, difficultyTone, Panel } from "@/components/shared/ui";
import { EmptyState, PageHeader, ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import type { MissionCard } from "@/lib/eco";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

const STATE: Record<MissionCard["progress"]["state"], { label: string; tone: "neutral" | "amber" | "emerald" | "violet" }> = {
  new: { label: "Not started", tone: "neutral" },
  in_progress: { label: "In progress", tone: "amber" },
  attempted: { label: "Attempted", tone: "violet" },
  completed: { label: "Completed", tone: "emerald" },
};

function MissionTile({ m }: { m: MissionCard }) {
  const st = STATE[m.progress.state];
  return (
    <Link href={`/missions/${m.mission_id}`} className="group flex flex-col rounded-[24px] border border-line bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lift">
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip tone={difficultyTone(m.difficulty === "Advanced" ? "Hard" : m.difficulty === "Beginner" ? "Easy" : "Medium")}>{m.difficulty}</Chip>
        <Chip tone={st.tone}>{st.label}</Chip>
        {m.source !== "catalog" && <Chip tone="sky">{m.source === "ai" ? "AI-generated" : "Generated from templates"}</Chip>}
      </div>
      <h3 className="mt-3 font-display text-xl font-semibold leading-snug group-hover:text-violet-700">{m.title}</h3>
      <p className="mt-1 text-sm font-semibold text-muted">Role: {m.role}</p>
      <p className="mt-2 line-clamp-3 flex-1 text-sm text-ink/80">{m.scenario}</p>
      <div className="mt-3 flex flex-wrap gap-1">
        {m.required_concepts.slice(0, 4).map((c) => (
          <span key={c} className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-[11px] text-muted">
            {c}
          </span>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
        <span className="flex items-center gap-1 text-muted">
          <Clock className="h-4 w-4" /> ~{m.estimated_minutes} min · {m.task_count} tasks
        </span>
        <span className="font-semibold text-violet-700">
          {m.progress.best_score !== null ? `Best ${m.progress.best_score}/100` : `+${m.rewards.xp} XP`}
        </span>
      </div>
    </Link>
  );
}

function Generator({ initialFocus, onCreated, ai }: { initialFocus: string; onCreated: (id: string) => void; ai: boolean }) {
  const toast = useUi((u) => u.toast);
  const [focus, setFocus] = useState(initialFocus);
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [busy, setBusy] = useState(false);
  async function generate() {
    setBusy(true);
    try {
      const r = await api<{ mission_id: string; source: string; title: string }>("/api/missions/generate", { body: { focus: focus.trim() || null, difficulty } });
      toast({ tone: "success", title: "Mission ready", body: r.source === "ai" ? "Written by AI and checked: every answer key runs on the dataset." : "Built from verified mission templates (no AI model configured)." });
      onCreated(r.mission_id);
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't generate a mission", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel className="bg-gradient-to-br from-violet-50 to-white">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
        <div className="flex-1">
          <p className="flex items-center gap-2 font-display text-lg font-semibold">
            <Wand2 className="h-5 w-5 text-violet-600" /> Generate a mission
          </p>
          <p className="text-sm text-muted">
            {ai ? "Claude writes a new business scenario; every task's answer key is executed on the dataset before you see it." : "No AI model is configured, so missions are assembled from verified templates and labelled as such."}
          </p>
        </div>
        <label className="flex-1 text-sm font-semibold">
          Focus concept (optional)
          <input value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. JOIN, CASE, subqueries" className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 font-normal outline-none focus:border-violet-500" maxLength={40} />
        </label>
        <label className="text-sm font-semibold">
          Difficulty
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 font-normal lg:w-44">
            {["Beginner", "Intermediate", "Advanced"].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <Button onClick={generate} disabled={busy} icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}>
          Generate
        </Button>
      </div>
    </Panel>
  );
}

function MissionsInner({ ai }: { ai: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [missions, setMissions] = useState<MissionCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<MissionCard[]>("/api/missions")
      .then(setMissions)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load missions."));
  }, []);
  const catalog = missions?.filter((m) => m.source === "catalog") ?? [];
  const mine = missions?.filter((m) => m.source !== "catalog") ?? [];
  const done = catalog.filter((m) => m.progress.state === "completed").length;
  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Target className="h-7 w-7" />}
        title="Real-World Missions"
        body="Solve realistic business problems on a real dataset. Queries are checked objectively; your written findings get feedback on reasoning and recommendations."
        aside={missions && <Chip tone="dark" className="self-start sm:self-center"><CheckCircle2 className="h-3.5 w-3.5" /> {done}/{catalog.length} completed</Chip>}
      />
      <Generator initialFocus={params.get("focus") ?? ""} onCreated={(id) => router.push(`/missions/${id}`)} ai={ai} />
      {error && <Panel className="text-rose-700">{error}</Panel>}
      {!missions && !error && (
        <p className="flex items-center gap-2 text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading missions…
        </p>
      )}
      {missions && (
        <>
          <section>
            <h3 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold">
              <PlayCircle className="h-5 w-5 text-violet-600" /> Mission library
            </h3>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {catalog.map((m) => (
                <MissionTile key={m.mission_id} m={m} />
              ))}
            </div>
          </section>
          <section>
            <h3 className="mb-3 font-display text-xl font-semibold">Your generated missions</h3>
            {mine.length ? (
              <div className={cn("grid gap-4 md:grid-cols-2 xl:grid-cols-3")}>
                {mine.map((m) => (
                  <MissionTile key={m.mission_id} m={m} />
                ))}
              </div>
            ) : (
              <EmptyState title="No generated missions yet" body="Generate one above to practise a specific concept in a fresh business scenario." />
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function MissionsPage() {
  return (
    <ServerGate feature="Real-World Missions">
      {(h) => (
        <Suspense fallback={null}>
          <MissionsInner ai={h.llm.startsWith("claude")} />
        </Suspense>
      )}
    </ServerGate>
  );
}
