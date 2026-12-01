"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellRing, Check, ChevronDown, Clock, Lock, Play, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/shared/Button";
import { Chip, difficultyTone, Panel, Ring, SectionTitle } from "@/components/shared/ui";
import { ResourceIcon } from "@/components/shared/ResourceIcon";
import { SchemaCard } from "@/components/practice/SchemaCard";
import { useGameStore } from "@/store/game-store";
import { useUi } from "@/store/ui-store";
import { sqlModule } from "@/modules/skills/sql";
import { SKILL_CATALOG } from "@/modules/skills/catalog";
import { accuracy, challengesCompleted, pathProgress, skillLevel, unlockedPathIds } from "@/lib/progression";
import { computeChallengeReward } from "@/lib/rewards";
import { cn } from "@/lib/utils";

export default function PracticePage() {
  const s = useGameStore();
  const toast = useUi((u) => u.toast);
  const unlocked = unlockedPathIds(sqlModule.paths, s.learning.completed, s.profile.experience);
  const firstOpen = sqlModule.paths.find((p) => unlocked.includes(p.id) && pathProgress(p, s.learning.completed).pct < 1)?.id ?? null;
  const [open, setOpen] = useState<string | null>(firstOpen);
  const daily = s.learning.daily ? sqlModule.getChallenge(s.learning.daily.challengeId) : undefined;
  const done = challengesCompleted(s);
  const sk = skillLevel(done);

  return (
    <div className="space-y-5">
      {/* skill switcher */}
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <span className="flex shrink-0 items-center gap-2 rounded-2xl bg-violet-600 px-4 py-2 font-bold text-white shadow-[0_3px_0_0_#4c1d95]">
          <span className="font-mono text-sm">SQL</span> <Chip tone="dark">Active</Chip>
        </span>
        {SKILL_CATALOG.filter((k) => k.status === "coming-soon").map((k) => {
          const on = s.waitlist.includes(k.id);
          return (
            <button
              key={k.id}
              onClick={() => {
                s.toggleWaitlist(k.id);
                toast({ tone: "info", title: on ? `Removed ${k.name} alert` : `${k.name} arena opens in season ${k.phase}`, body: on ? undefined : "We'll notify you the moment it launches." });
              }}
              className="flex shrink-0 items-center gap-2 rounded-2xl border border-line bg-white px-3.5 py-2 text-sm font-semibold text-muted hover:text-ink"
              title="Coming soon: tap to get notified"
            >
              <span className="h-2 w-2 rounded-full" style={{ background: k.color }} />
              {k.name}
              {on ? <BellRing className="h-3.5 w-3.5 text-violet-600" /> : <Lock className="h-3.5 w-3.5" />}
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {/* daily */}
          {daily && (
            <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-night-800 to-night-900 p-6 text-white shadow-lift">
              <div className="bg-grid absolute inset-0 opacity-40" />
              <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <div className="flex flex-wrap gap-2">
                    <Chip tone="gold">
                      <Sparkles className="h-3 w-3" /> Daily challenge
                    </Chip>
                    <Chip tone="dark">{daily.difficulty}</Chip>
                    <Chip tone="dark">
                      <Clock className="h-3 w-3" /> {daily.estimatedMinutes} min
                    </Chip>
                  </div>
                  <h2 className="mt-3 text-2xl font-semibold sm:text-3xl">{daily.title}</h2>
                  <p className="mt-1 text-white/70">{daily.prompt}</p>
                  <p className="mt-3 flex items-center gap-3 text-sm font-bold text-gold-300">
                    {(() => {
                      const r = computeChallengeReward({ difficulty: daily.difficulty, correct: true, hintsUsed: 0, alreadyCompleted: s.learning.completed.includes(daily.id), isDaily: true, workshopLevel: s.buildings.workshop, streak: s.streak.current });
                      return (
                        <>
                          <span className="flex items-center gap-1">
                            <ResourceIcon kind="xp" size={15} /> {r.xp} XP
                          </span>
                          {!!r.wood && (
                            <span className="flex items-center gap-1">
                              <ResourceIcon kind="wood" size={15} /> {r.wood}
                            </span>
                          )}
                          {!!r.stone && (
                            <span className="flex items-center gap-1">
                              <ResourceIcon kind="stone" size={15} /> {r.stone}
                            </span>
                          )}
                        </>
                      );
                    })()}
                  </p>
                </div>
                <ButtonLink href={`/practice/${daily.id}`} variant="gold" size="lg" icon={<Play className="h-5 w-5" />}>
                  {s.learning.completed.includes(daily.id) ? "Replay" : "Start"}
                </ButtonLink>
              </div>
            </section>
          )}

          {/* learning path */}
          <Panel>
            <SectionTitle kicker="SQL learning path" title="From SELECT to window functions" />
            <ol className="relative space-y-3">
              <span className="absolute bottom-6 left-[27px] top-6 w-1 rounded-full bg-surface-2" aria-hidden />
              {sqlModule.paths.map((p, i) => {
                const pr = pathProgress(p, s.learning.completed);
                const isUnlocked = unlocked.includes(p.id);
                const complete = pr.pct === 1;
                const isOpen = open === p.id;
                return (
                  <li key={p.id} className="relative">
                    <button
                      onClick={() => setOpen(isOpen ? null : p.id)}
                      className={cn("flex w-full items-center gap-4 rounded-3xl p-2 pr-4 text-left transition", isOpen ? "bg-violet-50 ring-1 ring-violet-200" : "hover:bg-surface")}
                      aria-expanded={isOpen}
                    >
                      <span
                        className={cn(
                          "relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-2xl font-display text-xl font-bold shadow-soft",
                          complete ? "bg-emerald-500 text-white" : isUnlocked ? "bg-violet-600 text-white" : "bg-surface-2 text-muted",
                        )}
                      >
                        {complete ? <Check className="h-6 w-6" /> : isUnlocked ? i + 1 : <Lock className="h-5 w-5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-lg font-semibold">{p.title}</span>
                          <Chip tone={difficultyTone(p.difficulty)}>{p.difficulty}</Chip>
                        </span>
                        <span className="block text-sm text-muted">
                          {isUnlocked ? p.description : `Unlocks at 60% of ${sqlModule.paths[i - 1]?.title}`} · {pr.done}/{pr.total} challenges
                        </span>
                      </span>
                      <Ring value={pr.pct} size={46} stroke={5} color={complete ? "#10b981" : "#7c3aed"}>
                        <span className="text-[11px] font-bold">{Math.round(pr.pct * 100)}%</span>
                      </Ring>
                      <ChevronDown className={cn("h-5 w-5 shrink-0 text-muted transition", isOpen && "rotate-180")} />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pl-[72px]">
                          {p.challengeIds.map((id) => {
                            const c = sqlModule.getChallenge(id)!;
                            const isDone = s.learning.completed.includes(id);
                            const inner = (
                              <>
                                <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-xl", isDone ? "bg-emerald-100 text-emerald-600" : isUnlocked ? "bg-violet-100 text-violet-600" : "bg-surface-2 text-muted")}>
                                  {isDone ? <Check className="h-4 w-4" /> : isUnlocked ? <Play className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-semibold">{c.title}</span>
                                  <span className="block truncate text-xs text-muted">
                                    {c.concept} · ~{c.estimatedMinutes} min
                                  </span>
                                </span>
                                <Chip tone={difficultyTone(c.difficulty)}>{c.difficulty}</Chip>
                              </>
                            );
                            return (
                              <li key={id} className="mt-2">
                                {isUnlocked ? (
                                  <Link href={`/practice/${id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-2.5 hover:border-violet-300 hover:shadow-soft">
                                    {inner}
                                  </Link>
                                ) : (
                                  <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-white/60 p-2.5 opacity-70">{inner}</div>
                                )}
                              </li>
                            );
                          })}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </li>
                );
              })}
            </ol>
          </Panel>
        </div>

        <aside className="space-y-5">
          <Panel>
            <SectionTitle kicker="Your SQL" title={`Level ${sk.level} · ${sk.label}`} />
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-surface p-2.5">
                <p className="font-display text-2xl font-semibold">{done}</p>
                <p className="text-[11px] font-bold text-muted">Solved</p>
              </div>
              <div className="rounded-2xl bg-surface p-2.5">
                <p className="font-display text-2xl font-semibold">{accuracy(s)}%</p>
                <p className="text-[11px] font-bold text-muted">Accuracy</p>
              </div>
              <div className="rounded-2xl bg-surface p-2.5">
                <p className="font-display text-2xl font-semibold">{unlocked.length}/7</p>
                <p className="text-[11px] font-bold text-muted">Paths open</p>
              </div>
            </div>
            <div className="mt-4 rounded-2xl bg-violet-50 p-3 text-sm text-violet-800">
              <p className="font-bold">How rewards work</p>
              <p className="mt-1 text-violet-700/90">Harder correct answers earn more. Wrong answers cost nothing. Replays give a little XP but no resources, so the leaderboard rewards new learning.</p>
            </div>
          </Panel>
          <Panel>
            <SectionTitle kicker="Sandbox database" title="Bazaar retail data" />
            <SchemaCard />
          </Panel>
          <div className="flex items-center gap-3 rounded-3xl border border-dashed border-line bg-white/60 p-4 text-sm text-muted">
            <Bell className="h-5 w-5 shrink-0" />
            Timed assessments unlock in Platinum league. Coming soon.
          </div>
        </aside>
      </div>
    </div>
  );
}
