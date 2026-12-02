"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Brain, CheckCircle2, Clock, EyeOff, Flame, Loader2, Mic, Pencil, Sparkles, Target, TrendingDown, TrendingUp, X } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Chip, Panel } from "@/components/shared/ui";
import { TierLadder } from "@/components/eco/ProofView";
import { api, ApiError } from "@/lib/api";
import { TIER_LABEL, type Recommendation, type SkillLevel } from "@/lib/eco";
import { useUi } from "@/store/ui-store";
import { cn } from "@/lib/utils";

interface Concept {
  concept: string;
  path_title: string;
  attempts: number;
  correct: number;
  fails: number;
  accuracy: number;
  common_mistakes: string[];
}
interface Twin {
  skills: SkillLevel[];
  strengths: Concept[];
  gaps: Concept[];
  self_reported_known: string[];
  consistency: { active_days_last7: number; label: string; focus_minutes_last7: number };
  challenge_performance: { challenges_completed: number; accuracy_pct: number; attempts: number; trend: { last7_accuracy_pct: number; prev7_accuracy_pct: number; last7_attempts: number; prev7_attempts: number } };
  project_experience: { missions_passed: number; missions_attempted: number; battles: number };
  interview_readiness: { label: string; score: number | null; detail: string };
  goal: { label: string; experience: string } | null;
  insights: { id: string; text: string }[];
  recommendations: Recommendation[];
  tracking_paused: boolean;
}

const KIND: Record<string, string> = { revise: "Revise", challenge: "Challenge", next_topic: "Next topic", project: "Project", skillproof: "SkillProof", complementary_skill: "New skill", habit: "Habit", mission: "Mission", interview: "Interview", roadmap: "Roadmap" };

