"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Briefcase, CheckCircle2, ChevronDown, Clock, Database, KeyRound, Lightbulb, Loader2, Play, RotateCcw, Send, Target, XCircle } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { SqlEditor } from "@/components/practice/SqlEditor";
import { ResultTable } from "@/components/eco/ResultTable";
import { ScoreBar, ServerGate } from "@/components/eco/ServerGate";
import { api, ApiError } from "@/lib/api";
import { announceRewards, type MissionFull, type MissionReport, type QueryResult } from "@/lib/eco";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

interface Detail {
  mission: MissionFull;
  progress: { answers: Record<string, { sql?: string; attempts?: number; correct?: boolean }>; findings: string; hints: Record<string, string[]> };
  status: { state: string; best_score: number | null };
}
interface Table {
  name: string;
  rows: number;
  columns: { name: string; type: string; pk: boolean; references?: string }[];
}
interface RunOut {
  result?: QueryResult;
  correct: boolean;
  message?: string;
  error?: string;
  attempts: number;
}

const SCORE_LABEL: Record<string, string> = {
  correctness: "Technical correctness",
  efficiency: "Query efficiency",
  approach: "Problem-solving approach",
  business_reasoning: "Business reasoning",
  interpretation: "Interpretation of results",
  recommendations: "Recommendations",
};

