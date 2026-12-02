"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Circle, Clock, History, Loader2, Lock, Map, Sparkles, Wrench } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, Panel, ProgressBar } from "@/components/shared/ui";
import { PageHeader, ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import type { Roadmap, RoadmapStage } from "@/lib/eco";
import { useUi } from "@/store/ui-store";
import { cn, timeAgo } from "@/lib/utils";

interface Goal {
  id: string;
  label: string;
  stages: string[];
}

const STATUS: Record<RoadmapStage["status"], { label: string; tone: "emerald" | "violet" | "neutral" | "sky" | "amber"; dot: string }> = {
  completed: { label: "Completed", tone: "emerald", dot: "bg-emerald-500 text-white" },
  current: { label: "Current stage", tone: "violet", dot: "bg-violet-600 text-white ring-4 ring-violet-200" },
  upcoming: { label: "Up next", tone: "sky", dot: "bg-white text-sky-700 ring-2 ring-sky-300" },
  locked: { label: "Locked", tone: "neutral", dot: "bg-surface-2 text-muted" },
  coming_soon: { label: "Coming soon", tone: "amber", dot: "bg-amber-100 text-amber-700" },
};

function GoalPicker({ goals, current, onDone }: { goals: Goal[]; current?: { id: string; experience: string } | null; onDone: (r: Roadmap) => void }) {
  const toast = useUi((u) => u.toast);
  const [goal, setGoal] = useState(current?.id ?? "data-analyst");
  const [exp, setExp] = useState(current?.experience ?? "Beginner");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      onDone(await api<Roadmap>("/api/roadmap", { method: "PUT", body: { goal_id: goal, experience: exp } }));
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't create the roadmap", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel className="space-y-5">
      <div>
        <h3 className="text-2xl font-semibold">What are you working towards?</h3>
        <p className="text-muted">Your roadmap connects Practice Arena, missions and interviews into stages, and adapts as you improve.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {goals.map((g) => (
          <button key={g.id} onClick={() => setGoal(g.id)} aria-pressed={goal === g.id} className={cn("rounded-2xl border bg-white p-4 text-left transition", goal === g.id ? "border-violet-500 ring-2 ring-violet-200" : "border-line hover:border-violet-300")}>
            <p className="font-semibold">{g.label}</p>
            <p className="mt-1 text-xs text-muted">{g.stages.join(" → ")}</p>
          </button>
        ))}
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">Current experience</p>
        <div className="flex flex-wrap gap-2">
          {["Beginner", "Intermediate", "Advanced"].map((e) => (
            <button key={e} onClick={() => setExp(e)} aria-pressed={exp === e} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold ring-1", exp === e ? "bg-violet-600 text-white ring-violet-600" : "bg-white ring-line")}>
              {e}
            </button>
          ))}
        </div>
      </div>
      <Button onClick={save} disabled={busy} icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}>
        Build my roadmap
      </Button>
    </Panel>
  );
}