/** The Learning Twin: the same learner context the mentor uses, as a profile the learner can correct. */
export function TwinTab() {
  const toast = useUi((u) => u.toast);
  const [t, setT] = useState<Twin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const load = useCallback(() => {
    api<Twin>("/api/twin")
      .then(setT)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load your Learning Twin."));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function correct(body: { known_concepts?: string[]; dismissed_insights?: string[] }, msg: string) {
    try {
      await api("/api/twin/corrections", { method: "PUT", body });
      toast({ tone: "success", title: msg });
      load();
    } catch {
      toast({ tone: "warning", title: "Couldn't save that correction" });
    }
  }
  if (error) return <Panel className="text-rose-700">{error}</Panel>;
  if (!t)
    return (
      <Panel className="flex items-center gap-2 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Your Learning Twin is analysing your activity…
      </Panel>
    );
  const tr = t.challenge_performance.trend;
  const delta = tr.last7_attempts && tr.prev7_attempts ? tr.last7_accuracy_pct - tr.prev7_accuracy_pct : null;
  return (
    <div className="space-y-5">
      <Panel className="bg-gradient-to-br from-violet-50 to-white">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-600 text-white">
            <Brain className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wider text-violet-700">Your Learning Twin</p>
            <p className="text-sm text-muted">Built only from your activity inside SkillSprint, and shared with your mentor. Correct anything that&apos;s wrong.</p>
            <ul className="mt-3 space-y-2">
              {t.insights.filter((i) => !dismissed.includes(i.id)).map((i) => (
                <li key={i.id} className="group flex items-start gap-2">
                  <Sparkles className="mt-1 h-4 w-4 shrink-0 text-violet-500" />
                  <span className="flex-1 leading-relaxed">{i.text}</span>
                  <button
                    onClick={() => {
                      setDismissed((d) => [...d, i.id]);
                      void correct({ dismissed_insights: [...t.insights.map((x) => x.id).filter((x) => dismissed.includes(x)), i.id] }, "Insight hidden");
                    }}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted opacity-60 hover:bg-white hover:opacity-100"
                    aria-label="Hide this insight"
                    title="Not useful or not right? Hide it."
                  >
                    <EyeOff className="h-4 w-4" />
                  </button>
                </li>
              ))}
              {!t.insights.length && <li className="text-muted">Complete a few challenges and your Twin will start spotting patterns.</li>}
            </ul>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { icon: Target, label: "Career goal", value: t.goal?.label ?? "Not set", sub: t.goal ? t.goal.experience : "Set it in Career Roadmap" },
          { icon: Flame, label: "Consistency", value: t.consistency.label, sub: `${t.consistency.active_days_last7}/7 active days` },
          { icon: Clock, label: "Focused time (7d)", value: `${t.consistency.focus_minutes_last7} min`, sub: "Missions and interviews" },
          { icon: Mic, label: "Interview readiness", value: t.interview_readiness.label, sub: t.interview_readiness.score !== null ? `${t.interview_readiness.score}/100 average` : t.interview_readiness.detail },
        ].map((s) => (
          <Panel key={s.label} className="p-4 sm:p-4">
            <s.icon className="h-5 w-5 text-violet-600" />
            <p className="mt-2 text-xs font-semibold text-muted">{s.label}</p>
            <p className="font-display text-lg font-semibold leading-tight">{s.value}</p>
            <p className="text-xs text-muted">{s.sub}</p>
          </Panel>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <p className="font-display text-lg font-semibold">Current skills</p>
          <div className="mt-3 space-y-3">
            {t.skills.filter((s) => s.available).map((s) => (
              <div key={s.id}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold">{s.name}</span>
                  <span className="text-muted">
                    {TIER_LABEL[s.tier]} · {s.level}/100
                  </span>
                </div>
                <div className="mt-1">
                  <TierLadder tier={s.tier} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-xl bg-surface p-2">
              <p className="font-display text-xl font-semibold">{t.challenge_performance.challenges_completed}</p>
              <p className="text-xs text-muted">challenges</p>
            </div>
            <div className="rounded-xl bg-surface p-2">
              <p className="font-display text-xl font-semibold">{t.project_experience.missions_passed}</p>
              <p className="text-xs text-muted">missions passed</p>
            </div>
            <div className="rounded-xl bg-surface p-2">
              <p className="flex items-center justify-center gap-1 font-display text-xl font-semibold">
                {tr.last7_accuracy_pct}%{delta !== null && (delta >= 0 ? <TrendingUp className="h-4 w-4 text-emerald-600" /> : <TrendingDown className="h-4 w-4 text-rose-500" />)}
              </p>
              <p className="text-xs text-muted">accuracy (7d)</p>
            </div>
          </div>
        </Panel>
        <Panel>
          <p className="font-display text-lg font-semibold text-emerald-700">Demonstrated strengths</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {t.strengths.length ? t.strengths.map((s) => <Chip key={s.concept} tone="emerald">{s.concept} · {Math.round(s.accuracy * 100)}%</Chip>) : <p className="text-sm text-muted">None yet: strengths need consistent correct answers.</p>}
          </div>
          <p className="mt-4 font-display text-lg font-semibold text-amber-700">Areas needing improvement</p>
          <ul className="mt-2 space-y-2">
            {t.gaps.length ? (
              t.gaps.map((g) => (
                <li key={g.concept} className="flex items-start gap-2 rounded-xl bg-amber-50 p-2.5 text-sm">
                  <span className="flex-1">
                    <b>{g.concept}</b> ({g.path_title}): {g.correct}/{g.attempts} correct
                    {g.common_mistakes[0] && <span className="block text-xs text-amber-800">Most common slip: {g.common_mistakes[0]}</span>}
                  </span>
                  <button onClick={() => correct({ known_concepts: [...t.self_reported_known, g.concept] }, `Marked ${g.concept} as known`)} className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100" title="Tell your Twin you already understand this">
                    <Pencil className="h-3 w-3" /> I know this
                  </button>
                </li>
              ))
            ) : (
              <li className="text-sm text-muted">No repeated mistakes right now.</li>
            )}
          </ul>
          {t.self_reported_known.length > 0 && (
            <div className="mt-3 text-xs text-muted">
              You said you know:{" "}
              {t.self_reported_known.map((k) => (
                <button key={k} onClick={() => correct({ known_concepts: t.self_reported_known.filter((x) => x !== k) }, `Removed ${k}`)} className="mr-1 inline-flex items-center gap-0.5 rounded-full bg-surface px-2 py-0.5 hover:bg-surface-2">
                  {k} <X className="h-3 w-3" />
                </button>
              ))}
              <span className="block">Self-reported knowledge removes a gap but never counts as a verified strength.</span>
            </div>
          )}
        </Panel>
      </div>

      <section>
        <p className="mb-3 font-display text-lg font-semibold">Recommended next steps</p>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {t.recommendations.map((r) => (
            <div key={r.id} className={cn("flex flex-col rounded-2xl border border-line bg-white p-4", !r.available && "opacity-70")}>
              <Chip tone={r.kind === "revise" ? "amber" : r.kind === "mission" || r.kind === "project" ? "emerald" : "violet"}>{KIND[r.kind] ?? r.kind}</Chip>
              <p className="mt-2 font-display font-semibold leading-snug">{r.title}</p>
              <p className="mt-1 flex-1 text-sm text-muted">
                <b className="text-ink">Why: </b>
                {r.reason}
              </p>
              <ButtonLink href={r.action_href} size="sm" variant={r.available ? "primary" : "secondary"} className="mt-3 self-start" icon={<ArrowRight className="h-4 w-4" />}>
                {r.action_label}
              </ButtonLink>
            </div>
          ))}
        </div>
      </section>
      {t.tracking_paused && (
        <p className="flex items-center gap-2 text-sm text-amber-700">
          <CheckCircle2 className="h-4 w-4" /> Tracking is paused: your Twin isn&apos;t learning from new activity.
        </p>
      )}
    </div>
  );
}