function DatasetBrowser() {
  const [tables, setTables] = useState<Table[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    api<{ tables: Table[] }>("/api/sql/dataset").then((d) => setTables(d.tables)).catch(() => setTables([]));
  }, []);
  return (
    <Panel>
      <p className="flex items-center gap-2 font-display text-lg font-semibold">
        <Database className="h-5 w-5 text-violet-600" /> Dataset: ShopKart 2025
      </p>
      <p className="text-sm text-muted">Synthetic but realistic. SQLite dialect, read-only. Dates are text in YYYY-MM-DD format.</p>
      <div className="mt-3 space-y-1.5">
        {tables?.map((t) => (
          <div key={t.name} className="rounded-xl border border-line">
            <button onClick={() => setOpen(open === t.name ? null : t.name)} className="flex w-full items-center justify-between px-3 py-2 text-left" aria-expanded={open === t.name}>
              <span className="font-mono text-sm font-bold">{t.name}</span>
              <span className="flex items-center gap-2 text-xs text-muted">
                {t.rows.toLocaleString()} rows <ChevronDown className={cn("h-4 w-4 transition", open === t.name && "rotate-180")} />
              </span>
            </button>
            {open === t.name && (
              <ul className="space-y-0.5 border-t border-line px-3 py-2">
                {t.columns.map((c) => (
                  <li key={c.name} className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                    {c.pk && <KeyRound className="h-3 w-3 text-gold-500" aria-label="Primary key" />}
                    <span className="font-semibold text-ink">{c.name}</span>
                    <span className="text-muted">{c.type.toLowerCase()}</span>
                    {c.references && <span className="rounded bg-violet-50 px-1 text-violet-700">→ {c.references}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}

function TaskCard({ n, task, missionId, initialSql, initialCorrect, hints: initialHints, onSqlChange, onRun }: { n: number; task: MissionFull["tasks"][number]; missionId: string; initialSql: string; initialCorrect?: boolean; hints: string[]; onSqlChange: (sql: string) => void; onRun: (correct: boolean) => void }) {
  const toast = useUi((u) => u.toast);
  const [sql, setSql] = useState(initialSql);
  const [out, setOut] = useState<RunOut | null>(null);
  const [running, setRunning] = useState(false);
  const [hints, setHints] = useState(initialHints);
  const [correct, setCorrect] = useState(initialCorrect);

  async function run() {
    if (!sql.trim() || running) return;
    setRunning(true);
    try {
      const r = await api<RunOut>(`/api/missions/${missionId}/tasks/${task.id}/run`, { body: { sql } });
      setOut(r);
      setCorrect(r.correct);
      onRun(r.correct);
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't run the query", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setRunning(false);
    }
  }
  async function hint() {
    const r = await api<{ hints: string[]; remaining: number }>(`/api/missions/${missionId}/tasks/${task.id}/hint`, { method: "POST" });
    setHints(r.hints);
  }
  return (
    <Panel className={cn("space-y-3", correct && "ring-2 ring-emerald-300")}>
      <div className="flex items-start gap-3">
        <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-xl font-display font-bold", correct ? "bg-emerald-500 text-white" : "bg-violet-100 text-violet-700")}>{correct ? <CheckCircle2 className="h-5 w-5" /> : n}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-relaxed">{task.prompt}</p>
          <p className="mt-1 text-xs text-muted">
            Expected columns: <span className="font-mono">{task.expected_columns.join(", ")}</span> · Concepts: {task.concepts.join(", ")}
          </p>
        </div>
      </div>
      <SqlEditor
        value={sql}
        onChange={(v) => {
          setSql(v);
          onSqlChange(v);
        }}
        onSubmit={run}
        minRows={6}
        label={`SQL for task ${n}`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={run} disabled={running || !sql.trim()} icon={running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}>
          Run & check
        </Button>
        <Button size="sm" variant="secondary" onClick={hint} disabled={hints.length >= task.hint_count} icon={<Lightbulb className="h-4 w-4" />}>
          {hints.length >= task.hint_count ? "No more hints" : `Hint (${task.hint_count - hints.length} left)`}
        </Button>
        <span className="text-xs text-muted">Ctrl + Enter runs the query</span>
      </div>
      {hints.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {hints.map((h) => (
            <li key={h} className="flex gap-2">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" /> {h}
            </li>
          ))}
        </ul>
      )}
      {out?.error && <p className="rounded-xl bg-rose-50 p-3 font-mono text-sm text-rose-700">{out.error}</p>}
      {out?.result && (
        <div className="space-y-2">
          <p className={cn("flex items-center gap-1.5 text-sm font-semibold", out.correct ? "text-emerald-700" : "text-rose-700")}>
            {out.correct ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} {out.message}
          </p>
          <ResultTable result={out.result} />
        </div>
      )}
    </Panel>
  );
}

function Report({ r, onRetry }: { r: MissionReport; onRetry: () => void }) {
  return (
    <div className="space-y-5">
      <Panel className={cn("text-center", r.passed ? "bg-gradient-to-br from-emerald-50 to-white" : "bg-gradient-to-br from-amber-50 to-white")}>
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Mission report</p>
        <p className="mt-2 font-display text-6xl font-bold">{r.overall}</p>
        <p className="text-muted">overall score out of 100</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <Chip tone={r.passed ? "emerald" : "amber"}>{r.passed ? "Mission completed" : "Not passed yet"}</Chip>
          <Chip tone={r.feedback_mode === "ai" ? "violet" : "neutral"}>{r.feedback_mode === "ai" ? "Written feedback by AI" : "Rubric feedback (no AI model configured)"}</Chip>
        </div>
        <p className="mx-auto mt-3 max-w-xl text-sm text-ink/80">{r.summary}</p>
        {r.reward ? (
          <p className="mt-3 text-sm font-semibold text-emerald-700">+{r.reward.xp} XP, {r.reward.wood} wood, {r.reward.stone} stone and {r.reward.gold} gold added to your world.</p>
        ) : (
          <p className="mt-3 text-xs text-muted">{r.reward_note}</p>
        )}
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="space-y-3">
          <p className="font-display text-lg font-semibold">Scores</p>
          {Object.entries(r.scores).map(([k, v]) => (
            <ScoreBar key={k} label={SCORE_LABEL[k] ?? k} value={v} hint={["correctness", "efficiency", "approach"].includes(k) ? `Objective · weight ${Math.round(r.weights[k] * 100)}%` : `${r.feedback_mode === "ai" ? "AI" : "Rubric"} feedback · weight ${Math.round(r.weights[k] * 100)}%`} />
          ))}
        </Panel>
        <Panel className="space-y-2">
          <p className="font-display text-lg font-semibold">Task results</p>
          {r.tasks.map((t, i) => (
            <div key={t.id} className="flex gap-2 text-sm">
              {t.correct ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />}
              <p>
                <span className="font-semibold">Task {i + 1}:</span> {t.message}
              </p>
            </div>
          ))}
        </Panel>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {[
          ["Strengths", r.strengths, "text-emerald-700"],
          ["Mistakes", r.mistakes, "text-rose-700"],
          ["Missing insights", r.missing_insights, "text-amber-700"],
          ["Suggested improvements", r.improvements, "text-violet-700"],
        ].map(([title, items, tone]) => (
          <Panel key={title as string}>
            <p className={cn("font-display text-lg font-semibold", tone as string)}>{title as string}</p>
            {(items as string[]).length ? (
              <ul className="mt-2 space-y-1.5 text-sm">
                {(items as string[]).map((x) => (
                  <li key={x} className="relative pl-4 before:absolute before:left-0 before:top-2 before:h-1.5 before:w-1.5 before:rounded-full before:bg-current">
                    {x}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">Nothing here. Well done.</p>
            )}
          </Panel>
        ))}
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="secondary" onClick={onRetry} icon={<RotateCcw className="h-4 w-4" />}>
          Improve and resubmit
        </Button>
        {r.recommended_next && (
          <ButtonLink href={`/missions/${r.recommended_next.mission_id}`} icon={<ArrowRight className="h-4 w-4" />}>
            Next mission: {r.recommended_next.title}
          </ButtonLink>
        )}
      </div>
    </div>
  );
}

function Workspace({ id }: { id: string }) {
  const toast = useUi((u) => u.toast);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [findings, setFindings] = useState("");
  const [report, setReport] = useState<MissionReport | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [solved, setSolved] = useState<Record<string, boolean>>({});
  const drafts = useRef<Record<string, string>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    api<Detail>(`/api/missions/${id}`)
      .then((d) => {
        setDetail(d);
        setFindings(d.progress.findings);
        setSolved(Object.fromEntries(Object.entries(d.progress.answers).map(([k, v]) => [k, !!v.correct])));
        drafts.current = Object.fromEntries(Object.entries(d.progress.answers).map(([k, v]) => [k, v.sql ?? ""]));
        if (d.status.state === "completed" || d.status.state === "attempted") {
          if (!Object.keys(d.progress.answers).length) api<MissionReport>(`/api/missions/${id}/report`).then(setReport).catch(() => undefined);
        }
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load this mission."));
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  // Autosave drafts (queries and findings) a moment after the learner stops typing.
  const scheduleSave = useCallback(
    (nextFindings?: string) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        try {
          await api(`/api/missions/${id}/progress`, { method: "PUT", body: { answers: drafts.current, findings: nextFindings ?? findings } });
          setSaved(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        } catch {
          setSaved(null);
        }
      }, 1200);
    },
    [id, findings],
  );
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function submit() {
    setSubmitting(true);
    try {
      await api(`/api/missions/${id}/progress`, { method: "PUT", body: { answers: drafts.current, findings } });
      const r = await api<MissionReport>(`/api/missions/${id}/submit`, { body: { findings } });
      setReport(r);
      if (r.reward) announceRewards();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast({ tone: "warning", title: "Couldn't submit", body: e instanceof ApiError ? e.message : undefined });
    } finally {
      setSubmitting(false);
    }
  }
  async function retry() {
    await api(`/api/missions/${id}/restart`, { method: "POST" });
    setReport(null);
    load();
  }

  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!detail)
    return (
      <p className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading mission…
      </p>
    );
  const m = detail.mission;
  const solvedCount = m.tasks.filter((t) => solved[t.id]).length;

  return (
    <div className="space-y-5">
      <Link href="/missions" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All missions
      </Link>
      {report ? (
        <Report r={report} onRetry={retry} />
      ) : (
        <>
          <section className="rounded-[28px] bg-night-900 p-6 text-white shadow-lift sm:p-8">
            <div className="flex flex-wrap gap-2">
              <Chip tone="dark">{m.difficulty}</Chip>
              <Chip tone="dark">
                <Clock className="h-3.5 w-3.5" /> ~{m.estimated_minutes} min
              </Chip>
              <Chip tone="dark">+{m.rewards.xp} XP on completion</Chip>
              {m.source !== "catalog" && <Chip tone="dark">{m.source === "ai" ? "AI-generated" : "Template-generated"}</Chip>}
            </div>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">{m.title}</h2>
            <p className="mt-2 flex items-center gap-2 text-white/70">
              <Briefcase className="h-4 w-4" /> You are the {m.role} at {m.company}
            </p>
            <p className="mt-4 max-w-3xl text-lg leading-relaxed text-white/85">{m.scenario}</p>
            <p className="mt-2 max-w-3xl text-sm text-white/60">{m.business_context}</p>
          </section>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-5">
              <Panel>
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <p className="flex items-center gap-2 font-display text-lg font-semibold">
                      <Target className="h-5 w-5 text-violet-600" /> Objectives
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {m.objectives.map((o) => (
                        <li key={o} className="flex gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" /> {o}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-display text-lg font-semibold">Deliverables</p>
                    <ul className="mt-2 space-y-1 text-sm">
                      {m.expected_deliverables.map((d) => (
                        <li key={d}>• {d}</li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs font-bold uppercase tracking-wider text-muted">Skills required</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {m.required_concepts.map((c) => (
                        <Chip key={c} tone="violet">
                          {c}
                        </Chip>
                      ))}
                    </div>
                  </div>
                </div>
              </Panel>

              {m.tasks.map((t, i) => (
                <TaskCard
                  key={t.id}
                  n={i + 1}
                  task={t}
                  missionId={m.mission_id}
                  initialSql={detail.progress.answers[t.id]?.sql ?? ""}
                  initialCorrect={detail.progress.answers[t.id]?.correct}
                  hints={detail.progress.hints[t.id] ?? []}
                  onSqlChange={(sql) => {
                    drafts.current = { ...drafts.current, [t.id]: sql };
                    scheduleSave();
                  }}
                  onRun={(ok) => setSolved((s) => ({ ...s, [t.id]: ok }))}
                />
              ))}

              <Panel className="space-y-3">
                <p className="font-display text-lg font-semibold">Your findings and recommendations</p>
                <p className="text-sm text-muted">Explain what the results mean for the business and what management should do. Quote numbers from your queries.</p>
                <textarea
                  value={findings}
                  onChange={(e) => {
                    setFindings(e.target.value);
                    scheduleSave(e.target.value);
                  }}
                  rows={7}
                  maxLength={6000}
                  className="w-full rounded-2xl border border-line bg-white p-4 leading-relaxed outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15"
                  placeholder="e.g. Revenue peaked in August and fell by … in Q4. The decline appears across … I recommend …"
                  aria-label="Findings and recommendations"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted">{saved ? `Progress saved at ${saved}` : "Progress saves automatically."}</p>
                  <Button onClick={submit} disabled={submitting} icon={submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}>
                    Submit for evaluation
                  </Button>
                </div>
              </Panel>
            </div>

            <aside className="space-y-5">
              <Panel>
                <p className="font-display text-lg font-semibold">Progress</p>
                <p className="mt-1 font-display text-4xl font-bold">
                  {solvedCount}
                  <span className="text-xl text-muted">/{m.tasks.length}</span>
                </p>
                <p className="text-sm text-muted">tasks correct</p>
                {detail.status.best_score !== null && <p className="mt-2 text-sm">Best previous score: {detail.status.best_score}/100</p>}
              </Panel>
              <Panel className="space-y-2">
                <p className="font-display text-lg font-semibold">How you&apos;re evaluated</p>
                {m.evaluation_criteria.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>{c.label}</span>
                    <span className="flex items-center gap-1.5">
                      <Chip tone={c.objective ? "emerald" : "violet"}>{c.objective ? "objective" : "feedback"}</Chip>
                      <span className="w-9 text-right font-semibold tabular-nums">{Math.round(c.weight * 100)}%</span>
                    </span>
                  </div>
                ))}
                <p className="pt-1 text-xs text-muted">Rewards depend only on objective correctness, never on AI feedback.</p>
              </Panel>
              <DatasetBrowser />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function MissionPageInner() {
  const { missionId } = useParams<{ missionId: string }>();
  return <ServerGate feature="This mission">{() => <Workspace id={missionId} />}</ServerGate>;
}

export default function MissionPage() {
  return (
    <Suspense fallback={null}>
      <MissionPageInner />
    </Suspense>
  );
}
