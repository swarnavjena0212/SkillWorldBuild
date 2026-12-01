"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, CheckCircle2, Circle, Clock, Database, Hammer, Loader2, Save, Send, XCircle } from "lucide-react";
import { Button } from "@/components/shared/Button";
import { Chip, difficultyTone, Panel, ProgressBar, Ring, SectionTitle } from "@/components/shared/ui";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { SqlEditor } from "@/components/practice/SqlEditor";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { getProject } from "@/data/mock-projects";
import { getSkillMeta } from "@/modules/skills/catalog";
import { wait, type ProjectEvaluation } from "@/lib/mock-evaluation";
import { cn, fmt } from "@/lib/utils";
import { trackProjectSubmission } from "@/lib/session";

export function ProjectWorkspace({ id }: { id: string }) {
  const project = getProject(id)!;
  const s = useGameStore();
  const { toast, celebrate } = useUi();
  const saved = s.projects[id];
  const [answers, setAnswers] = useState<Record<string, string>>(saved?.answers ?? {});
  const [openTask, setOpenTask] = useState<string | null>(project.tasks[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [evaluation, setEvaluation] = useState<ProjectEvaluation | null>(
    saved?.criteria ? { score: saved.score ?? 0, passed: saved.status === "completed", criteria: saved.criteria, taskResults: saved.taskResults ?? {} } : null,
  );
  const skill = getSkillMeta(project.skillId)!;

  if (project.status === "coming-soon") {
    return (
      <div className="space-y-5">
        <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Project Arena
        </Link>
        <section className="rounded-[28px] p-8 text-white shadow-lift" style={{ background: `linear-gradient(135deg, ${project.theme.from}, ${project.theme.to})` }}>
          <Chip tone="dark">{skill.name} · Season {skill.phase}</Chip>
          <h2 className="mt-3 text-4xl font-bold">{project.title}</h2>
          <p className="mt-2 max-w-xl text-white/85">{project.summary}</p>
        </section>
        <Panel>
          <h3 className="text-xl font-semibold">This project opens when the {skill.name} arena launches</h3>
          <p className="mt-2 text-muted">
            It uses the same framework as the SQL project: a brief, a dataset or case pack, a task checklist, a submission area and a {project.criteria.length}-part rubric. Your score will appear on your SkillProof profile.
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {project.skills.map((k) => (
              <span key={k} className="rounded-lg bg-surface px-2 py-1 text-xs font-semibold">
                {k}
              </span>
            ))}
          </div>
          <Button
            className="mt-5"
            variant={s.waitlist.includes(project.skillId) ? "secondary" : "primary"}
            onClick={() => {
              const on = s.waitlist.includes(project.skillId);
              s.toggleWaitlist(project.skillId);
              toast({ tone: "info", title: on ? "Notification removed" : "We'll notify you at launch" });
            }}
          >
            {s.waitlist.includes(project.skillId) ? "You'll be notified ✓" : "Notify me at launch"}
          </Button>
        </Panel>
      </div>
    );
  }

  const answered = project.tasks.filter((t) => (answers[t.id] ?? "").trim().length > 0).length;

  function update(taskId: string, v: string) {
    setAnswers((a) => ({ ...a, [taskId]: v }));
  }

  function saveDraft() {
    s.saveProjectDraft(id, answers);
    toast({ tone: "success", title: "Draft saved", body: `${answered}/${project.tasks.length} tasks answered.` });
  }

  async function submit() {
    setBusy(true);
    s.saveProjectDraft(id, answers);
    await wait(1400);
    const wasCompleted = s.projects[id]?.status === "completed";
    const res = s.submitProject(id, answers);
    trackProjectSubmission(id, project.title, res.score, res.passed);
    setEvaluation(res);
    setBusy(false);
    document.getElementById("evaluation")?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (res.passed && !wasCompleted) {
      celebrate({ title: "Project passed!", subtitle: `${project.title} · ${res.score}/100`, reward: { ...project.rewards, leaguePoints: 80 }, badges: res.newBadges.map((b) => b.id) });
    } else if (res.passed) {
      toast({ tone: "success", title: `Resubmitted: ${res.score}/100`, body: "Your best score is kept on your profile." });
    } else {
      toast({ tone: "warning", title: `Score ${res.score}/100: not passed yet`, body: `You need ${project.passMark}. Check the task notes and resubmit.` });
    }
  }

  return (
    <div className="space-y-5">
      <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Project Arena
      </Link>

      <section className="relative overflow-hidden rounded-[28px] p-6 text-white shadow-lift sm:p-8" style={{ background: `linear-gradient(135deg, #0f1238 35%, ${project.theme.from})` }}>
        <div className="bg-grid absolute inset-0 opacity-40" />
        <div className="relative">
          <div className="flex flex-wrap gap-2">
            <Chip tone="dark">{skill.name} project</Chip>
            <Chip tone={difficultyTone(project.difficulty)}>{project.difficulty}</Chip>
            <Chip tone="dark">
              <Clock className="h-3 w-3" /> ~{project.estimatedHours} hours
            </Chip>
            {saved?.status === "completed" && (
              <Chip tone="emerald">
                <CheckCircle2 className="h-3 w-3" /> Completed · best {saved.score}/100
              </Chip>
            )}
          </div>
          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">{project.title}</h2>
          <p className="mt-2 max-w-2xl text-white/80">{project.summary}</p>
          <div className="mt-5 flex flex-wrap items-center gap-4 text-sm font-bold">
            <span className="text-white/60">On passing:</span>
            <span className="flex items-center gap-1">
              <ResourceIcon kind="xp" size={16} /> {project.rewards.xp} XP
            </span>
            <span className="flex items-center gap-1">
              <ResourceIcon kind="gold" size={16} /> {project.rewards.gold}
            </span>
            <span className="flex items-center gap-1">
              <ResourceIcon kind="stone" size={16} /> {project.rewards.stone}
            </span>
            <span className="flex items-center gap-1 text-gold-300">
              <Hammer className="h-4 w-4" /> Unlocks your Workspace
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {project.dataset && (
            <Panel>
              <SectionTitle kicker="Dataset" title={project.dataset.name} action={<Chip tone="emerald">Loaded in sandbox</Chip>} />
              <p className="-mt-2 mb-4 text-sm text-muted">{project.dataset.description}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {project.dataset.tables.map((t) => (
                  <div key={t.name} className="rounded-2xl bg-surface p-3">
                    <p className="flex items-center justify-between font-mono text-sm font-bold">
                      <span className="flex items-center gap-2">
                        <Database className="h-4 w-4 text-violet-600" />
                        {t.name}
                      </span>
                      <span className="font-sans text-xs text-muted">{fmt(t.rows)} rows</span>
                    </p>
                    <p className="mt-1.5 font-mono text-xs text-muted">{t.columns.join(", ")}</p>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          <Panel>
            <SectionTitle kicker="Submission" title="Tasks" action={<span className="text-sm font-bold text-muted">{answered}/{project.tasks.length} answered</span>} />
            <ProgressBar value={answered / project.tasks.length} color="bg-emerald-500" className="-mt-1 mb-4" />
            <ol className="space-y-2">
              {project.tasks.map((t, i) => {
                const res = evaluation?.taskResults[t.id];
                const has = (answers[t.id] ?? "").trim().length > 0;
                const isOpen = openTask === t.id;
                return (
                  <li key={t.id} className={cn("rounded-2xl ring-1 transition", isOpen ? "ring-violet-300" : "ring-line")}>
                    <button onClick={() => setOpenTask(isOpen ? null : t.id)} className="flex w-full items-center gap-3 p-3 text-left" aria-expanded={isOpen}>
                      {res ? res.passed ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" /> : <XCircle className="h-5 w-5 shrink-0 text-rose-400" /> : has ? <CheckCircle2 className="h-5 w-5 shrink-0 text-violet-400" /> : <Circle className="h-5 w-5 shrink-0 text-muted/50" />}
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">
                          {i + 1}. {t.title}
                        </span>
                        <span className="block text-sm text-muted">{t.description}</span>
                      </span>
                      <Chip>{t.kind === "query" ? "SQL" : "Write-up"}</Chip>
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                          <div className="px-3 pb-3">
                            {t.kind === "query" ? (
                              <SqlEditor value={answers[t.id] ?? ""} onChange={(v) => update(t.id, v)} minRows={7} label={`Query for ${t.title}`} />
                            ) : (
                              <textarea
                                value={answers[t.id] ?? ""}
                                onChange={(e) => update(t.id, e.target.value)}
                                placeholder={t.placeholder}
                                rows={6}
                                className="w-full rounded-2xl border border-line bg-white p-4 text-[15px] outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/15"
                                aria-label={t.title}
                              />
                            )}
                            {t.kind === "query" && !(answers[t.id] ?? "").trim() && <p className="mt-2 font-mono text-xs text-muted">Tip: {t.placeholder}</p>}
                            {t.kind === "written" && <p className="mt-1 text-xs text-muted">{(answers[t.id] ?? "").length} characters · aim for {t.minLength}+</p>}
                            {res && <p className={cn("mt-2 rounded-xl px-3 py-2 text-sm font-semibold", res.passed ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600")}>{res.note}</p>}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                );
              })}
            </ol>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={saveDraft} icon={<Save className="h-4 w-4" />}>
                Save draft
              </Button>
              <Button onClick={submit} disabled={busy || answered === 0} icon={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}>
                {busy ? "Evaluating…" : saved?.submittedAt ? "Resubmit for evaluation" : "Submit for evaluation"}
              </Button>
            </div>
          </Panel>

          {evaluation && (
            <motion.section id="evaluation" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={cn("scroll-mt-24 rounded-[28px] border-2 bg-white p-6 shadow-soft", evaluation.passed ? "border-emerald-400" : "border-amber-300")}>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <Ring value={evaluation.score / 100} size={110} stroke={10} color={evaluation.passed ? "#10b981" : "#f59e0b"}>
                  <span className="text-center">
                    <span className="block font-display text-3xl font-bold">{evaluation.score}</span>
                    <span className="text-xs font-bold text-muted">/ 100</span>
                  </span>
                </Ring>
                <div className="flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">Evaluation summary</p>
                  <h3 className="text-2xl font-semibold">{evaluation.passed ? "Passed: added to your SkillProof" : `Not passed yet. ${project.passMark} needed`}</h3>
                  <div className="mt-3 space-y-2">
                    {evaluation.criteria.map((c) => (
                      <div key={c.id}>
                        <div className="mb-0.5 flex justify-between text-sm">
                          <span className="font-semibold">{c.label}</span>
                          <span className="font-bold">{c.score}%</span>
                        </div>
                        <ProgressBar value={c.score / 100} color={c.score >= 70 ? "bg-emerald-500" : c.score >= 40 ? "bg-amber-500" : "bg-rose-400"} height="h-2" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className="mt-4 text-xs text-muted">Prototype evaluator: checks each query for the right structure and your write-up for coverage. A production version would run queries on the dataset and use a reviewer rubric.</p>
            </motion.section>
          )}
        </div>

        <aside className="space-y-5">
          <Panel>
            <SectionTitle kicker="Rubric" title="How you're scored" />
            <ul className="space-y-3">
              {project.criteria.map((c) => (
                <li key={c.id}>
                  <div className="flex justify-between text-sm font-bold">
                    <span>{c.label}</span>
                    <span className="text-violet-600">{Math.round(c.weight * 100)}%</span>
                  </div>
                  <p className="text-xs text-muted">{c.description}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-2xl bg-surface p-3 text-sm">
              Pass mark: <b>{project.passMark}/100</b>. Resubmit as often as you like; your best score counts.
            </p>
          </Panel>
          <Panel>
            <SectionTitle kicker="Skills practised" title="What this proves" />
            <div className="flex flex-wrap gap-1.5">
              {project.skills.map((k) => (
                <span key={k} className="rounded-lg bg-violet-50 px-2.5 py-1 text-sm font-semibold text-violet-700">
                  {k}
                </span>
              ))}
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
