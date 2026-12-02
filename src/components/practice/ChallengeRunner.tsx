"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, Lightbulb, Loader2, Lock, RotateCcw, SkipForward, Sparkles, Timer, XCircle } from "lucide-react";
import { Button, ButtonLink } from "@/components/shared/Button";
import { Chip, difficultyTone } from "@/components/shared/ui";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { Modal } from "@/components/shared/Modal";
import { SqlEditor } from "./SqlEditor";
import { SchemaCard } from "./SchemaCard";
import { useGameStore, type ChallengeOutcome } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { sqlModule } from "@/modules/skills/sql";
import type { EvaluationResult } from "@/modules/skills/types";
import { computeChallengeReward } from "@/lib/rewards";
import { unlockedPathIds } from "@/lib/progression";
import { BADGE_MAP } from "@/data/badges";
import { cn, dateKey } from "@/lib/utils";
import { trackChallengeAttempt, trackChallengeSkipped } from "@/lib/session";
import { api } from "@/lib/api";

type Phase = "editing" | "evaluating" | "result" | "skipped";

export function ChallengeRunner({ id }: { id: string }) {
  const router = useRouter();
  const challenge = sqlModule.getChallenge(id)!;
  const path = sqlModule.paths.find((p) => p.id === challenge.pathId)!;
  const s = useGameStore();
  const { toast, celebrate } = useUi();

  const [code, setCode] = useState(challenge.starter);
  const [hints, setHints] = useState(0);
  const [phase, setPhase] = useState<Phase>("editing");
  const [result, setResult] = useState<EvaluationResult | null>(null);
  const [outcome, setOutcome] = useState<ChallengeOutcome | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [verified, setVerified] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [timed, setTimed] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const unlocked = unlockedPathIds(sqlModule.paths, s.learning.completed, s.profile.experience);
  const isUnlocked = unlocked.includes(challenge.pathId);
  const alreadyCompleted = s.learning.completed.includes(id);
  const isDaily = s.learning.daily?.challengeId === id && s.learning.daily.date === dateKey();
  const preview = computeChallengeReward({ difficulty: challenge.difficulty, correct: true, hintsUsed: hints, alreadyCompleted, isDaily, workshopLevel: s.buildings.workshop, streak: s.streak.current });

  useEffect(() => {
    if (!timed || phase !== "editing") return;
    const t = setInterval(() => setSeconds((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [timed, phase]);

  const next = (() => {
    const all = sqlModule.listChallenges().filter((c) => unlocked.includes(c.pathId));
    const idx = all.findIndex((c) => c.id === id);
    return [...all.slice(idx + 1), ...all.slice(0, idx)].find((c) => !s.learning.completed.includes(c.id) && c.id !== id);
  })();

  async function submit() {
    if (phase === "evaluating" || !code.trim()) return;
    setPhase("evaluating");
    // The browser's pattern checks give instant hints about what's missing. In server mode the
    // verdict comes from the server, which runs the query on the practice database and records a
    // verified attempt; only those count as evidence on SkillProof.
    const local = await sqlModule.evaluate(challenge, code);
    const failed = local.checks.filter((c) => !c.passed).map((c) => c.label);
    let r: EvaluationResult = local;
    let isVerified = false;
    if (s.auth.mode === "server") {
      try {
        const v = await api<{ correct: boolean; message: string; result: { columns: string[]; rows: (string | number | null)[][] } | null }>(`/api/practice/${id}/check`, { body: { sql: code, hints_used: hints, failed_checks: failed } });
        isVerified = true;
        r = {
          ...local,
          correct: v.correct,
          score: v.correct ? 1 : Math.min(local.score, 0.9),
          summary: v.correct ? "Correct: verified by running your query on the practice database." : v.message,
          preview: v.result ? { columns: v.result.columns, rows: v.result.rows.slice(0, 8).map((row) => row.map((x) => (x === null ? "NULL" : x))) } : undefined,
        };
      } catch {
        /* server unreachable: fall back to the browser check, clearly labelled as not verified */
      }
    }
    const o = s.submitChallenge(id, r.correct, hints);
    if (!isVerified) trackChallengeAttempt(id, r.correct, failed, hints); // recorded as self-reported
    setVerified(isVerified);
    setResult(r);
    setOutcome(o);
    setPhase("result");
    if (r.correct && o.reward.xp > 10) {
      celebrate({
        title: isDaily ? "Daily challenge cleared!" : "Challenge solved!",
        subtitle: challenge.title,
        reward: { ...o.reward, leaguePoints: o.reward.leaguePoints },
        levelUp: o.levelUp,
        badges: o.newBadges.map((b) => b.id),
      });
    } else if (r.correct) {
      toast({ tone: "success", title: "Correct again!", body: "Practice replay: +10 XP." });
    }
  }

  function reset() {
    setCode(challenge.starter);
    setPhase("editing");
    setResult(null);
    setOutcome(null);
    setShowSolution(false);
  }

  if (!isUnlocked) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-surface-2">
          <Lock className="h-7 w-7 text-muted" />
        </span>
        <h1 className="mt-5 text-3xl font-bold">This path is still locked</h1>
        <p className="mt-2 text-muted">Complete 60% of the previous path to open {path.title}.</p>
        <ButtonLink href="/practice" className="mt-6">
          Back to the arena
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/practice" className="flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Practice Arena
        </Link>
        <span className="text-muted/40">/</span>
        <span className="text-sm font-bold text-muted">{path.title}</span>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* ---------- Brief ---------- */}
        <section className="space-y-4">
          <div className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
            <div className="flex flex-wrap gap-2">
              {isDaily && (
                <Chip tone="gold">
                  <Sparkles className="h-3 w-3" /> Daily
                </Chip>
              )}
              <Chip tone={difficultyTone(challenge.difficulty)}>{challenge.difficulty}</Chip>
              <Chip tone="violet">{challenge.concept}</Chip>
              {alreadyCompleted && <Chip tone="emerald">Solved before</Chip>}
            </div>
            <h1 className="mt-3 text-3xl font-bold">{challenge.title}</h1>
            <p className="mt-3 text-lg leading-relaxed text-ink">{challenge.prompt}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-surface px-4 py-3 text-sm font-bold">
              <span className="text-xs uppercase tracking-wider text-muted">You&apos;ll earn</span>
              <span className="flex items-center gap-1">
                <ResourceIcon kind="xp" size={15} /> {preview.xp} XP
              </span>
              {!!preview.wood && (
                <span className="flex items-center gap-1">
                  <ResourceIcon kind="wood" size={15} /> {preview.wood}
                </span>
              )}
              {!!preview.stone && (
                <span className="flex items-center gap-1">
                  <ResourceIcon kind="stone" size={15} /> {preview.stone}
                </span>
              )}
              {!!preview.gold && (
                <span className="flex items-center gap-1">
                  <ResourceIcon kind="gold" size={15} /> {preview.gold}
                </span>
              )}
              {!!preview.leaguePoints && <span className="text-violet-600">+{preview.leaguePoints} league pts</span>}
            </div>
          </div>

          <div className="rounded-[28px] border border-line bg-white p-5 shadow-soft">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">Tables for this challenge</p>
            <SchemaCard tables={challenge.tables} />
          </div>

          {hints > 0 && (
            <div className="space-y-2">
              {challenge.hints.slice(0, hints).map((h, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 rounded-2xl bg-gold-200/60 p-4 text-sm ring-1 ring-gold-300">
                  <Lightbulb className="h-5 w-5 shrink-0 text-gold-600" />
                  <p>
                    <b>Hint {i + 1}:</b> {h}
                  </p>
                </motion.div>
              ))}
            </div>
          )}
        </section>

        {/* ---------- Workspace ---------- */}
        <section className="space-y-4">
          <div className="rounded-[28px] bg-night-900 p-4 text-white shadow-lift sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-mono text-sm text-white/60">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> bazaar_retail · sandbox
              </p>
              <button onClick={() => setTimed((t) => !t)} className={cn("flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-sm font-bold", timed ? "bg-gold-400 text-night-900" : "bg-white/10 text-white/70 hover:bg-white/15")} aria-pressed={timed}>
                <Timer className="h-4 w-4" />
                {timed ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "Timer"}
              </button>
            </div>
            <SqlEditor value={code} onChange={setCode} onSubmit={submit} disabled={phase === "evaluating"} />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="dark" size="sm" onClick={() => setHints((h) => Math.min(challenge.hints.length, h + 1))} disabled={hints >= challenge.hints.length || phase === "evaluating"} icon={<Lightbulb className="h-4 w-4" />}>
                Hint ({challenge.hints.length - hints} left · −15% XP)
              </Button>
              <Button variant="dark" size="sm" onClick={() => setConfirmSkip(true)} disabled={phase === "evaluating"} icon={<SkipForward className="h-4 w-4" />}>
                Skip
              </Button>
              <Button variant="dark" size="sm" onClick={reset} disabled={phase === "evaluating"} icon={<RotateCcw className="h-4 w-4" />} aria-label="Reset editor">
                Reset
              </Button>
              <Button variant="gold" className="ml-auto" onClick={submit} disabled={phase === "evaluating" || !code.trim()} icon={phase === "evaluating" ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}>
                {phase === "evaluating" ? "Running…" : "Submit"} <span className="hidden text-xs opacity-60 sm:inline">Ctrl ↵</span>
              </Button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {phase === "evaluating" && (
              <motion.div key="ev" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-3 rounded-[28px] border border-line bg-white p-5 shadow-soft">
                <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
                <p className="font-semibold">Running your query against the sandbox…</p>
              </motion.div>
            )}

            {phase === "skipped" && (
              <motion.div key="sk" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
                <h2 className="text-xl font-semibold">Skipped. Here&apos;s how it&apos;s done</h2>
                <pre className="mt-3 overflow-x-auto rounded-2xl bg-night-950 p-4 font-mono text-sm text-white/90">{challenge.solution}</pre>
                <p className="mt-3 text-muted">{challenge.explanation}</p>
                <p className="mt-2 text-sm text-muted">No rewards for skipped challenges, but no penalty either. You can come back any time.</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={reset} icon={<RotateCcw className="h-4 w-4" />}>
                    Try it myself
                  </Button>
                  {next ? (
                    <Button onClick={() => router.push(`/practice/${next.id}`)}>
                      Next challenge <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <ButtonLink href="/practice">Back to arena</ButtonLink>
                  )}
                </div>
              </motion.div>
            )}

            {phase === "result" && result && (
              <motion.div key="res" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={cn("overflow-hidden rounded-[28px] border-2 bg-white shadow-soft", result.correct ? "border-emerald-400" : "border-rose-300")}>
                <div className={cn("flex items-center gap-3 px-6 py-4", result.correct ? "bg-emerald-50" : "bg-rose-50")}>
                  {result.correct ? <CheckCircle2 className="h-7 w-7 text-emerald-600" /> : <XCircle className="h-7 w-7 text-rose-500" />}
                  <div>
                    <h2 className={cn("text-2xl font-bold", result.correct ? "text-emerald-700" : "text-rose-600")}>{result.correct ? "Correct!" : "Not quite"}</h2>
                    <p className="text-sm text-muted">{result.summary}</p>
                    <p className={cn("mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold", verified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")} title={verified ? "Counts as evidence on SkillProof." : "Checked by pattern-matching in your browser; doesn't count as SkillProof evidence."}>
                      {verified ? "Verified by the server" : "Checked in your browser · not verified"}
                    </p>
                  </div>
                  <span className="ml-auto font-display text-2xl font-bold text-ink">{Math.round(result.score * 100)}%</span>
                </div>
                <div className="space-y-5 p-6">
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {result.checks.map((c) => (
                      <li key={c.id} className={cn("flex gap-2 rounded-2xl p-3 text-sm", c.passed ? "bg-emerald-50" : "bg-rose-50")}>
                        {c.passed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <XCircle className="h-4 w-4 shrink-0 text-rose-500" />}
                        <span>
                          <span className="block font-bold">{c.label}</span>
                          {!c.passed && <span className="text-muted">{c.feedback}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {result.preview && (
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Query result</p>
                      <div className="overflow-x-auto rounded-2xl ring-1 ring-line">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-surface font-mono text-xs">
                            <tr>
                              {result.preview.columns.map((c) => (
                                <th key={c} className="px-3 py-2 font-bold">
                                  {c}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {result.preview.rows.map((r, i) => (
                              <tr key={i} className="border-t border-line">
                                {r.map((v, j) => (
                                  <td key={j} className="px-3 py-2 tabular-nums">
                                    {typeof v === "number" ? v.toLocaleString("en-IN") : v}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {result.correct && (
                    <div className="rounded-2xl bg-violet-50 p-4 text-sm text-violet-900">
                      <p className="font-bold">Why this works</p>
                      <p className="mt-1">{result.explanation}</p>
                    </div>
                  )}

                  {outcome && (
                    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-sm font-bold">
                      <span className="text-xs uppercase tracking-wider text-muted">Earned</span>
                      {outcome.reward.xp ? (
                        <>
                          <span className="flex items-center gap-1">
                            <ResourceIcon kind="xp" size={15} /> +{outcome.reward.xp}
                          </span>
                          {!!outcome.reward.wood && (
                            <span className="flex items-center gap-1">
                              <ResourceIcon kind="wood" size={15} /> +{outcome.reward.wood}
                            </span>
                          )}
                          {!!outcome.reward.stone && (
                            <span className="flex items-center gap-1">
                              <ResourceIcon kind="stone" size={15} /> +{outcome.reward.stone}
                            </span>
                          )}
                          {!!outcome.reward.gold && (
                            <span className="flex items-center gap-1">
                              <ResourceIcon kind="gold" size={15} /> +{outcome.reward.gold}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-muted">Nothing this time</span>
                      )}
                      {outcome.reward.notes.map((n) => (
                        <span key={n} className="w-full text-xs font-semibold text-muted">
                          • {n}
                        </span>
                      ))}
                      {outcome.newBadges.map((b) => (
                        <span key={b.id} className="text-xs text-gold-600">
                          🏅 {BADGE_MAP[b.id].name}
                        </span>
                      ))}
                    </div>
                  )}

                  {showSolution && <pre className="overflow-x-auto rounded-2xl bg-night-950 p-4 font-mono text-sm text-white/90">{challenge.solution}</pre>}

                  <div className="flex flex-wrap gap-2">
                    {result.correct ? (
                      <>
                        {next ? (
                          <Button variant="gold" onClick={() => router.push(`/practice/${next.id}`)}>
                            Next challenge <ArrowRight className="h-4 w-4" />
                          </Button>
                        ) : (
                          <ButtonLink href="/practice" variant="gold">
                            Back to arena
                          </ButtonLink>
                        )}
                        <ButtonLink href="/world" variant="secondary">
                          Spend resources
                        </ButtonLink>
                        {!showSolution && (
                          <Button variant="ghost" onClick={() => setShowSolution(true)} icon={<Eye className="h-4 w-4" />}>
                            Model answer
                          </Button>
                        )}
                      </>
                    ) : (
                      <>
                        <Button onClick={() => setPhase("editing")} icon={<RotateCcw className="h-4 w-4" />}>
                          Edit and retry
                        </Button>
                        {hints < challenge.hints.length && (
                          <Button variant="secondary" onClick={() => setHints((h) => h + 1)} icon={<Lightbulb className="h-4 w-4" />}>
                            Get a hint
                          </Button>
                        )}
                        {!showSolution && (
                          <Button variant="ghost" onClick={() => setShowSolution(true)} icon={<Eye className="h-4 w-4" />}>
                            Show solution
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>

      <Modal open={confirmSkip} onClose={() => setConfirmSkip(false)} title="Skip this challenge?">
        <p className="text-muted">You&apos;ll see the model answer, but earn no XP or resources. There&apos;s no penalty, and you can come back any time.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmSkip(false)}>
            Keep trying
          </Button>
          <Button
            onClick={() => {
              setConfirmSkip(false);
              setPhase("skipped");
              trackChallengeSkipped(id);
            }}
          >
            Skip
          </Button>
        </div>
      </Modal>
    </div>
  );
}