function Stage({ s, last }: { s: RoadmapStage; last: boolean }) {
  const st = STATUS[s.status];
  const [open, setOpen] = useState(s.status === "current");
  return (
    <li className="relative flex gap-4">
      <div className="flex flex-col items-center">
        <span className={cn("z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full font-display font-bold", st.dot)}>
          {s.status === "completed" ? <CheckCircle2 className="h-5 w-5" /> : s.status === "locked" ? <Lock className="h-4 w-4" /> : s.index}
        </span>
        {!last && <span className={cn("w-0.5 flex-1", s.status === "completed" ? "bg-emerald-300" : "bg-line")} />}
      </div>
      <div className={cn("mb-5 min-w-0 flex-1 rounded-[22px] border bg-white p-4 shadow-soft", s.status === "current" ? "border-violet-300" : "border-line", (s.status === "locked" || s.status === "coming_soon") && "opacity-75")}>
        <button onClick={() => setOpen((o) => !o)} className="flex w-full flex-wrap items-center gap-2 text-left" aria-expanded={open}>
          <span className="flex-1 font-display text-lg font-semibold">{s.title}</span>
          <Chip tone={st.tone}>{st.label}</Chip>
          {s.status !== "coming_soon" && (
            <span className="flex items-center gap-1 text-xs text-muted">
              <Clock className="h-3.5 w-3.5" /> ~{s.hours_remaining} h left
            </span>
          )}
        </button>
        <p className="mt-1 text-sm text-muted">{s.skills.join(" · ")}</p>
        {s.status !== "coming_soon" && <ProgressBar value={s.progress} className="mt-3" color={s.status === "completed" ? "bg-emerald-500" : "bg-violet-600"} />}
        {open && (
          <ul className="mt-3 space-y-2">
            {s.items.map((it) => (
              <li key={it.label} className={cn("flex items-center gap-3 rounded-xl p-2.5", it.kind === "remedial" ? "bg-amber-50" : "bg-surface")}>
                {it.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : it.kind === "remedial" ? <Wrench className="h-5 w-5 shrink-0 text-amber-600" /> : <Circle className="h-5 w-5 shrink-0 text-muted" />}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {it.label}
                    {it.kind === "remedial" && <span className="ml-2 text-xs font-bold text-amber-700">Added for you</span>}
                  </span>
                  <span className="block text-xs text-muted">{it.evidence || `~${it.hours} h`}</span>
                </span>
                {it.href && it.available && !it.done && s.status !== "locked" && (
                  <Link href={it.href} className="rounded-lg px-2 py-1 text-sm font-bold text-violet-700 hover:bg-violet-50">
                    Open
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function RoadmapInner() {
  const [rm, setRm] = useState<Roadmap | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    Promise.all([api<Roadmap>("/api/roadmap"), api<Goal[]>("/api/roadmap/goals")])
      .then(([r, g]) => {
        setRm(r);
        setGoals(g);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load your roadmap."));
  }, []);
  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!rm)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your roadmap…
      </p>
    );
  const header = <PageHeader icon={<Map className="h-7 w-7" />} title="Career Roadmap" body="A personalised path from where you are to your goal. It reorders and adds practice based on how you actually perform." />;
  if (!rm.goal || editing)
    return (
      <div className="space-y-5">
        {header}
        <GoalPicker
          goals={goals}
          current={rm.goal}
          onDone={(r) => {
            setRm(r);
            setEditing(false);
          }}
        />
      </div>
    );
  const s = rm.summary!;
  return (
    <div className="space-y-5">
      {header}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-violet-700">Your goal</p>
              <h3 className="text-2xl font-semibold">{rm.goal.label}</h3>
              <p className="text-sm text-muted">
                {rm.goal.experience} · {s.stages_completed} of {s.stages_total} stages complete · ~{s.hours_remaining} h of live material left
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              Change goal
            </Button>
          </div>
          <ol>
            {rm.stages!.map((st, i) => (
              <Stage key={st.index} s={st} last={i === rm.stages!.length - 1} />
            ))}
          </ol>
        </div>
        <aside className="space-y-5">
          {rm.next_action && (
            <Panel className="border-2 border-violet-200 bg-gradient-to-br from-violet-50 to-white">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-700">Recommended next</p>
              <p className="mt-1 font-display text-xl font-semibold">{rm.next_action.label}</p>
              <p className="mt-1 text-sm text-muted">{rm.next_action.reason}</p>
              {rm.next_action.href && (
                <ButtonLink href={rm.next_action.href} size="sm" className="mt-3" icon={<ArrowRight className="h-4 w-4" />}>
                  Start now
                </ButtonLink>
              )}
            </Panel>
          )}
          <Panel>
            <p className="flex items-center gap-2 font-display text-lg font-semibold">
              <History className="h-5 w-5 text-violet-600" /> How your plan adapted
            </p>
            {rm.adjustments?.length ? (
              <ul className="mt-2 space-y-3">
                {rm.adjustments.map((a) => (
                  <li key={a.id} className="text-sm">
                    <p className="font-semibold">{a.change}</p>
                    <p className="text-muted">{a.reason}</p>
                    <p className="text-xs text-muted">{timeAgo(new Date(a.at).getTime())}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">No changes yet. When you struggle with a topic or show you already know one, the plan adjusts and explains why here.</p>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}

export default function RoadmapPage() {
  return <ServerGate feature="Your roadmap">{() => <RoadmapInner />}</ServerGate>;
}
